// src/middleware/errorHandler.js
const logger = require("../config/logger");

function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
  });
}

function errorHandler(err, req, res, next) {
  logger.error("Unhandled error", {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    success: false,
    message: process.env.NODE_ENV === "production"
      ? "An error occurred. Please try again."
      : err.message,
  });
}

module.exports = { notFound, errorHandler };
