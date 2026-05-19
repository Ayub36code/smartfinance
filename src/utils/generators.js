// src/utils/generators.js
const { v4: uuidv4 } = require("uuid");

function generateReference(prefix = "TXN") {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}${ts}${rand}`;
}

function generateAccountNumber() {
  const prefix = "SF";
  const num = Math.floor(1000000000 + Math.random() * 9000000000);
  return `${prefix}${num}`;
}

function generateOTP(length = 6) {
  const digits = "0123456789";
  let otp = "";
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * digits.length)];
  }
  return otp;
}

module.exports = { generateReference, generateAccountNumber, generateOTP };
