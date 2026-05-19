// src/config/database.js
const { PrismaClient } = require("@prisma/client");
const logger = require("./logger");

const prisma = new PrismaClient({
  log: [
    { emit: "event", level: "query" },
    { emit: "event", level: "error" },
    { emit: "event", level: "warn" },
  ],
});

if (process.env.NODE_ENV === "development") {
  prisma.$on("query", (e) => {
    logger.debug(`Query: ${e.query} | Duration: ${e.duration}ms`);
  });
}

prisma.$on("error", (e) => {
  logger.error("Prisma Error:", e);
});

// Test connection
prisma.$connect()
  .then(() => logger.info("✅ Database connected"))
  .catch((err) => {
    logger.error("❌ Database connection failed:", err);
    process.exit(1);
  });

module.exports = { prisma };
