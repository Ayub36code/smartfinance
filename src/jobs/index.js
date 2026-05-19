// src/jobs/index.js
const cron = require("node-cron");
const logger = require("../config/logger");
const savingsService = require("../services/savingsService");
const investmentService = require("../services/investmentService");
const { prisma } = require("../config/database");

async function startJobs() {
  // Apply savings interest daily at midnight
  cron.schedule("0 0 * * *", async () => {
    try {
      logger.info("Job: Applying daily savings interest");
      await savingsService.applyInterest();
      logger.info("Job: Savings interest applied");
    } catch (err) {
      logger.error("Job: Savings interest error", err);
    }
  });

  // Process matured investments every hour
  cron.schedule("0 * * * *", async () => {
    try {
      logger.info("Job: Processing matured investments");
      await investmentService.processMaturedInvestments();
    } catch (err) {
      logger.error("Job: Investment maturity error", err);
    }
  });

  // Mark overdue loans every day at 6AM
  cron.schedule("0 6 * * *", async () => {
    try {
      logger.info("Job: Checking overdue loans");
      await prisma.loan.updateMany({
        where: {
          status: "ACTIVE",
          dueDate: { lt: new Date() },
        },
        data: { status: "OVERDUE" },
      });
      logger.info("Job: Overdue loans updated");
    } catch (err) {
      logger.error("Job: Overdue loans error", err);
    }
  });

  // Clean expired sessions every 30 minutes
  cron.schedule("*/30 * * * *", async () => {
    try {
      await prisma.session.deleteMany({
        where: {
          status: { in: ["ENDED", "TIMEOUT"] },
          updatedAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });
    } catch (err) {
      logger.error("Job: Session cleanup error", err);
    }
  });

  logger.info("✅ Cron jobs scheduled");
}

module.exports = { startJobs };
