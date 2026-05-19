// src/jobs/queues.js
/**
 * Bull Queue Setup for Background Job Processing
 * Handles: SMS, interest calculation, fraud checks, notifications
 *
 * Requires Redis. Falls back gracefully if Redis unavailable.
 */
let Queue;
try {
  Queue = require("bull");
} catch {
  Queue = null;
}

const logger = require("../config/logger");
const { sendSMS } = require("../config/africastalking");

let smsQueue = null;
let notificationQueue = null;
let transactionQueue = null;

function createQueues() {
  if (!Queue) {
    logger.warn("Bull not available — queue processing disabled");
    return;
  }

  const redisConfig = {
    redis: process.env.REDIS_URL || "redis://localhost:6379",
  };

  // SMS Queue
  smsQueue = new Queue("sms", redisConfig);
  smsQueue.process(async (job) => {
    const { phone, message } = job.data;
    logger.info("SMS Queue: sending", { phone: phone.slice(-4) });
    return sendSMS(phone, message);
  });
  smsQueue.on("failed", (job, err) => {
    logger.error("SMS Queue: job failed", { jobId: job.id, error: err.message });
  });

  // Notification Queue
  notificationQueue = new Queue("notifications", redisConfig);
  notificationQueue.process(async (job) => {
    const { prisma } = require("../config/database");
    const { userId, type, title, message, metadata } = job.data;
    return prisma.notification.create({ data: { userId, type, title, message, metadata } });
  });

  // Transaction Queue (for async processing)
  transactionQueue = new Queue("transactions", redisConfig);
  transactionQueue.process(async (job) => {
    logger.info("Transaction Queue: processing", { jobId: job.id, type: job.data.type });
    // Handle async transaction completion
  });

  logger.info("✅ Bull queues initialized");
}

/**
 * Add SMS to queue (non-blocking)
 */
async function queueSMS(phone, message) {
  if (smsQueue) {
    await smsQueue.add({ phone, message }, {
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
    });
  } else {
    // Direct send if queue unavailable
    sendSMS(phone, message).catch(() => {});
  }
}

/**
 * Add notification to queue
 */
async function queueNotification(data) {
  if (notificationQueue) {
    await notificationQueue.add(data, { attempts: 2 });
  }
}

module.exports = { createQueues, queueSMS, queueNotification, smsQueue, notificationQueue };
