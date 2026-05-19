// src/controllers/authController.js
const jwt = require("jsonwebtoken");
const userService = require("../services/userService");
const walletService = require("../services/walletService");
const { generateOTP } = require("../utils/generators");
const { cache } = require("../config/redis");
const logger = require("../config/logger");

const JWT_SECRET = process.env.JWT_SECRET || "change-me";
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || "7d";

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

async function register(req, res) {
  try {
    const { phoneNumber, firstName, lastName, pin } = req.body;
    const user = await userService.create({ phoneNumber, firstName, lastName, pin });
    const token = signToken(user.id);

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        token,
        user: {
          id: user.id,
          phoneNumber: user.phoneNumber,
          firstName: user.firstName,
          lastName: user.lastName,
          accountNumber: user.wallet?.accountNumber,
        },
      },
    });
  } catch (error) {
    logger.error("Register error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function login(req, res) {
  try {
    const { phoneNumber, pin } = req.body;
    const user = await userService.findByPhone(phoneNumber);

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    if (user.status === "BLOCKED") {
      return res.status(403).json({ success: false, message: "Account blocked" });
    }

    if (user.pinLockedUntil && new Date() < new Date(user.pinLockedUntil)) {
      const minutes = Math.ceil((new Date(user.pinLockedUntil) - new Date()) / 60000);
      return res.status(429).json({
        success: false,
        message: `Account locked. Try again in ${minutes} minutes`,
      });
    }

    const isValid = await userService.verifyPin(user.id, pin);
    if (!isValid) {
      const attemptsLeft = await userService.recordFailedPin(user.id);
      return res.status(401).json({
        success: false,
        message: `Invalid PIN. ${attemptsLeft} attempt(s) remaining`,
      });
    }

    await userService.resetFailedPin(user.id);
    const token = signToken(user.id);
    const wallet = await walletService.getWallet(user.id);

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          phoneNumber: user.phoneNumber,
          firstName: user.firstName,
          lastName: user.lastName,
          status: user.status,
        },
        wallet: {
          balance: wallet?.balance,
          accountNumber: wallet?.accountNumber,
          currency: wallet?.currency,
        },
      },
    });
  } catch (error) {
    logger.error("Login error:", error);
    res.status(500).json({ success: false, message: "Login failed" });
  }
}

async function getProfile(req, res) {
  try {
    const user = await userService.findById(req.userId);
    const wallet = await walletService.getWallet(req.userId);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          phoneNumber: user.phoneNumber,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          status: user.status,
          isKycVerified: user.isKycVerified,
          language: user.language,
          dailyLimit: user.dailyLimit,
          dailySpent: user.dailySpent,
          lastLoginAt: user.lastLoginAt,
          createdAt: user.createdAt,
        },
        wallet: {
          balance: wallet?.balance,
          lockedBalance: wallet?.lockedBalance,
          accountNumber: wallet?.accountNumber,
          currency: wallet?.currency,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function changePin(req, res) {
  try {
    const { currentPin, newPin } = req.body;
    const isValid = await userService.verifyPin(req.userId, currentPin);
    if (!isValid) {
      return res.status(401).json({ success: false, message: "Current PIN is incorrect" });
    }
    await userService.changePin(req.userId, newPin);
    res.json({ success: true, message: "PIN changed successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { register, login, getProfile, changePin };
