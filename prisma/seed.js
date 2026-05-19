// prisma/seed.js
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Seed merchants
  const merchants = [
    { code: "SHOPRITE01", name: "Shoprite Supermarket", category: "Retail", phoneNumber: "+256700000001" },
    { code: "NAKUMATT01", name: "Nakumatt Store", category: "Retail", phoneNumber: "+256700000002" },
    { code: "TOTAL001", name: "Total Fuel Station", category: "Fuel", phoneNumber: "+256700000003" },
    { code: "SHELL001", name: "Shell Fuel Station", category: "Fuel", phoneNumber: "+256700000004" },
    { code: "JUMIA001", name: "Jumia Uganda", category: "E-commerce", phoneNumber: "+256700000005" },
    { code: "CAFE001", name: "Java House Cafe", category: "Food & Beverage", phoneNumber: "+256700000006" },
    { code: "KFC001", name: "KFC Uganda", category: "Fast Food", phoneNumber: "+256700000007" },
    { code: "CINEMA001", name: "Cinema Magic", category: "Entertainment", phoneNumber: "+256700000008" },
  ];

  for (const m of merchants) {
    await prisma.merchant.upsert({
      where: { code: m.code },
      update: {},
      create: m,
    });
  }
  console.log("✅ Merchants seeded");

  // Seed billers
  const billers = [
    { code: "UMEME", name: "UMEME Electricity", category: "UTILITY" },
    { code: "NWSC", name: "National Water & Sewerage Corp", category: "UTILITY" },
    { code: "DSTV", name: "DStv Cable TV", category: "BILL" },
    { code: "AIRTEL", name: "Airtel Uganda Postpaid", category: "BILL" },
    { code: "MTN", name: "MTN Uganda Postpaid", category: "BILL" },
    { code: "MUK", name: "Makerere University", category: "SCHOOL" },
    { code: "UCU", name: "Uganda Christian University", category: "SCHOOL" },
    { code: "KIU", name: "Kampala International University", category: "SCHOOL" },
    { code: "KCCA", name: "KCCA Property Rates", category: "BILL" },
    { code: "URA", name: "Uganda Revenue Authority", category: "BILL" },
    { code: "NITA", name: "NITA-U Services", category: "GOVERNMENT" },
    { code: "POSTA", name: "Posta Uganda", category: "UTILITY" },
  ];

  for (const b of billers) {
    await prisma.biller.upsert({
      where: { code: b.code },
      update: {},
      create: b,
    });
  }
  console.log("✅ Billers seeded");

  // Seed data bundles
  const bundles = [
    { network: "Airtel", name: "Daily 50MB", data: "50MB", validity: 1, price: 500 },
    { network: "Airtel", name: "Weekly 1GB", data: "1GB", validity: 7, price: 3000 },
    { network: "Airtel", name: "Monthly 5GB", data: "5GB", validity: 30, price: 10000 },
    { network: "Airtel", name: "Monthly 10GB", data: "10GB", validity: 30, price: 18000 },
    { network: "Airtel", name: "Monthly 20GB", data: "20GB", validity: 30, price: 30000 },
    { network: "MTN", name: "MTN 500MB", data: "500MB", validity: 7, price: 2000 },
    { network: "MTN", name: "MTN 3GB", data: "3GB", validity: 30, price: 8000 },
    { network: "MTN", name: "MTN 15GB", data: "15GB", validity: 30, price: 25000 },
    { network: "Lyca", name: "Lyca 2GB", data: "2GB", validity: 30, price: 6000 },
  ];

  for (const b of bundles) {
    await prisma.dataBundle.create({ data: b }).catch(() => {});
  }
  console.log("✅ Data bundles seeded");

  // Seed fraud rules
  const fraudRules = [
    { ruleName: "LARGE_TRANSACTION", description: "Single transaction over 10M UGX", threshold: 10000000, action: "FLAG" },
    { ruleName: "DAILY_LIMIT_90", description: "Daily spending over 90% of limit", threshold: 4500000, action: "NOTIFY" },
    { ruleName: "RAPID_TRANSACTIONS", description: "More than 10 transactions in 1 hour", threshold: 10, action: "FLAG" },
  ];

  for (const r of fraudRules) {
    await prisma.fraudRule.create({ data: r }).catch(() => {});
  }
  console.log("✅ Fraud rules seeded");

  // Seed demo user
  const pinHash = await bcrypt.hash("1234", 12);
  const demoUser = await prisma.user.upsert({
    where: { phoneNumber: "+256700000000" },
    update: {},
    create: {
      phoneNumber: "+256700000000",
      firstName: "Demo",
      lastName: "User",
      pinHash,
      status: "ACTIVE",
      isKycVerified: true,
      wallet: {
        create: {
          accountNumber: "SF1000000000",
          balance: 500000,
          currency: "UGX",
        },
      },
    },
    include: { wallet: true },
  });

  // Create savings for demo user
  await prisma.savings.upsert({
    where: { accountNumber: `SAVSF1000000000` },
    update: {},
    create: {
      userId: demoUser.id,
      accountNumber: "SAVSF1000000000",
      name: "Main Savings",
      balance: 150000,
      interestRate: 5.0,
    },
  });

  console.log("✅ Demo user seeded");
  console.log("   Phone: +256700000000 (0700000000)");
  console.log("   PIN: 1234");
  console.log("   Balance: UGX 500,000");
  console.log("\n🌱 Seeding complete!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
