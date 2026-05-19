// src/routes/admin.js
const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const { adminAuth } = require("../middleware/auth");

router.use(adminAuth);
router.get("/stats", adminController.getDashboardStats);
router.get("/users", adminController.getUsers);
router.patch("/users/:userId/status", adminController.updateUserStatus);
router.post("/users/:userId/credit", adminController.creditUser);
router.get("/transactions", adminController.getTransactions);
router.get("/audit-logs", adminController.getAuditLogs);
router.get("/fraud-alerts", adminController.getFraudAlerts);

module.exports = router;
