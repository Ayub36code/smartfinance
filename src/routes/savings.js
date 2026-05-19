// src/routes/savings.js
const express = require("express");
const router = express.Router();
const { getSavings, deposit, withdraw } = require("../controllers/savingsController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

router.use(authenticate);
router.get("/", getSavings);
router.post("/deposit", validate("deposit"), deposit);
router.post("/withdraw", validate("deposit"), withdraw);

module.exports = router;
