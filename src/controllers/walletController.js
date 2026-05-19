// src/controllers/walletController.js
const walletService = require("../services/walletService");
const transactionService = require("../services/transactionService");
const userService = require("../services/userService");

async function getBalance(req, res) {
  try {
    const wallet = await walletService.getWallet(req.userId);
    res.json({
      success: true,
      data: {
        balance: wallet?.balance || 0,
        lockedBalance: wallet?.lockedBalance || 0,
        available: parseFloat(wallet?.balance || 0) - parseFloat(wallet?.lockedBalance || 0),
        currency: wallet?.currency || "UGX",
        accountNumber: wallet?.accountNumber,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function sendMoney(req, res) {
  try {
    const { recipientPhone, amount, pin } = req.body;
    const isValid = await userService.verifyPin(req.userId, pin);
    if (!isValid) return res.status(401).json({ success: false, message: "Invalid PIN" });

    const fee = walletService.calculateFee(amount, "SEND");
    const result = await walletService.sendMoney({
      senderId: req.userId,
      recipientPhone,
      amount,
      fee,
    });

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
}

async function getTransactions(req, res) {
  try {
    const { page = 0, limit = 20, type } = req.query;
    const txns = await transactionService.getHistory(req.userId, {
      page: parseInt(page),
      limit: parseInt(limit),
      type,
    });
    res.json({ success: true, data: txns });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getTransactionByRef(req, res) {
  try {
    const txn = await transactionService.getByReference(req.params.reference);
    if (!txn || txn.userId !== req.userId) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }
    res.json({ success: true, data: txn });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { getBalance, sendMoney, getTransactions, getTransactionByRef };
