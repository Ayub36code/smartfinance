// src/services/userService.js
const bcrypt = require("bcryptjs");
const { prisma } = require("../config/database");
const { cache } = require("../config/redis");
const { generateAccountNumber } = require("../utils/generators");
const logger = require("../config/logger");

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 12;
const MAX_PIN_ATTEMPTS = parseInt(process.env.PIN_MAX_ATTEMPTS) || 3;
const PIN_LOCK_SECONDS = parseInt(process.env.PIN_LOCK_DURATION) || 1800;
const USER_CACHE_TTL = 300;

class UserService {
  async create({ phoneNumber, firstName, lastName, pin }) {
    const existing = await this.findByPhone(phoneNumber);
    if (existing) throw new Error("Account already exists for this phone number");

    const pinHash = await bcrypt.hash(pin, BCRYPT_ROUNDS);
    const accountNumber = generateAccountNumber();

    const user = await prisma.user.create({
      data: {
        phoneNumber,
        firstName,
        lastName,
        pinHash,
        status: "ACTIVE",
        wallet: {
          create: {
            accountNumber,
            balance: 0,
            currency: process.env.DEFAULT_CURRENCY || "UGX",
          },
        },
      },
      include: { wallet: true },
    });

    // Create default savings account
    await prisma.savings.create({
      data: {
        userId: user.id,
        accountNumber: `SAV${accountNumber}`,
        name: "Main Savings",
        interestRate: parseFloat(process.env.SAVINGS_INTEREST_RATE) || 5.0,
      },
    });

    await this.cacheUser(user);
    logger.info("User created", { userId: user.id, phoneNumber });
    return user;
  }

  async findByPhone(phoneNumber) {
    const cacheKey = `user:phone:${phoneNumber}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const user = await prisma.user.findUnique({
      where: { phoneNumber },
      include: { wallet: true },
    });

    if (user) await cache.set(cacheKey, user, USER_CACHE_TTL);
    return user;
  }

  async findById(id) {
    if (!id) return null;
    const cacheKey = `user:id:${id}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const user = await prisma.user.findUnique({
      where: { id },
      include: { wallet: true },
    });

    if (user) await cache.set(cacheKey, user, USER_CACHE_TTL);
    return user;
  }

  async verifyPin(userId, pin) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return false;
    return bcrypt.compare(pin, user.pinHash);
  }

  async changePin(userId, newPin) {
    const pinHash = await bcrypt.hash(newPin, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: userId },
      data: { pinHash, updatedAt: new Date() },
    });
    await this.invalidateCache(userId);
  }

  async recordFailedPin(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return 0;

    const attempts = user.failedPinAttempts + 1;
    const updates = { failedPinAttempts: attempts };

    if (attempts >= MAX_PIN_ATTEMPTS) {
      updates.pinLockedUntil = new Date(Date.now() + PIN_LOCK_SECONDS * 1000);
      updates.failedPinAttempts = 0;
      logger.warn("Account PIN locked", { userId });
    }

    await prisma.user.update({ where: { id: userId }, data: updates });
    await this.invalidateCache(userId);
    return Math.max(0, MAX_PIN_ATTEMPTS - attempts);
  }

  async resetFailedPin(userId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedPinAttempts: 0,
        pinLockedUntil: null,
        lastLoginAt: new Date(),
      },
    });
    await this.invalidateCache(userId);
  }

  async updateDailySpent(userId, amount) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    
    // Reset daily spent if new day
    const now = new Date();
    const shouldReset = !user.dailyResetAt || 
      new Date(user.dailyResetAt).toDateString() !== now.toDateString();

    await prisma.user.update({
      where: { id: userId },
      data: {
        dailySpent: shouldReset ? amount : { increment: amount },
        dailyResetAt: shouldReset ? now : undefined,
      },
    });
    await this.invalidateCache(userId);
  }

  async checkDailyLimit(userId, amount) {
    const user = await this.findById(userId);
    const now = new Date();
    
    // Reset if new day
    if (!user.dailyResetAt || new Date(user.dailyResetAt).toDateString() !== now.toDateString()) {
      return true; // New day, limit is fresh
    }
    
    const spent = parseFloat(user.dailySpent || 0);
    const limit = parseFloat(user.dailyLimit || 5000000);
    return (spent + amount) <= limit;
  }

  async cacheUser(user) {
    await cache.set(`user:id:${user.id}`, user, USER_CACHE_TTL);
    await cache.set(`user:phone:${user.phoneNumber}`, user, USER_CACHE_TTL);
  }

  async invalidateCache(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      await cache.del(`user:id:${userId}`);
      await cache.del(`user:phone:${user.phoneNumber}`);
    }
  }
}

module.exports = new UserService();
