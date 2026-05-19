// src/routes/payments.js
const express = require("express");
const router = express.Router();
const { getBillers, getMerchants, payBill, payMerchant, buyAirtime, getDataBundles, buyData } = require("../controllers/paymentsController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { fraudCheck } = require("../middleware/fraudDetection");

router.use(authenticate);
router.get("/billers", getBillers);
router.get("/merchants", getMerchants);
router.get("/data-bundles", getDataBundles);
router.post("/bill", validate("billPayment"), fraudCheck, payBill);
router.post("/merchant", validate("merchantPayment"), fraudCheck, payMerchant);
router.post("/airtime", validate("buyAirtime"), fraudCheck, buyAirtime);
router.post("/data", fraudCheck, buyData);

module.exports = router;
