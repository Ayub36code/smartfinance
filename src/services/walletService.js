// src/services/walletService.js
const { prisma } = require("../config/database");
const { cache } = require("../config/redis");
const { generateReference } = require("../utils/generators");
const userService = require("./userService");
const logger = require("../config/logger");

const FEE_RATES = {
  SEND: parseFloat(process.env.SEND_MONEY_FEE_PERCENT) || 0.01,
  WITHDRAW: parseFloat(process.env.WITHDRAW_FEE_PERCENT) || 0.015,
  MERCHANT: parseFloat(process.env.MERCHANT_FEE_PERCENT) || 0.005,
};

class WalletService {
  async getWallet(userId) {
    const cacheKey = `wallet:${userId}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    if (wallet) await cache.set(cacheKey, wallet, 60);
    return wallet;
  }

  calculateFee(amount, type) {
    const rate = FEE_RATES[type] || 0;
    return Math.ceil(amount * rate);
  }

  async getBalance(userId) {
    const wallet = await this.getWallet(userId);
    return parseFloat(wallet?.balance || 0);
  }

  async sendMoney({ senderId, recipientPhone, amount, fee }) {
    const recipient = await prisma.user.findUnique({
      where: { phoneNumber: recipientPhone },
      include: { wallet: true },
    });

    const senderWallet = await prisma.wallet.findUnique({ where: { userId: senderId } });
    if (!senderWallet) throw new Error("Wallet not found");

    const totalDebit = amount + fee;
    if (parseFloat(senderWallet.balance) < totalDebit) {
      throw new Error("Insufficient balance");
    }

    // Check daily limit
    const withinLimit = await userService.checkDailyLimit(senderId, totalDebit);
    if (!withinLimit) throw new Error("Daily transaction limit exceeded");

    const reference = generateReference("TRF");

    // Atomic transaction
    const result = await prisma.$transaction(async (tx) => {
      // Debit sender
      const updatedSender = await tx.wallet.update({
        where: { userId: senderId },
        data: { balance: { decrement: totalDebit } },
      });

      // Credit recipient if SmartFinance user
      if (recipient?.wallet) {
        await tx.wallet.update({
          where: { userId: recipient.id },
          data: { balance: { increment: amount } },
        });

        // Log receive transaction for recipient
        await tx.transaction.create({
          data: {
            reference: generateReference("TRF"),
            userId: recipient.id,
            type: "RECEIVE_MONEY",
            amount,
            fee: 0,
            balanceBefore: parseFloat(recipient.wallet.balance),
            balanceAfter: parseFloat(recipient.wallet.balance) + amount,
            status: "COMPLETED",
            description: `Received from ${maskPhone(senderWallet.userId)}`,
            completedAt: new Date(),
          },
        });
      }

      // Log send transaction for sender
      await tx.transaction.create({
        data: {
          reference,
          userId: senderId,
          type: "SEND_MONEY",
          amount,
          fee,
          balanceBefore: parseFloat(senderWallet.balance),
          balanceAfter: parseFloat(updatedSender.balance),
          status: "COMPLETED",
          description: `Sent to ${recipientPhone}`,
          recipientPhone,
          recipientName: recipient ? `${recipient.firstName} ${recipient.lastName || ""}`.trim() : recipientPhone,
          completedAt: new Date(),
        },
      });

      return { reference, newBalance: parseFloat(updatedSender.balance) };
    });

    // Update daily spent
    await userService.updateDailySpent(senderId, totalDebit);
    await this.invalidateCache(senderId);
    if (recipient) await this.invalidateCache(recipient.id);

    logger.info("Money sent", { senderId, recipientPhone, amount, reference });
    return result;
  }

  async withdraw({ userId, amount, fee, agentCode }) {
    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error("Wallet not found");

    const totalDebit = amount + fee;
    if (parseFloat(wallet.balance) < totalDebit) throw new Error("Insufficient balance");

    const withinLimit = await userService.checkDailyLimit(userId, totalDebit);
    if (!withinLimit) throw new Error("Daily transaction limit exceeded");

    const reference = generateReference("WTH");

    await prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.update({
        where: { userId },
        data: { balance: { decrement: totalDebit } },
      });

      await tx.transaction.create({
        data: {
          reference,
          userId,
          type: "WITHDRAW",
          amount,
          fee,
          balanceBefore: parseFloat(wallet.balance),
          balanceAfter: parseFloat(updated.balance),
          status: "COMPLETED",
          description: `Withdrawal via agent ${agentCode}`,
          metadata: { agentCode },
          completedAt: new Date(),
        },
      });
    });

    await userService.updateDailySpent(userId, totalDebit);
    await this.invalidateCache(userId);

    const updatedWallet = await this.getWallet(userId);
    return { reference, newBalance: parseFloat(updatedWallet.balance) };
  }

  async credit({ userId, amount, type, description, metadata }) {
    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error("Wallet not found");

    const reference = generateReference("CRD");

    await prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.update({
        where: { userId },
        data: { balance: { increment: amount } },
      });

      await tx.transaction.create({
        data: {
          reference,
          userId,
          type,
          amount,
          fee: 0,
          balanceBefore: parseFloat(wallet.balance),
          balanceAfter: parseFloat(updated.balance),
          status: "COMPLETED",
          description,
          metadata,
          completedAt: new Date(),
        },
      });
    });

    await this.invalidateCache(userId);
    const updatedWallet = await this.getWallet(userId);
    return { reference, newBalance: parseFloat(updatedWallet.balance) };
  }

  async debit({ userId, amount, fee, type, description, metadata }) {
    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error("Wallet not found");

    const total = amount + (fee || 0);
    if (parseFloat(wallet.balance) < total) throw new Error("Insufficient balance");

    const reference = generateReference("DBT");

    await prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.update({
        where: { userId },
        data: { balance: { decrement: total } },
      });

      await tx.transaction.create({
        data: {
          reference,
          userId,
          type,
          amount,
          fee: fee || 0,
          balanceBefore: parseFloat(wallet.balance),
          balanceAfter: parseFloat(updated.balance),
          status: "COMPLETED",
          description,
          metadata,
          completedAt: new Date(),
        },
      });
    });

    await this.invalidateCache(userId);
    const updatedWallet = await this.getWallet(userId);
    return { reference, newBalance: parseFloat(updatedWallet.balance) };
  }

  async invalidateCache(userId) {
    await cache.del(`wallet:${userId}`);
  }
}

function maskPhone(phone) {
  if (!phone) return "****";
  return phone.slice(0, -4).replace(/\d/g, "*") + phone.slice(-4);
}

module.exports = new WalletService();
