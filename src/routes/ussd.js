// src/routes/ussd.js
const express = require("express");
const router = express.Router();
const { handleUSSD } = require("../controllers/ussdController");

router.post("/", handleUSSD);
router.get("/", (req, res) => res.json({ message: "SmartFinance USSD endpoint. Use POST." }));

module.exports = router;
