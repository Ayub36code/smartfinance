// src/controllers/savingsController.js
const savingsService = require("../services/savingsService");
const userService = require("../services/userService");

async function getSavings(req, res) {
  try {
    const savings = await savingsService.getUserSavings(req.userId);
    const total = savings.reduce((s, a) => s + parseFloat(a.balance), 0);
    const earned = savings.reduce((s, a) => s + parseFloat(a.interestEarned || 0), 0);
    res.json({ success: true, data: savings, summary: { totalBalance: total, totalInterestEarned: earned } });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function deposit(req, res) {
  try {
    const { amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await savingsService.deposit({ userId: req.userId, amount });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function withdraw(req, res) {
  try {
    const { amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await savingsService.withdraw({ userId: req.userId, amount });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

module.exports = { getSavings, deposit, withdraw };
