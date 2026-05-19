// src/config/africastalking.js
const AfricasTalking = require("africastalking");

const AT = AfricasTalking({
  apiKey: process.env.AT_API_KEY || "sandbox-api-key",
  username: process.env.AT_USERNAME || "sandbox",
});

const sms = AT.SMS;
const ussd = AT.USSD;

/**
 * Send SMS notification
 * @param {string} phone - Phone number
 * @param {string} message - SMS message
 */
async function sendSMS(phone, message) {
  try {
    const result = await sms.send({
      to: [phone],
      message,
      from: process.env.AT_SENDER_ID || "SmartFin",
    });
    return { success: true, data: result };
  } catch (error) {
    // Log but don't throw — SMS failure shouldn't break transaction
    const logger = require("./logger");
    logger.error("SMS send failed:", { phone, error: error.message });
    return { success: false, error: error.message };
  }
}

module.exports = { AT, sms, ussd, sendSMS };
