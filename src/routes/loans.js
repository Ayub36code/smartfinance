// src/routes/loans.js
const express = require("express");
const router = express.Router();
const { getCreditScore, getLoans, getActiveLoan, requestLoan, repayLoan } = require("../controllers/loansController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

router.use(authenticate);
router.get("/", getLoans);
router.get("/active", getActiveLoan);
router.get("/credit-score", getCreditScore);
router.post("/request", validate("loanRequest"), requestLoan);
router.post("/:loanId/repay", repayLoan);

module.exports = router;
