// src/services/paymentService.js
const { prisma } = require("../config/database");
const walletService = require("./walletService");
const { generateReference } = require("../utils/generators");

const MOCK_BILLERS = [
  { code: "UMEME", name: "UMEME Electricity", category: "UTILITY" },
  { code: "NWSC", name: "National Water", category: "UTILITY" },
  { code: "DSTV", name: "DStv Cable TV", category: "BILL" },
  { code: "AIRTEL", name: "Airtel Postpaid", category: "BILL" },
  { code: "MTN", name: "MTN Postpaid", category: "BILL" },
  { code: "MUK", name: "Makerere University", category: "SCHOOL" },
  { code: "UCU", name: "Uganda Christian University", category: "SCHOOL" },
  { code: "KIU", name: "Kampala International University", category: "SCHOOL" },
  { code: "KCCA", name: "KCCA Property Rates", category: "BILL" },
  { code: "URA", name: "Uganda Revenue Authority", category: "BILL" },
];

class PaymentService {
  async getBillers(category) {
    if (category === "ALL") return MOCK_BILLERS;
    return MOCK_BILLERS.filter(b => b.category === category);
  }

  async getMerchant(code) {
    return prisma.merchant.findUnique({ where: { code } });
  }

  async payBill({ userId, billerCode, billerName, accountRef, amount }) {
    const reference = generateReference("BLL");

    const walletResult = await walletService.debit({
      userId,
      amount,
      fee: 0,
      type: "PAY_BILL",
      description: `Bill payment to ${billerName} - Acc: ${accountRef}`,
      metadata: { billerCode, accountRef },
    });

    await prisma.billPayment.create({
      data: {
        userId,
        billerCode,
        billerName,
        accountRef,
        amount,
        reference,
        status: "COMPLETED",
      },
    });

    return { reference, newBalance: walletResult.newBalance };
  }

  async payMerchant({ senderId, merchantCode, merchantName, amount, fee }) {
    const reference = generateReference("MCH");

    const walletResult = await walletService.debit({
      userId: senderId,
      amount,
      fee,
      type: "MERCHANT_PAYMENT",
      description: `Payment to merchant ${merchantName}`,
      metadata: { merchantCode },
    });

    await prisma.merchantPayment.create({
      data: {
        senderId,
        merchantCode,
        merchantName,
        amount,
        reference,
        status: "COMPLETED",
      },
    });

    return { reference, newBalance: walletResult.newBalance };
  }
}

module.exports = new PaymentService();
