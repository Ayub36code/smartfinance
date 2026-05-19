// src/controllers/investmentsController.js
const investmentService = require("../services/investmentService");
const userService = require("../services/userService");

async function getPlans(req, res) {
  const { type = "FIXED" } = req.query;
  const plans = investmentService.getPlans(type.toUpperCase());
  res.json({ success: true, data: plans });
}

async function getInvestments(req, res) {
  try {
    const investments = await investmentService.getUserInvestments(req.userId);
    const active = investments.filter(i => i.status === "ACTIVE");
    const matured = investments.filter(i => i.status === "MATURED");
    const totalInvested = active.reduce((s, i) => s + parseFloat(i.principal), 0);
    const totalExpected = active.reduce((s, i) => s + parseFloat(i.totalReturn), 0);
    res.json({ success: true, data: investments, summary: { totalInvested, totalExpected, activeCount: active.length, maturedCount: matured.length } });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function createInvestment(req, res) {
  try {
    const { planName, principal, interestRate, tenor, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const returns = (principal * interestRate * tenor) / (100 * 365);
    const totalReturn = principal + returns;
    const result = await investmentService.invest({ userId: req.userId, planName, principal, interestRate, tenor, returns, totalReturn });
    res.status(201).json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function withdrawInvestment(req, res) {
  try {
    const { pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await investmentService.withdraw({ userId: req.userId, investmentId: req.params.id });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

module.exports = { getPlans, getInvestments, createInvestment, withdrawInvestment };
