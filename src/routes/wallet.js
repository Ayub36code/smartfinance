// src/routes/wallet.js
const express = require("express");
const router = express.Router();
const { getBalance, sendMoney, getTransactions, getTransactionByRef } = require("../controllers/walletController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { fraudCheck } = require("../middleware/fraudDetection");

router.use(authenticate);
router.get("/balance", getBalance);
router.post("/send", validate("sendMoney"), fraudCheck, sendMoney);
router.get("/transactions", getTransactions);
router.get("/transactions/:reference", getTransactionByRef);

module.exports = router;
