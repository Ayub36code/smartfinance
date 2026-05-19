// src/middleware/auth.js
const jwt = require("jsonwebtoken");
const { prisma } = require("../config/database");

const JWT_SECRET = process.env.JWT_SECRET || "change-me";

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, status: true, pinLockedUntil: true },
    });

    if (!user) return res.status(401).json({ success: false, message: "User not found" });
    if (user.status === "BLOCKED") return res.status(403).json({ success: false, message: "Account blocked" });
    if (user.status === "SUSPENDED") return res.status(403).json({ success: false, message: "Account suspended" });

    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired" });
    }
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
}

function adminAuth(req, res, next) {
  const secret = req.headers["x-admin-secret"];
  if (secret !== process.env.ADMIN_SECRET) {
    return res.status(403).json({ success: false, message: "Admin access denied" });
  }
  req.adminId = "admin";
  next();
}

module.exports = { authenticate, adminAuth };
