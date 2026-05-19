// src/services/savingsService.js
const { prisma } = require("../config/database");
const walletService = require("./walletService");
const { generateReference } = require("../utils/generators");

class SavingsService {
  async getUserSavings(userId) {
    return prisma.savings.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });
  }

  async deposit({ userId, amount }) {
    const savings = await prisma.savings.findFirst({
      where: { userId, status: "ACTIVE" },
    });
    if (!savings) throw new Error("No savings account found");

    // Debit wallet
    const walletResult = await walletService.debit({
      userId,
      amount,
      fee: 0,
      type: "SAVINGS_DEPOSIT",
      description: `Savings deposit to ${savings.name}`,
    });

    // Credit savings account
    await prisma.savings.update({
      where: { id: savings.id },
      data: { balance: { increment: amount } },
    });

    return {
      savingsBalance: parseFloat(savings.balance) + amount,
      walletBalance: walletResult.newBalance,
    };
  }

  async withdraw({ userId, amount }) {
    const savings = await prisma.savings.findFirst({
      where: { userId, status: "ACTIVE" },
    });
    if (!savings) throw new Error("No savings account found");
    if (parseFloat(savings.balance) < amount) throw new Error("Insufficient savings balance");

    // Debit savings
    await prisma.savings.update({
      where: { id: savings.id },
      data: { balance: { decrement: amount } },
    });

    // Credit wallet
    const walletResult = await walletService.credit({
      userId,
      amount,
      type: "SAVINGS_WITHDRAWAL",
      description: `Withdrawal from ${savings.name}`,
    });

    return { walletBalance: walletResult.newBalance };
  }

  async applyInterest() {
    const savingsAccounts = await prisma.savings.findMany({ where: { status: "ACTIVE" } });
    for (const acc of savingsAccounts) {
      if (parseFloat(acc.balance) <= 0) continue;
      // Daily interest = annual / 365
      const dailyRate = parseFloat(acc.interestRate) / 100 / 365;
      const interest = parseFloat(acc.balance) * dailyRate;
      await prisma.savings.update({
        where: { id: acc.id },
        data: {
          interestEarned: { increment: interest },
          balance: { increment: interest },
        },
      });
    }
  }
}

module.exports = new SavingsService();
