// src/middleware/fraudDetection.js
/**
 * Basic Fraud Detection Middleware
 * Flags suspicious transactions before they're processed
 */
const { prisma } = require("../config/database");
const logger = require("../config/logger");

const FRAUD_THRESHOLDS = {
  LARGE_TRANSACTION: parseFloat(process.env.FRAUD_LARGE_TXN) || 5000000,
  RAPID_COUNT: 10,     // max transactions per hour
  RAPID_WINDOW: 3600,  // seconds
};

/**
 * Check for large transaction
 */
async function checkLargeTransaction(userId, amount) {
  if (amount >= FRAUD_THRESHOLDS.LARGE_TRANSACTION) {
    logger.warn("FRAUD: Large transaction detected", { userId, amount });
    await logFraudEvent(userId, "LARGE_TRANSACTION", { amount });
    return { flagged: true, reason: "Large transaction flagged for review" };
  }
  return { flagged: false };
}

/**
 * Check for rapid successive transactions
 */
async function checkRapidTransactions(userId) {
  const since = new Date(Date.now() - FRAUD_THRESHOLDS.RAPID_WINDOW * 1000);
  const count = await prisma.transaction.count({
    where: {
      userId,
      createdAt: { gte: since },
      status: "COMPLETED",
    },
  });

  if (count >= FRAUD_THRESHOLDS.RAPID_COUNT) {
    logger.warn("FRAUD: Rapid transactions detected", { userId, count });
    await logFraudEvent(userId, "RAPID_TRANSACTIONS", { count });
    return { flagged: true, reason: "Too many transactions in short period" };
  }
  return { flagged: false };
}

/**
 * Log fraud event to audit log
 */
async function logFraudEvent(userId, eventType, metadata) {
  await prisma.auditLog.create({
    data: {
      userId,
      action: `FRAUD_${eventType}`,
      entity: "transaction",
      newData: metadata,
    },
  }).catch((err) => logger.error("Failed to log fraud event:", err));
}

/**
 * Express middleware for transaction fraud checks
 * Used on send money, withdraw, and payment routes
 */
async function fraudCheck(req, res, next) {
  if (!req.userId) return next();

  const amount = parseFloat(req.body?.amount || 0);
  if (!amount) return next();

  try {
    const [largeTxn, rapid] = await Promise.all([
      checkLargeTransaction(req.userId, amount),
      checkRapidTransactions(req.userId),
    ]);

    if (largeTxn.flagged) {
      // Flag but allow — in production you might block
      req.fraudFlags = req.fraudFlags || [];
      req.fraudFlags.push(largeTxn.reason);
      logger.warn("Fraud flag (LARGE_TXN) - allowing", { userId: req.userId, amount });
    }

    if (rapid.flagged) {
      return res.status(429).json({
        success: false,
        message: "Transaction limit reached. Please wait before trying again.",
      });
    }

    next();
  } catch (err) {
    logger.error("Fraud check error:", err);
    next(); // Don't block on fraud check failure
  }
}

module.exports = { fraudCheck, checkLargeTransaction, checkRapidTransactions };
