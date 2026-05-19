// src/server.js — SmartFinance USSD Platform Entry Point
require("dotenv").config();

const app = require("./app");
const logger = require("./config/logger");
const { connectRedis } = require("./config/redis");
const { startJobs } = require("./jobs");
const { createQueues } = require("./jobs/queues");

const PORT = parseInt(process.env.PORT) || 3000;
const SERVICE_CODE = process.env.SERVICE_CODE || "*123#";

async function bootstrap() {
  try {
    // Connect to Redis (graceful fallback if unavailable)
    await connectRedis();
    logger.info("✅ Redis connected");

    // Initialize Bull queues
    createQueues();

    // Start cron jobs
    await startJobs();
    logger.info("✅ Background jobs started");

    // Start HTTP server
    const server = app.listen(PORT, "0.0.0.0", () => {
      logger.info("══════════════════════════════════════════");
      logger.info(`✅  SmartFinance USSD Platform v1.0.0`);
      logger.info(`🌐  http://localhost:${PORT}`);
      logger.info(`📱  USSD Code: ${SERVICE_CODE}`);
      logger.info(`🔗  POST /ussd  (Africa's Talking webhook)`);
      logger.info(`🏥  GET  /health`);
      logger.info(`🌍  ENV: ${process.env.NODE_ENV || "development"}`);
      logger.info("══════════════════════════════════════════");
    });

    // Graceful shutdown handlers
    const shutdown = async (signal) => {
      logger.info(`${signal} received — shutting down gracefully`);
      server.close(async () => {
        try {
          const { prisma } = require("./config/database");
          await prisma.$disconnect();
          logger.info("Database disconnected");
        } catch (e) { /* ignore */ }
        logger.info("Server closed. Goodbye! 👋");
        process.exit(0);
      });

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.error("Forced shutdown after timeout");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

    process.on("unhandledRejection", (reason, promise) => {
      logger.error("Unhandled Promise Rejection", { reason: String(reason) });
    });

    process.on("uncaughtException", (error) => {
      logger.error("Uncaught Exception", { error: error.message, stack: error.stack });
      process.exit(1);
    });

    return server;
  } catch (error) {
    logger.error("Bootstrap failed:", { error: error.message, stack: error.stack });
    process.exit(1);
  }
}

bootstrap();
