// src/services/notificationService.js
const { prisma } = require("../config/database");
const { sendSMS } = require("../config/africastalking");
const { formatCurrency } = require("../utils/formatters");
const logger = require("../config/logger");

class NotificationService {
  async create({ userId, type, title, message, metadata }) {
    return prisma.notification.create({
      data: { userId, type, title, message, metadata },
    });
  }

  async getUserNotifications(userId, limit = 10) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  async markRead(notificationId) {
    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async sendWelcomeSMS(user) {
    const msg = `Welcome to SmartFinance, ${user.firstName}! Your account is ready. Dial *123# to access all financial services. Account: ${user.wallet?.accountNumber}`;
    await sendSMS(user.phoneNumber, msg);
    await this.create({
      userId: user.id,
      type: "SMS",
      title: "Welcome to SmartFinance",
      message: msg,
    });
  }

  async sendTransactionSMS(phone, { type, amount, recipient, ref }) {
    const msgs = {
      SENT: `SmartFinance: You sent ${formatCurrency(amount)} to ${recipient}. Ref: ${ref}. Dial *123# for balance.`,
      RECEIVED: `SmartFinance: You received ${formatCurrency(amount)}. Ref: ${ref}. Dial *123# for balance.`,
      WITHDRAW: `SmartFinance: Withdrawal of ${formatCurrency(amount)} initiated. Ref: ${ref}.`,
    };
    const msg = msgs[type] || `SmartFinance: Transaction ${ref} of ${formatCurrency(amount)} completed.`;
    await sendSMS(phone, msg);
  }

  async sendLoanSMS(phone, { amount, dueDate, ref }) {
    const msg = `SmartFinance: Loan of ${formatCurrency(amount)} disbursed. Ref: ${ref}. Due: ${dueDate}. Dial *123# to repay.`;
    await sendSMS(phone, msg);
  }
}

module.exports = new NotificationService();
