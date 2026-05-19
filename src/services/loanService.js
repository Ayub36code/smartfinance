// src/services/loanService.js
const { prisma } = require("../config/database");
const walletService = require("./walletService");
const { generateReference } = require("../utils/generators");

class LoanService {
  async getCreditScore(userId) {
    // Simple credit scoring based on account history
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { wallet: true } });
    let score = 500; // Base score

    // Completed transactions
    const txCount = await prisma.transaction.count({ where: { userId, status: "COMPLETED" } });
    score += Math.min(txCount * 2, 200);

    // Savings balance
    const savings = await prisma.savings.findFirst({ where: { userId } });
    if (parseFloat(savings?.balance || 0) > 50000) score += 100;
    if (parseFloat(savings?.balance || 0) > 500000) score += 150;

    // Existing loans
    const badLoans = await prisma.loan.count({ where: { userId, status: { in: ["OVERDUE", "DEFAULTED"] } } });
    score -= badLoans * 100;

    return Math.max(0, Math.min(1000, score));
  }

  getMaxLoanAmount(creditScore) {
    if (creditScore < 400) return 0;
    if (creditScore < 500) return 100000;
    if (creditScore < 600) return 500000;
    if (creditScore < 700) return 1000000;
    if (creditScore < 800) return 3000000;
    return 10000000;
  }

  async getActiveLoan(userId) {
    return prisma.loan.findFirst({
      where: { userId, status: { in: ["APPROVED", "ACTIVE"] } },
      include: { repayments: true },
    });
  }

  async getLoanHistory(userId) {
    return prisma.loan.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  }

  async requestLoan({ userId, amount, tenor, amountDue }) {
    const creditScore = await this.getCreditScore(userId);
    const maxAmount = this.getMaxLoanAmount(creditScore);

    if (amount > maxAmount) throw new Error(`Max loan amount is UGX ${maxAmount.toLocaleString()}`);
    if (creditScore < 400) throw new Error("Credit score too low for a loan");

    const reference = generateReference("LN");
    const dueDate = new Date();
    dueDate.setMonth(dueDate.getMonth() + tenor);

    const loan = await prisma.$transaction(async (tx) => {
      const newLoan = await tx.loan.create({
        data: {
          userId,
          reference,
          amount,
          interestRate: parseFloat(process.env.LOAN_INTEREST_RATE) || 18,
          tenor,
          status: "ACTIVE",
          amountDue,
          dueDate,
          disbursedAt: new Date(),
          creditScore,
        },
      });

      // Disburse to wallet
      await walletService.credit({
        userId,
        amount,
        type: "LOAN_DISBURSEMENT",
        description: `Loan disbursement - ${reference}`,
        metadata: { loanId: newLoan.id, tenor },
      });

      return newLoan;
    });

    return loan;
  }

  async repayLoan({ userId, loanId, amount }) {
    const loan = await prisma.loan.findUnique({
      where: { id: loanId },
      include: { repayments: true },
    });
    if (!loan) throw new Error("Loan not found");
    if (!["ACTIVE", "APPROVED", "OVERDUE"].includes(loan.status)) {
      throw new Error("Loan is not active");
    }

    const reference = generateReference("LRP");
    const remaining = parseFloat(loan.amountDue) - parseFloat(loan.amountPaid);
    if (amount > remaining) throw new Error(`Max repayment is UGX ${remaining.toLocaleString()}`);

    await walletService.debit({
      userId,
      amount,
      fee: 0,
      type: "LOAN_REPAYMENT",
      description: `Loan repayment - ${loan.reference}`,
      metadata: { loanId },
    });

    const newPaid = parseFloat(loan.amountPaid) + amount;
    const newRemaining = parseFloat(loan.amountDue) - newPaid;
    const status = newRemaining <= 0 ? "PAID" : loan.status;

    await prisma.$transaction(async (tx) => {
      await tx.loanRepayment.create({
        data: { loanId, amount, reference },
      });

      await tx.loan.update({
        where: { id: loanId },
        data: {
          amountPaid: { increment: amount },
          status,
          paidAt: newRemaining <= 0 ? new Date() : undefined,
        },
      });
    });

    return { remaining: newRemaining, status, reference };
  }
}

module.exports = new LoanService();
