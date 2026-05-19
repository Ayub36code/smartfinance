// src/utils/audit.js
/**
 * Audit Log Utility
 * Records all significant actions for compliance and security
 */
const { prisma } = require("../config/database");
const logger = require("../config/logger");

const AUDIT_ACTIONS = {
  USER_REGISTERED: "USER_REGISTERED",
  USER_LOGIN: "USER_LOGIN",
  USER_LOGOUT: "USER_LOGOUT",
  USER_PIN_CHANGED: "USER_PIN_CHANGED",
  USER_PIN_LOCKED: "USER_PIN_LOCKED",
  USER_STATUS_CHANGED: "USER_STATUS_CHANGED",
  TRANSACTION_CREATED: "TRANSACTION_CREATED",
  TRANSACTION_REVERSED: "TRANSACTION_REVERSED",
  LOAN_REQUESTED: "LOAN_REQUESTED",
  LOAN_APPROVED: "LOAN_APPROVED",
  LOAN_REPAID: "LOAN_REPAID",
  SAVINGS_DEPOSIT: "SAVINGS_DEPOSIT",
  SAVINGS_WITHDRAWAL: "SAVINGS_WITHDRAWAL",
  INVESTMENT_CREATED: "INVESTMENT_CREATED",
  INVESTMENT_WITHDRAWN: "INVESTMENT_WITHDRAWN",
  ADMIN_USER_CREDITED: "ADMIN_USER_CREDITED",
  ADMIN_STATUS_CHANGED: "ADMIN_STATUS_CHANGED",
  FRAUD_DETECTED: "FRAUD_DETECTED",
};

/**
 * Log an audit event
 */
async function audit({ userId, action, entity, entityId, oldData, newData, ipAddress, userAgent } = {}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId || null,
        action,
        entity: entity || "system",
        entityId: entityId || null,
        oldData: oldData || null,
        newData: newData || null,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
  } catch (err) {
    // Never let audit failure break the main flow
    logger.error("Audit log failed:", { action, userId, error: err.message });
  }
}

/**
 * Express middleware that adds audit helper to req
 */
function auditMiddleware(req, res, next) {
  req.audit = (action, data = {}) => {
    return audit({
      userId: req.userId || null,
      action,
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.headers["user-agent"],
      ...data,
    });
  };
  next();
}

module.exports = { audit, auditMiddleware, AUDIT_ACTIONS };
