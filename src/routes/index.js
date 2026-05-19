// src/routes/index.js
const express = require("express");
const router = express.Router();

router.use("/ussd",               require("./ussd"));
router.use("/api/auth",           require("./auth"));
router.use("/api/wallet",         require("./wallet"));
router.use("/api/savings",        require("./savings"));
router.use("/api/loans",          require("./loans"));
router.use("/api/investments",    require("./investments"));
router.use("/api/payments",       require("./payments"));
router.use("/api/notifications",  require("./notifications"));
router.use("/api/admin",          require("./admin"));
router.use("/api/analytics",      require("./analytics"));

module.exports = router;
