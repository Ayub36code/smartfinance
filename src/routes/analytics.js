// src/routes/analytics.js
const express = require("express");
const router = express.Router();
const {
  getTransactionVolume,
  getUserGrowth,
  getRevenueStats,
  getLoanAnalytics,
  getSavingsAnalytics,
} = require("../controllers/analyticsController");
const { adminAuth } = require("../middleware/auth");

// All analytics require admin auth
router.use(adminAuth);

router.get("/transactions/volume", getTransactionVolume);
router.get("/users/growth", getUserGrowth);
router.get("/revenue", getRevenueStats);
router.get("/loans", getLoanAnalytics);
router.get("/savings", getSavingsAnalytics);

module.exports = router;
