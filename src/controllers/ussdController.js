// src/controllers/ussdController.js
const ussdEngine = require("../services/ussdEngine");
const logger = require("../config/logger");

/**
 * Main USSD webhook endpoint
 * Africa's Talking sends POST with: sessionId, phoneNumber, text, serviceCode, networkCode
 */
async function handleUSSD(req, res) {
  const startTime = Date.now();

  // AT sends form-encoded body
  const { sessionId, phoneNumber, text, serviceCode, networkCode } = req.body;

  if (!sessionId || !phoneNumber) {
    logger.warn("USSD: Missing required fields", { body: req.body });
    return res.send("END Service unavailable. Please try again.");
  }

  try {
    const response = await ussdEngine.process({
      sessionId,
      phoneNumber,
      text: text || "",
      serviceCode: serviceCode || process.env.AT_USSD_SERVICE_CODE,
      networkCode: networkCode || "",
    });

    const duration = Date.now() - startTime;
    logger.info("USSD Response", {
      sessionId,
      phoneNumber: phoneNumber.slice(-6),
      text: text?.slice(0, 50),
      responseType: response.startsWith("CON") ? "CON" : "END",
      duration: `${duration}ms`,
    });

    // AT expects plain text response
    res.set("Content-Type", "text/plain");
    res.send(response);
  } catch (error) {
    logger.error("USSD Controller Error", {
      error: error.message,
      stack: error.stack,
      sessionId,
      phoneNumber: phoneNumber.slice(-6),
    });
    res.set("Content-Type", "text/plain");
    res.send("END Service error. Please try again later.");
  }
}

module.exports = { handleUSSD };
