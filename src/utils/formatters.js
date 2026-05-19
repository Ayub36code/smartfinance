// src/utils/formatters.js
function formatCurrency(amount, currency = "UGX") {
  const num = parseFloat(amount || 0);
  return `${currency} ${num.toLocaleString("en-UG", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatDate(date) {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-UG", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function formatDateTime(date) {
  if (!date) return "N/A";
  return new Date(date).toLocaleString("en-UG", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function maskPhone(phone) {
  if (!phone) return "****";
  const clean = phone.replace(/\+256/, "0");
  return clean.slice(0, 4) + "****" + clean.slice(-3);
}

function maskAccount(account) {
  if (!account) return "****";
  return account.slice(0, 3) + "****" + account.slice(-3);
}

module.exports = { formatCurrency, formatDate, formatDateTime, maskPhone, maskAccount };
