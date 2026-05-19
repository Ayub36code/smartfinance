// src/services/investmentService.js
const { prisma } = require("../config/database");
const walletService = require("./walletService");
const { generateReference } = require("../utils/generators");

const INVESTMENT_PLANS = {
  FIXED: [
    { name: "Gold Saver", rate: 8, days: 90, min: 50000 },
    { name: "Platinum Saver", rate: 10, days: 180, min: 100000 },
    { name: "Diamond Saver", rate: 12, days: 365, min: 500000 },
  ],
  GROWTH: [
    { name: "Growth Plus", rate: 15, days: 180, min: 200000 },
    { name: "High Yield", rate: 18, days: 270, min: 500000 },
    { name: "Premium Growth", rate: 24, days: 365, min: 1000000 },
  ],
};

class InvestmentService {
  getPlans(type) {
    return INVESTMENT_PLANS[type] || INVESTMENT_PLANS.FIXED;
  }

  async getUserInvestments(userId) {
    return prisma.investment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  }

  async getMaturedInvestments(userId) {
    return prisma.investment.findMany({
      where: {
        userId,
        status: "ACTIVE",
        maturityDate: { lte: new Date() },
      },
    });
  }

  async invest({ userId, planName, principal, interestRate, tenor, returns, totalReturn }) {
    const maturityDate = new Date();
    maturityDate.setDate(maturityDate.getDate() + tenor);

    const reference = generateReference("INV");

    // Debit wallet
    await walletService.debit({
      userId,
      amount: principal,
      fee: 0,
      type: "INVESTMENT_DEPOSIT",
      description: `Investment in ${planName}`,
      metadata: { reference },
    });

    const investment = await prisma.investment.create({
      data: {
        userId,
        reference,
        planName,
        principal,
        interestRate,
        tenor,
        returns,
        totalReturn,
        status: "ACTIVE",
        maturityDate,
      },
    });

    return investment;
  }

  async withdraw({ userId, investmentId }) {
    const investment = await prisma.investment.findUnique({ where: { id: investmentId } });
    if (!investment) throw new Error("Investment not found");
    if (investment.userId !== userId) throw new Error("Unauthorized");
    if (investment.status !== "ACTIVE") throw new Error("Investment is not active");

    const now = new Date();
    const isMatured = now >= new Date(investment.maturityDate);
    const amount = isMatured ? parseFloat(investment.totalReturn) : parseFloat(investment.principal);

    const walletResult = await walletService.credit({
      userId,
      amount,
      type: "INVESTMENT_WITHDRAWAL",
      description: `Withdrawal from ${investment.planName}`,
      metadata: { investmentId, earlyWithdrawal: !isMatured },
    });

    await prisma.investment.update({
      where: { id: investmentId },
      data: { status: "WITHDRAWN", withdrawnAt: now },
    });

    return { amount, walletBalance: walletResult.newBalance };
  }

  async processMaturedInvestments() {
    const matured = await prisma.investment.findMany({
      where: {
        status: "ACTIVE",
        maturityDate: { lte: new Date() },
      },
    });

    for (const inv of matured) {
      await prisma.investment.update({
        where: { id: inv.id },
        data: { status: "MATURED", maturedAt: new Date() },
      });

      // Notify user
      const { default: notificationService } = await import("./notificationService.js").catch(() => ({ default: null }));
    }
  }
}

module.exports = new InvestmentService();
