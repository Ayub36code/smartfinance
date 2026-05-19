// src/services/transactionService.js
const { prisma } = require("../config/database");

class TransactionService {
  async getRecent(userId, limit = 5) {
    return prisma.transaction.findMany({
      where: { userId, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  async getHistory(userId, { page = 0, limit = 5, type } = {}) {
    const where = { userId };
    if (type) where.type = type;
    return prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: page * limit,
      take: limit,
    });
  }

  async getByReference(reference) {
    return prisma.transaction.findUnique({ where: { reference } });
  }

  async getStats(userId) {
    const [sent, received, fees] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: "SEND_MONEY", status: "COMPLETED" },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId, type: "RECEIVE_MONEY", status: "COMPLETED" },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId, status: "COMPLETED" },
        _sum: { fee: true },
      }),
    ]);

    return {
      totalSent: parseFloat(sent._sum.amount || 0),
      totalReceived: parseFloat(received._sum.amount || 0),
      totalFees: parseFloat(fees._sum.fee || 0),
    };
  }
}

module.exports = new TransactionService();
