// src/controllers/analyticsController.js
/**
 * Analytics API Controller
 * Provides business intelligence endpoints for admin dashboard
 */
const { prisma } = require("../config/database");

async function getTransactionVolume(req, res) {
  try {
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 86400000);

    // Group transactions by day
    const rawData = await prisma.$queryRaw`
      SELECT
        DATE_TRUNC('day', "createdAt") AS day,
        COUNT(*)::int AS count,
        SUM(amount)::float AS volume,
        SUM(fee)::float AS fees,
        type
      FROM transactions
      WHERE "createdAt" >= ${since} AND status = 'COMPLETED'
      GROUP BY DATE_TRUNC('day', "createdAt"), type
      ORDER BY day ASC
    `;

    res.json({ success: true, data: rawData, period: `${days}d` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getUserGrowth(req, res) {
  try {
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 86400000);

    const rawData = await prisma.$queryRaw`
      SELECT
        DATE_TRUNC('day', "createdAt") AS day,
        COUNT(*)::int AS new_users
      FROM users
      WHERE "createdAt" >= ${since}
      GROUP BY DATE_TRUNC('day', "createdAt")
      ORDER BY day ASC
    `;

    const total = await prisma.user.count();
    const active = await prisma.user.count({ where: { status: "ACTIVE" } });

    res.json({
      success: true,
      data: rawData,
      summary: { total, active, inactive: total - active },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getRevenueStats(req, res) {
  try {
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 86400000);

    const [totalFees, byType, topUsers] = await Promise.all([
      prisma.transaction.aggregate({
        where: { status: "COMPLETED", createdAt: { gte: since } },
        _sum: { fee: true, amount: true },
        _count: true,
      }),
      prisma.transaction.groupBy({
        by: ["type"],
        where: { status: "COMPLETED", createdAt: { gte: since } },
        _sum: { fee: true, amount: true },
        _count: true,
        orderBy: { _sum: { amount: "desc" } },
      }),
      prisma.transaction.groupBy({
        by: ["userId"],
        where: { status: "COMPLETED", createdAt: { gte: since } },
        _sum: { amount: true },
        _count: true,
        orderBy: { _sum: { amount: "desc" } },
        take: 10,
      }),
    ]);

    res.json({
      success: true,
      data: {
        period: `${days}d`,
        totalFees: parseFloat(totalFees._sum.fee || 0),
        totalVolume: parseFloat(totalFees._sum.amount || 0),
        totalTransactions: totalFees._count,
        byType,
        topUsers,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getLoanAnalytics(req, res) {
  try {
    const [byStatus, totalDisbursed, totalRepaid, avgAmount] = await Promise.all([
      prisma.loan.groupBy({
        by: ["status"],
        _count: true,
        _sum: { amount: true },
      }),
      prisma.loan.aggregate({
        _sum: { amount: true },
        _count: true,
      }),
      prisma.loan.aggregate({
        _sum: { amountPaid: true },
        where: { status: { in: ["PAID", "ACTIVE", "OVERDUE"] } },
      }),
      prisma.loan.aggregate({
        _avg: { amount: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        byStatus,
        totalDisbursed: parseFloat(totalDisbursed._sum.amount || 0),
        totalLoans: totalDisbursed._count,
        totalRepaid: parseFloat(totalRepaid._sum.amountPaid || 0),
        averageLoanAmount: parseFloat(avgAmount._avg.amount || 0),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getSavingsAnalytics(req, res) {
  try {
    const [total, activeCount, totalBalance, avgBalance] = await Promise.all([
      prisma.savings.count(),
      prisma.savings.count({ where: { status: "ACTIVE" } }),
      prisma.savings.aggregate({
        where: { status: "ACTIVE" },
        _sum: { balance: true, interestEarned: true },
      }),
      prisma.savings.aggregate({
        where: { status: "ACTIVE" },
        _avg: { balance: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        totalAccounts: total,
        activeAccounts: activeCount,
        totalBalance: parseFloat(totalBalance._sum.balance || 0),
        totalInterestPaid: parseFloat(totalBalance._sum.interestEarned || 0),
        averageBalance: parseFloat(avgBalance._avg.balance || 0),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getTransactionVolume,
  getUserGrowth,
  getRevenueStats,
  getLoanAnalytics,
  getSavingsAnalytics,
};
