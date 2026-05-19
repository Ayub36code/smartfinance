// src/routes/investments.js
const express = require("express");
const router = express.Router();
const { getPlans, getInvestments, createInvestment, withdrawInvestment } = require("../controllers/investmentsController");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);
router.get("/plans", getPlans);
router.get("/", getInvestments);
router.post("/", createInvestment);
router.post("/:id/withdraw", withdrawInvestment);

module.exports = router;
