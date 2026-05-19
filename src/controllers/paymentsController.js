// src/controllers/paymentsController.js
const paymentService = require("../services/paymentService");
const airtimeService = require("../services/airtimeService");
const userService = require("../services/userService");

async function getBillers(req, res) {
  try {
    const billers = await paymentService.getBillers(req.query.category || "ALL");
    res.json({ success: true, data: billers });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function getMerchants(req, res) {
  try {
    const { prisma } = require("../config/database");
    const merchants = await prisma.merchant.findMany({ where: { isActive: true } });
    res.json({ success: true, data: merchants });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function payBill(req, res) {
  try {
    const { billerCode, billerName, accountRef, amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await paymentService.payBill({ userId: req.userId, billerCode, billerName, accountRef, amount });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function payMerchant(req, res) {
  try {
    const { merchantCode, merchantName, amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const walletService = require("../services/walletService");
    const fee = walletService.calculateFee(amount, "MERCHANT");
    const result = await paymentService.payMerchant({ senderId: req.userId, merchantCode, merchantName, amount, fee });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function buyAirtime(req, res) {
  try {
    const { phone, amount, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await airtimeService.buyAirtime({ userId: req.userId, phone, amount });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

async function getDataBundles(req, res) {
  try {
    const bundles = await airtimeService.getDataBundles(req.query.network);
    res.json({ success: true, data: bundles });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
}

async function buyData(req, res) {
  try {
    const { phone, bundle, pin } = req.body;
    if (pin) {
      const valid = await userService.verifyPin(req.userId, pin);
      if (!valid) return res.status(401).json({ success: false, message: "Invalid PIN" });
    }
    const result = await airtimeService.buyData({ userId: req.userId, phone, bundle });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(400).json({ success: false, message: e.message });
  }
}

module.exports = { getBillers, getMerchants, payBill, payMerchant, buyAirtime, getDataBundles, buyData };
