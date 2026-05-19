// src/services/airtimeService.js
const { prisma } = require("../config/database");
const walletService = require("./walletService");
const { generateReference } = require("../utils/generators");
const logger = require("../config/logger");

const MOCK_DATA_BUNDLES = [
  { id: "1", network: "Airtel", name: "Daily 50MB", data: "50MB", validity: 1, price: 500 },
  { id: "2", network: "Airtel", name: "Weekly 1GB", data: "1GB", validity: 7, price: 3000 },
  { id: "3", network: "Airtel", name: "Monthly 5GB", data: "5GB", validity: 30, price: 10000 },
  { id: "4", network: "Airtel", name: "Monthly 10GB", data: "10GB", validity: 30, price: 18000 },
  { id: "5", network: "Airtel", name: "Monthly 20GB", data: "20GB", validity: 30, price: 30000 },
  { id: "6", network: "MTN", name: "MTN 500MB", data: "500MB", validity: 7, price: 2000 },
  { id: "7", network: "MTN", name: "MTN 3GB", data: "3GB", validity: 30, price: 8000 },
  { id: "8", network: "MTN", name: "MTN 15GB", data: "15GB", validity: 30, price: 25000 },
];

class AirtimeService {
  async getDataBundles(network) {
    // In production, fetch from DB or AT API
    return network
      ? MOCK_DATA_BUNDLES.filter(b => b.network === network)
      : MOCK_DATA_BUNDLES;
  }

  async buyAirtime({ userId, phone, amount }) {
    const reference = generateReference("ATM");

    const walletResult = await walletService.debit({
      userId,
      amount,
      fee: 0,
      type: "BUY_AIRTIME",
      description: `Airtime for ${phone}`,
      metadata: { phone },
    });

    // In production: call Africa's Talking Airtime API
    try {
      const { AT } = require("../config/africastalking");
      // await AT.AIRTIME.send({ recipients: [{ phoneNumber: phone, amount, currencyCode: "UGX" }] });
    } catch (err) {
      logger.warn("AT Airtime API not available (sandbox mode)");
    }

    return { reference, newBalance: walletResult.newBalance };
  }

  async buyData({ userId, phone, bundle }) {
    const reference = generateReference("DAT");

    const walletResult = await walletService.debit({
      userId,
      amount: bundle.price,
      fee: 0,
      type: "BUY_DATA",
      description: `${bundle.data} data for ${phone}`,
      metadata: { phone, bundle: bundle.name },
    });

    return { reference, newBalance: walletResult.newBalance };
  }
}

module.exports = new AirtimeService();
