// src/utils/validators.js
function validatePhone(phone) {
  // Uganda phone numbers: +256XXXXXXXXX
  return /^\+256[0-9]{9}$/.test(phone);
}

function validateAmount(amount, min = 0, max = Infinity) {
  return !isNaN(amount) && amount >= min && amount <= max && isFinite(amount);
}

function validatePin(pin) {
  return /^\d{4}$/.test(pin);
}

function validateName(name) {
  return typeof name === "string" && name.trim().length >= 2 && name.trim().length <= 100;
}

module.exports = { validatePhone, validateAmount, validatePin, validateName };
