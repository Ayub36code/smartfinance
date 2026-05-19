// src/controllers/adminController.js
const { prisma } = require("../config/database");
const walletService = require("../services/walletService");

async function getDashboardStats(req, res) {
  try {
    const [
      totalUsers,
      activeUsers,
      totalTransactions,
      totalVolume,
      totalLoans,
      activeLoanAmount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "ACTIVE" } }),
      prisma.transaction.count({ where: { status: "COMPLETED" } }),
      prisma.transaction.aggregate({
        where: { status: "COMPLETED" },
        _sum: { amount: true },
      }),
      prisma.loan.count({ where: { status: { in: ["ACTIVE", "OVERDUE"] } } }),
      prisma.loan.aggregate({
        where: { status: { in: ["ACTIVE", "OVERDUE"] } },
        _sum: { amountDue: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        users: { total: totalUsers, active: activeUsers },
        transactions: {
          count: totalTransactions,
          volume: parseFloat(totalVolume._sum.amount || 0),
        },
        loans: {
          active: totalLoans,
          outstandingAmount: parseFloat(activeLoanAmount._sum.amountDue || 0),
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getUsers(req, res) {
  try {
    const { page = 0, limit = 20, status, search } = req.query;
    const where = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { phoneNumber: { contains: search } },
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: { wallet: true },
        orderBy: { createdAt: "desc" },
        skip: parseInt(page) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ success: true, data: users, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updateUserStatus(req, res) {
  try {
    const { userId } = req.params;
    const { status } = req.body;
    const validStatuses = ["ACTIVE", "SUSPENDED", "BLOCKED", "PENDING"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { status },
    });

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function creditUser(req, res) {
  try {
    const { userId } = req.params;
    const { amount, description } = req.body;

    const result = await walletService.credit({
      userId,
      amount,
      type: "DEPOSIT",
      description: description || "Admin credit",
      metadata: { adminId: req.adminId },
    });

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
}

async function getTransactions(req, res) {
  try {
    const { page = 0, limit = 50, type, status, startDate, endDate } = req.query;
    const where = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [txns, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { user: { select: { firstName: true, lastName: true, phoneNumber: true } } },
        orderBy: { createdAt: "desc" },
        skip: parseInt(page) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({ success: true, data: txns, total });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getAuditLogs(req, res) {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { phoneNumber: true, firstName: true } } },
    });
    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getFraudAlerts(req, res) {
  // Simple fraud detection: large transactions, multiple failed PINs
  try {
    const [largeTxns, lockedUsers] = await Promise.all([
      prisma.transaction.findMany({
        where: { amount: { gt: 5000000 }, createdAt: { gte: new Date(Date.now() - 86400000) } },
        include: { user: { select: { phoneNumber: true, firstName: true } } },
        orderBy: { amount: "desc" },
        take: 20,
      }),
      prisma.user.findMany({
        where: { pinLockedUntil: { gt: new Date() } },
        select: { phoneNumber: true, firstName: true, pinLockedUntil: true, failedPinAttempts: true },
      }),
    ]);

    res.json({ success: true, data: { largeTxns, lockedUsers } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { getDashboardStats, getUsers, updateUserStatus, creditUser, getTransactions, getAuditLogs, getFraudAlerts };
