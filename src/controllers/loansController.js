// src/controllers/loansController.js
const loanService = require("../services/loanService");
const userService = require("../services/userService");
const { prisma } = require("../config/database");

async function getCreditScore(req, res) {
  try {
    const score = await loanService.getCreditScore(req.userId);
    const maxAmount = loanService.getMaxLoanAmount(score);
    res.json({
      success: true,
      data: {
        creditScore: score,
        rating: score >= 700 ? "Excellent" : score >= 600 ? "Good" : score >= 500 ? "Fair" : "Poor",
        maxLoanAmount: maxAmount,
        interestRate: parseFloat(process.env.LOAN_INTEREST_RATE) || 18,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function getLoans(req, res) {
  try {
    const loans = await loanService.getLoanHistory(req.userId);
    res.json({ success: true, data: loans });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function getActiveLoan(req, res) {
  try {
    const loan = await loanService.getActiveLoan(req.userId);
    res.json({ success: true, data: loan });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function requestLoan(req, res) {
  try {
    const { amount, tenor, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const rate = parseFloat(process.env.LOAN_INTEREST_RATE) || 18;
    const interest = (amount * rate * tenor) / (100 * 12);
    const amountDue = amount + interest;
    const loan = await loanService.requestLoan({ userId: req.userId, amount, tenor, amountDue });
    res.status(201).json({ success: true, data: loan });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function repayLoan(req, res) {
  try {
    const { amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await loanService.repayLoan({
      userId: req.userId,
      loanId: req.params.loanId,
      amount,
    });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

module.exports = { getCreditScore, getLoans, getActiveLoan, requestLoan, repayLoan };
