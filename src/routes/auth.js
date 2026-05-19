// src/routes/auth.js
const express = require("express");
const router = express.Router();
const { register, login, getProfile, changePin } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { auditMiddleware } = require("../utils/audit");

router.use(auditMiddleware);
router.post("/register", validate("register"), register);
router.post("/login", validate("login"), login);
router.get("/profile", authenticate, getProfile);
router.put("/change-pin", authenticate, validate("changePin"), changePin);

module.exports = router;
