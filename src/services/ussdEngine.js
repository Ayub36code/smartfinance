// src/services/ussdEngine.js
/**
 * SmartFinance USSD Menu Engine
 * Handles all menu navigation, state management, and response building
 */
const sessionService = require("./sessionService");
const userService = require("./userService");
const walletService = require("./walletService");
const transactionService = require("./transactionService");
const savingsService = require("./savingsService");
const loanService = require("./loanService");
const investmentService = require("./investmentService");
const paymentService = require("./paymentService");
const airtimeService = require("./airtimeService");
const notificationService = require("./notificationService");
const logger = require("../config/logger");
const { formatCurrency, formatDate, maskPhone } = require("../utils/formatters");
const { validatePin, validatePhone, validateAmount } = require("../utils/validators");

// ─── RESPONSE BUILDERS ────────────────────────────────────────────────────────
const CON = (text) => `CON ${text}`;
const END = (text) => `END ${text}`;

class USSDEngine {
  async process({ sessionId, phoneNumber, text, serviceCode, networkCode }) {
    const session = await sessionService.getOrCreate(sessionId, phoneNumber, serviceCode);
    await sessionService.appendInput(sessionId, text);

    // Parse input chain
    const inputs = text ? text.split("*").filter((i) => i !== "") : [];
    const currentInput = inputs[inputs.length - 1] || "";

    logger.info("USSD Request", { sessionId, phoneNumber, text, menu: session.currentMenu });

    try {
      const response = await this.route(session, inputs, currentInput, phoneNumber);
      return response;
    } catch (error) {
      logger.error("USSD Engine Error", { error: error.message, sessionId });
      await sessionService.end(sessionId);
      return END(`❌ Service error. Please try again.\nRef: ${sessionId.slice(-8).toUpperCase()}`);
    }
  }

  async route(session, inputs, currentInput, phoneNumber) {
    const menu = session.currentMenu;
    const state = session.state;

    // ─── MAIN MENU ─────────────────────────────────────────────────────────
    if (inputs.length === 0 || menu === "MAIN") {
      return this.mainMenu(session);
    }

    // Route based on current menu
    switch (menu) {
      // ─── AUTH FLOWS ──────────────────────────────────────────────────────
      case "MAIN":           return this.handleMain(session, currentInput);
      case "REGISTER_NAME":  return this.handleRegisterName(session, currentInput);
      case "REGISTER_PIN":   return this.handleRegisterPin(session, currentInput);
      case "REGISTER_PIN2":  return this.handleRegisterPin2(session, currentInput);
      case "LOGIN_PIN":      return this.handleLoginPin(session, currentInput, phoneNumber);

      // ─── DASHBOARD ───────────────────────────────────────────────────────
      case "DASHBOARD":      return this.handleDashboard(session, currentInput);

      // ─── MY ACCOUNT ──────────────────────────────────────────────────────
      case "ACCOUNT":        return this.handleAccount(session, currentInput);
      case "ACCOUNT_SETTINGS": return this.handleAccountSettings(session, currentInput);

      // ─── SEND MONEY ──────────────────────────────────────────────────────
      case "SEND_PHONE":     return this.handleSendPhone(session, currentInput);
      case "SEND_AMOUNT":    return this.handleSendAmount(session, currentInput);
      case "SEND_PIN":       return this.handleSendPin(session, currentInput);
      case "SEND_CONFIRM":   return this.handleSendConfirm(session, currentInput);

      // ─── WITHDRAW ────────────────────────────────────────────────────────
      case "WITHDRAW_AMOUNT": return this.handleWithdrawAmount(session, currentInput);
      case "WITHDRAW_AGENT":  return this.handleWithdrawAgent(session, currentInput);
      case "WITHDRAW_PIN":    return this.handleWithdrawPin(session, currentInput);

      // ─── AIRTIME ─────────────────────────────────────────────────────────
      case "AIRTIME_PHONE":  return this.handleAirtimePhone(session, currentInput);
      case "AIRTIME_AMOUNT": return this.handleAirtimeAmount(session, currentInput);
      case "AIRTIME_PIN":    return this.handleAirtimePin(session, currentInput);

      // ─── DATA BUNDLES ────────────────────────────────────────────────────
      case "DATA_PHONE":     return this.handleDataPhone(session, currentInput);
      case "DATA_BUNDLES":   return this.handleDataBundles(session, currentInput);
      case "DATA_PIN":       return this.handleDataPin(session, currentInput);

      // ─── PAYMENTS ────────────────────────────────────────────────────────
      case "PAYMENTS":       return this.handlePayments(session, currentInput);
      case "PAY_BILL_CODE":  return this.handleBillCode(session, currentInput);
      case "PAY_BILL_ACCT":  return this.handleBillAccount(session, currentInput);
      case "PAY_BILL_AMOUNT":return this.handleBillAmount(session, currentInput);
      case "PAY_BILL_PIN":   return this.handleBillPin(session, currentInput);
      case "MERCHANT_CODE":  return this.handleMerchantCode(session, currentInput);
      case "MERCHANT_AMOUNT":return this.handleMerchantAmount(session, currentInput);
      case "MERCHANT_PIN":   return this.handleMerchantPin(session, currentInput);

      // ─── SAVINGS ─────────────────────────────────────────────────────────
      case "SAVINGS":        return this.handleSavings(session, currentInput);
      case "SAVE_AMOUNT":    return this.handleSaveAmount(session, currentInput);
      case "SAVE_PIN":       return this.handleSavePin(session, currentInput);
      case "SAVINGS_WITHDRAW_AMOUNT": return this.handleSavingsWithdrawAmount(session, currentInput);
      case "SAVINGS_WITHDRAW_PIN":    return this.handleSavingsWithdrawPin(session, currentInput);

      // ─── LOANS ───────────────────────────────────────────────────────────
      case "LOANS":          return this.handleLoans(session, currentInput);
      case "LOAN_AMOUNT":    return this.handleLoanAmount(session, currentInput);
      case "LOAN_TENOR":     return this.handleLoanTenor(session, currentInput);
      case "LOAN_PIN":       return this.handleLoanPin(session, currentInput);
      case "LOAN_REPAY_AMOUNT": return this.handleLoanRepayAmount(session, currentInput);
      case "LOAN_REPAY_PIN":    return this.handleLoanRepayPin(session, currentInput);

      // ─── INVESTMENTS ─────────────────────────────────────────────────────
      case "INVESTMENTS":    return this.handleInvestments(session, currentInput);
      case "INVEST_PLAN":    return this.handleInvestPlan(session, currentInput);
      case "INVEST_AMOUNT":  return this.handleInvestAmount(session, currentInput);
      case "INVEST_PIN":     return this.handleInvestPin(session, currentInput);
      case "INVEST_WITHDRAW_PIN": return this.handleInvestWithdrawPin(session, currentInput);

      // ─── HISTORY ─────────────────────────────────────────────────────────
      case "HISTORY":        return this.handleHistory(session, currentInput);

      // ─── SETTINGS ────────────────────────────────────────────────────────
      case "SETTINGS":       return this.handleSettings(session, currentInput);
      case "CHANGE_PIN_OLD": return this.handleChangePinOld(session, currentInput);
      case "CHANGE_PIN_NEW": return this.handleChangePinNew(session, currentInput);
      case "CHANGE_PIN_CONFIRM": return this.handleChangePinConfirm(session, currentInput);

      // ─── NOTIFICATIONS ───────────────────────────────────────────────────
      case "NOTIFICATIONS":  return this.handleNotifications(session, currentInput);

      // ─── FINANCIAL SERVICES ──────────────────────────────────────────────
      case "FINANCIAL_SERVICES": return this.handleFinancialServices(session, currentInput);

      default:
        return this.mainMenu(session);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  MAIN MENU
  // ═══════════════════════════════════════════════════════════════════════════

  mainMenu(session) {
    sessionService.update(session.sessionId, { currentMenu: "MAIN", state: {} });
    return CON(
      `🏦 Welcome to SmartFinance\n` +
      `Your Trusted Financial Partner\n` +
      `─────────────────\n` +
      `1. Register\n` +
      `2. Login\n` +
      `3. Financial Services\n` +
      `0. Exit`
    );
  }

  async handleMain(session, input) {
    switch (input) {
      case "1": return this.startRegister(session);
      case "2": return this.startLogin(session);
      case "3": return this.financialServicesPublic(session);
      case "0":
        await sessionService.end(session.sessionId);
        return END("Thank you for using SmartFinance.\nStay smart with your money! 💚");
      default:
        return CON(
          `Invalid option. Please try again.\n` +
          `1. Register\n2. Login\n3. Financial Services\n0. Exit`
        );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  REGISTRATION
  // ═══════════════════════════════════════════════════════════════════════════

  async startRegister(session) {
    // Check if already registered
    const existing = await userService.findByPhone(session.phoneNumber);
    if (existing) {
      return CON(`⚠️ Account exists for\n${maskPhone(session.phoneNumber)}\n\n1. Login instead\n0. Back`);
    }
    await sessionService.update(session.sessionId, { currentMenu: "REGISTER_NAME" });
    return CON(`📝 Create Account\n─────────────────\nEnter your full name:\n(e.g. John Doe)`);
  }

  async handleRegisterName(session, input) {
    const name = input.trim();
    if (name.length < 3 || name.length > 50) {
      return CON(`❌ Name must be 3-50 characters.\nEnter your full name:`);
    }
    await sessionService.setState(session.sessionId, {
      regName: name,
      currentMenu: "REGISTER_PIN",
    });
    return CON(`📝 Create PIN\n─────────────────\nCreate a 4-digit PIN:\n(Keep it secret!)`);
  }

  async handleRegisterPin(session, input) {
    if (!/^\d{4}$/.test(input)) {
      return CON(`❌ PIN must be exactly 4 digits.\nCreate a 4-digit PIN:`);
    }
    // Check weak PINs
    const weakPins = ["1234", "0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999"];
    if (weakPins.includes(input)) {
      return CON(`❌ PIN too simple. Choose a stronger PIN.\nCreate a 4-digit PIN:`);
    }
    await sessionService.setState(session.sessionId, {
      regPin: input,
      currentMenu: "REGISTER_PIN2",
    });
    return CON(`🔐 Confirm PIN\n─────────────────\nEnter PIN again to confirm:`);
  }

  async handleRegisterPin2(session, input) {
    const { regName, regPin } = session.state;
    if (input !== regPin) {
      return CON(`❌ PINs do not match!\nCreate a 4-digit PIN:`);
    }

    try {
      const nameParts = regName.trim().split(" ");
      const user = await userService.create({
        phoneNumber: session.phoneNumber,
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(" ") || "",
        pin: regPin,
      });

      await sessionService.update(session.sessionId, {
        userId: user.id,
        currentMenu: "DASHBOARD",
        state: { authenticated: true },
      });

      // Send welcome SMS
      notificationService.sendWelcomeSMS(user).catch(() => {});

      return CON(
        `✅ Account Created!\n` +
        `─────────────────\n` +
        `Name: ${regName}\n` +
        `Phone: ${maskPhone(session.phoneNumber)}\n` +
        `Account: ${user.wallet?.accountNumber}\n\n` +
        `Press 1 to continue to dashboard`
      );
    } catch (error) {
      logger.error("Registration error:", error);
      return END(`❌ Registration failed.\n${error.message || "Please try again."}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LOGIN
  // ═══════════════════════════════════════════════════════════════════════════

  async startLogin(session) {
    const user = await userService.findByPhone(session.phoneNumber);
    if (!user) {
      return CON(`⚠️ No account found.\n1. Register\n0. Back`);
    }
    if (user.status === "BLOCKED") {
      return END(`🚫 Account blocked.\nContact support:\n0800-SMART-FIN`);
    }
    if (user.status === "SUSPENDED") {
      return END(`⚠️ Account suspended.\nContact support:\n0800-SMART-FIN`);
    }

    await sessionService.update(session.sessionId, { currentMenu: "LOGIN_PIN" });
    return CON(`🔐 Login\n─────────────────\nWelcome back, ${user.firstName}!\nEnter your 4-digit PIN:`);
  }

  async handleLoginPin(session, input, phoneNumber) {
    if (!/^\d{4}$/.test(input)) {
      return CON(`❌ Invalid PIN format.\nEnter your 4-digit PIN:`);
    }

    const user = await userService.findByPhone(session.phoneNumber);
    if (!user) return END("Account not found.");

    // Check PIN lock
    if (user.pinLockedUntil && new Date() < new Date(user.pinLockedUntil)) {
      const minutes = Math.ceil((new Date(user.pinLockedUntil) - new Date()) / 60000);
      return END(`🔒 Account locked.\nTry again in ${minutes} min.\nForgot PIN? Call 0800-SMART-FIN`);
    }

    const isValid = await userService.verifyPin(user.id, input);
    if (!isValid) {
      const attemptsLeft = await userService.recordFailedPin(user.id);
      if (attemptsLeft <= 0) {
        return END(`🔒 Too many wrong PINs.\nAccount locked 30 mins.\nCall 0800-SMART-FIN for help.`);
      }
      return CON(`❌ Wrong PIN. ${attemptsLeft} attempt(s) left.\nEnter your 4-digit PIN:`);
    }

    // Successful login
    await userService.resetFailedPin(user.id);
    await sessionService.update(session.sessionId, {
      userId: user.id,
      currentMenu: "DASHBOARD",
      state: { authenticated: true },
    });

    return this.showDashboard(session, user);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  DASHBOARD
  // ═══════════════════════════════════════════════════════════════════════════

  async showDashboard(session, user) {
    if (!user) user = await userService.findById(session.userId);
    const wallet = await walletService.getWallet(user.id);
    const bal = formatCurrency(wallet?.balance || 0);

    return CON(
      `🏦 SmartFinance\n` +
      `Hi ${user.firstName}! 💚\n` +
      `Bal: ${bal}\n` +
      `─────────────────\n` +
      `1. My Account\n` +
      `2. Send Money\n` +
      `3. Buy Airtime\n` +
      `4. Buy Data\n` +
      `5. Payments\n` +
      `6. Savings\n` +
      `7. Loans\n` +
      `8. Investments\n` +
      `9. More Services\n` +
      `0. Logout`
    );
  }

  async handleDashboard(session, input) {
    if (!session.state?.authenticated) {
      return this.mainMenu(session);
    }
    const user = await userService.findById(session.userId);
    if (!user) return this.mainMenu(session);

    switch (input) {
      case "1": return this.showAccount(session, user);
      case "2": return this.startSendMoney(session);
      case "3": return this.startAirtime(session);
      case "4": return this.startData(session);
      case "5": return this.showPayments(session);
      case "6": return this.showSavings(session);
      case "7": return this.showLoans(session);
      case "8": return this.showInvestments(session);
      case "9": return this.showMoreServices(session);
      case "0": return this.logout(session);
      default:  return this.showDashboard(session, user);
    }
  }

  async showMoreServices(session) {
    await sessionService.update(session.sessionId, { currentMenu: "DASHBOARD_MORE" });
    return CON(
      `📋 More Services\n` +
      `─────────────────\n` +
      `1. Transaction History\n` +
      `2. Notifications\n` +
      `3. Settings\n` +
      `4. Financial Services\n` +
      `0. Back`
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  MY ACCOUNT
  // ═══════════════════════════════════════════════════════════════════════════

  async showAccount(session, user) {
    await sessionService.update(session.sessionId, { currentMenu: "ACCOUNT" });
    return CON(
      `👤 My Account\n` +
      `─────────────────\n` +
      `1. Profile Info\n` +
      `2. Check Balance\n` +
      `3. Mini Statement\n` +
      `4. Security Settings\n` +
      `5. Withdraw Money\n` +
      `0. Back`
    );
  }

  async handleAccount(session, input) {
    const user = await userService.findById(session.userId);
    switch (input) {
      case "1": return this.showProfile(session, user);
      case "2": return this.showBalance(session, user);
      case "3": return this.showMiniStatement(session);
      case "4": return this.showSecuritySettings(session);
      case "5": return this.startWithdraw(session);
      case "0": return this.showDashboard(session, user);
      default:  return this.showAccount(session, user);
    }
  }

  async showProfile(session, user) {
    const wallet = await walletService.getWallet(user.id);
    return CON(
      `👤 Profile\n` +
      `─────────────────\n` +
      `Name: ${user.firstName} ${user.lastName || ""}\n` +
      `Phone: ${maskPhone(user.phoneNumber)}\n` +
      `Account: ${wallet?.accountNumber || "N/A"}\n` +
      `Status: ${user.status}\n` +
      `KYC: ${user.isKycVerified ? "✅ Verified" : "⏳ Pending"}\n` +
      `─────────────────\n` +
      `0. Back`
    );
  }

  async showBalance(session, user) {
    const wallet = await walletService.getWallet(user.id);
    const bal = formatCurrency(wallet?.balance || 0);
    const locked = formatCurrency(wallet?.lockedBalance || 0);
    return CON(
      `💰 Balance\n` +
      `─────────────────\n` +
      `Available: ${bal}\n` +
      `On Hold: ${locked}\n` +
      `Currency: ${wallet?.currency || "UGX"}\n` +
      `As of: ${formatDate(new Date())}\n` +
      `─────────────────\n` +
      `0. Back`
    );
  }

  async showMiniStatement(session) {
    const txns = await transactionService.getRecent(session.userId, 5);
    let lines = `📋 Last Transactions\n─────────────────\n`;
    if (!txns.length) {
      lines += "No transactions yet.\n";
    } else {
      txns.forEach((t, i) => {
        const sign = ["RECEIVE_MONEY", "LOAN_DISBURSEMENT", "INVESTMENT_RETURN"].includes(t.type) ? "+" : "-";
        lines += `${sign}${formatCurrency(t.amount)} ${t.type.replace("_", " ")}\n`;
      });
    }
    lines += "─────────────────\n0. Back";
    return CON(lines);
  }

  async showSecuritySettings(session) {
    await sessionService.update(session.sessionId, { currentMenu: "SETTINGS" });
    return CON(
      `🔒 Security Settings\n` +
      `─────────────────\n` +
      `1. Change PIN\n` +
      `2. Transaction Limits\n` +
      `3. View Login History\n` +
      `0. Back`
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  SEND MONEY
  // ═══════════════════════════════════════════════════════════════════════════

  async startSendMoney(session) {
    await sessionService.update(session.sessionId, { currentMenu: "SEND_PHONE" });
    return CON(
      `💸 Send Money\n` +
      `─────────────────\n` +
      `Enter recipient phone:\n` +
      `(e.g. 0701234567)`
    );
  }

  async handleSendPhone(session, input) {
    const phone = sessionService.normalizePhone(input);
    if (!validatePhone(phone)) {
      return CON(`❌ Invalid phone number.\nEnter recipient phone:\n(e.g. 0701234567)`);
    }
    if (phone === session.phoneNumber) {
      return CON(`❌ Cannot send money to yourself.\nEnter recipient phone:`);
    }

    const recipient = await userService.findByPhone(phone);
    await sessionService.setState(session.sessionId, {
      sendPhone: phone,
      recipientName: recipient ? `${recipient.firstName} ${recipient.lastName || ""}`.trim() : "SmartFinance User",
      currentMenu: "SEND_AMOUNT",
    });

    return CON(
      `💸 Send Money\n` +
      `─────────────────\n` +
      `To: ${recipient?.firstName || maskPhone(phone)}\n` +
      `Phone: ${maskPhone(phone)}\n` +
      `─────────────────\n` +
      `Enter amount (UGX):\n` +
      `Min: ${formatCurrency(500)}`
    );
  }

  async handleSendAmount(session, input) {
    const amount = parseFloat(input);
    const min = parseFloat(process.env.MIN_TRANSFER) || 500;
    const max = parseFloat(process.env.MAX_TRANSFER) || 5000000;

    if (!validateAmount(amount, min, max)) {
      return CON(`❌ Amount must be ${formatCurrency(min)}-${formatCurrency(max)}.\nEnter amount (UGX):`);
    }

    const wallet = await walletService.getWallet(session.userId);
    const fee = walletService.calculateFee(amount, "SEND");
    const total = amount + fee;

    if (parseFloat(wallet?.balance || 0) < total) {
      return END(`❌ Insufficient balance.\nBalance: ${formatCurrency(wallet?.balance)}\nRequired: ${formatCurrency(total)}`);
    }

    await sessionService.setState(session.sessionId, {
      sendAmount: amount,
      sendFee: fee,
      currentMenu: "SEND_CONFIRM",
    });

    return CON(
      `💸 Confirm Transfer\n` +
      `─────────────────\n` +
      `To: ${session.state.recipientName}\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `Fee: ${formatCurrency(fee)}\n` +
      `Total: ${formatCurrency(total)}\n` +
      `─────────────────\n` +
      `1. Confirm\n` +
      `2. Change Amount\n` +
      `0. Cancel`
    );
  }

  async handleSendConfirm(session, input) {
    if (input === "0") return this.showDashboard(session);
    if (input === "2") {
      await sessionService.setState(session.sessionId, { currentMenu: "SEND_AMOUNT" });
      return CON(`💸 Enter new amount (UGX):`);
    }
    if (input !== "1") return CON(`1. Confirm\n2. Change Amount\n0. Cancel`);

    await sessionService.setState(session.sessionId, { currentMenu: "SEND_PIN" });
    return CON(`🔐 Enter your PIN to confirm:`);
  }

  async handleSendPin(session, input) {
    if (!/^\d{4}$/.test(input)) {
      return CON(`❌ Invalid PIN.\nEnter your 4-digit PIN:`);
    }

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const user = await userService.findById(session.userId);
      const attemptsLeft = await userService.recordFailedPin(session.userId);
      return attemptsLeft <= 0
        ? END(`🔒 Too many wrong PINs.\nAccount locked 30 min.`)
        : CON(`❌ Wrong PIN. ${attemptsLeft} left.\nEnter your PIN:`);
    }

    const { sendPhone, sendAmount, sendFee, recipientName } = session.state;

    try {
      const result = await walletService.sendMoney({
        senderId: session.userId,
        recipientPhone: sendPhone,
        amount: sendAmount,
        fee: sendFee,
      });

      await sessionService.end(session.sessionId);
      notificationService.sendTransactionSMS(session.phoneNumber, {
        type: "SENT", amount: sendAmount, recipient: recipientName, ref: result.reference
      }).catch(() => {});

      return END(
        `✅ Money Sent!\n` +
        `─────────────────\n` +
        `To: ${recipientName}\n` +
        `Amount: ${formatCurrency(sendAmount)}\n` +
        `Fee: ${formatCurrency(sendFee)}\n` +
        `Ref: ${result.reference}\n` +
        `─────────────────\n` +
        `New Balance: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      logger.error("Send money error:", error);
      return END(`❌ Transfer failed.\n${error.message}\nPlease try again.`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  WITHDRAW MONEY
  // ═══════════════════════════════════════════════════════════════════════════

  async startWithdraw(session) {
    await sessionService.update(session.sessionId, { currentMenu: "WITHDRAW_AMOUNT" });
    return CON(
      `🏧 Withdraw Money\n` +
      `─────────────────\n` +
      `Enter amount (UGX):\n` +
      `Min: ${formatCurrency(1000)}`
    );
  }

  async handleWithdrawAmount(session, input) {
    const amount = parseFloat(input);
    const min = parseFloat(process.env.MIN_WITHDRAWAL) || 1000;
    const max = parseFloat(process.env.MAX_WITHDRAWAL) || 2000000;

    if (!validateAmount(amount, min, max)) {
      return CON(`❌ Amount must be ${formatCurrency(min)}-${formatCurrency(max)}.\nEnter amount:`);
    }

    const wallet = await walletService.getWallet(session.userId);
    const fee = walletService.calculateFee(amount, "WITHDRAW");
    const total = amount + fee;

    if (parseFloat(wallet?.balance || 0) < total) {
      return END(`❌ Insufficient balance.\nAvailable: ${formatCurrency(wallet?.balance)}`);
    }

    await sessionService.setState(session.sessionId, {
      withdrawAmount: amount,
      withdrawFee: fee,
      currentMenu: "WITHDRAW_AGENT",
    });

    return CON(
      `🏧 Withdraw\n` +
      `─────────────────\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `Fee: ${formatCurrency(fee)}\n` +
      `─────────────────\n` +
      `Enter Agent Code:`
    );
  }

  async handleWithdrawAgent(session, input) {
    const agentCode = input.trim().toUpperCase();
    if (!agentCode || agentCode.length < 4) {
      return CON(`❌ Invalid agent code.\nEnter Agent Code:`);
    }

    await sessionService.setState(session.sessionId, {
      agentCode,
      currentMenu: "WITHDRAW_PIN",
    });

    const { withdrawAmount, withdrawFee } = session.state;
    return CON(
      `🏧 Confirm Withdrawal\n` +
      `─────────────────\n` +
      `Amount: ${formatCurrency(withdrawAmount)}\n` +
      `Fee: ${formatCurrency(withdrawFee)}\n` +
      `Agent: ${agentCode}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleWithdrawPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { withdrawAmount, withdrawFee, agentCode } = session.state;
    try {
      const result = await walletService.withdraw({ userId: session.userId, amount: withdrawAmount, fee: withdrawFee, agentCode });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Withdrawal Initiated!\n` +
        `─────────────────\n` +
        `Amount: ${formatCurrency(withdrawAmount)}\n` +
        `Agent: ${agentCode}\n` +
        `Ref: ${result.reference}\n` +
        `─────────────────\n` +
        `Show agent this ref.\nNew Bal: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      return END(`❌ Withdrawal failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  BUY AIRTIME
  // ═══════════════════════════════════════════════════════════════════════════

  async startAirtime(session) {
    await sessionService.update(session.sessionId, { currentMenu: "AIRTIME_PHONE" });
    return CON(
      `📱 Buy Airtime\n` +
      `─────────────────\n` +
      `1. For My Number\n` +
      `2. For Another Number\n` +
      `0. Back`
    );
  }

  async handleAirtimePhone(session, input) {
    let phone = session.phoneNumber;
    if (input === "2") {
      await sessionService.setState(session.sessionId, { airtimeForOther: true, currentMenu: "AIRTIME_OTHER_PHONE" });
      return CON(`📱 Enter phone number:`);
    }
    if (input === "0") return this.showDashboard(session);
    if (input !== "1") return this.startAirtime(session);

    await sessionService.setState(session.sessionId, { airtimePhone: phone, currentMenu: "AIRTIME_AMOUNT" });
    return CON(
      `📱 Buy Airtime\n` +
      `─────────────────\n` +
      `For: ${maskPhone(phone)}\n\n` +
      `Enter amount:\n` +
      `500, 1000, 2000, 5000\n` +
      `Or enter custom amount:`
    );
  }

  async handleAirtimeAmount(session, input) {
    const amount = parseFloat(input);
    const min = parseFloat(process.env.MIN_AIRTIME) || 500;
    const max = parseFloat(process.env.MAX_AIRTIME) || 500000;

    if (!validateAmount(amount, min, max)) {
      return CON(`❌ Amount must be ${formatCurrency(min)}-${formatCurrency(max)}.\nEnter amount:`);
    }

    const wallet = await walletService.getWallet(session.userId);
    if (parseFloat(wallet?.balance || 0) < amount) {
      return END(`❌ Insufficient balance.\nAvailable: ${formatCurrency(wallet?.balance)}`);
    }

    await sessionService.setState(session.sessionId, { airtimeAmount: amount, currentMenu: "AIRTIME_PIN" });
    return CON(
      `📱 Confirm Airtime\n` +
      `─────────────────\n` +
      `Phone: ${maskPhone(session.state.airtimePhone || session.phoneNumber)}\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleAirtimePin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { airtimePhone, airtimeAmount } = session.state;
    const phone = airtimePhone || session.phoneNumber;

    try {
      const result = await airtimeService.buyAirtime({ userId: session.userId, phone, amount: airtimeAmount });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Airtime Purchased!\n` +
        `─────────────────\n` +
        `Phone: ${maskPhone(phone)}\n` +
        `Amount: ${formatCurrency(airtimeAmount)}\n` +
        `Ref: ${result.reference}\n` +
        `New Bal: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      return END(`❌ Airtime purchase failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  BUY DATA BUNDLES
  // ═══════════════════════════════════════════════════════════════════════════

  async startData(session) {
    await sessionService.update(session.sessionId, { currentMenu: "DATA_PHONE" });
    return CON(
      `📶 Buy Data Bundle\n` +
      `─────────────────\n` +
      `1. For My Number\n` +
      `2. For Another Number\n` +
      `0. Back`
    );
  }

  async handleDataPhone(session, input) {
    if (input === "0") return this.showDashboard(session);
    const phone = input === "2" ? null : session.phoneNumber;
    await sessionService.setState(session.sessionId, {
      dataPhone: phone || session.phoneNumber,
      currentMenu: "DATA_BUNDLES"
    });

    const bundles = await airtimeService.getDataBundles();
    let menu = `📶 Data Bundles\n─────────────────\n`;
    bundles.slice(0, 8).forEach((b, i) => {
      menu += `${i + 1}. ${b.data} - ${formatCurrency(b.price)} (${b.validity}d)\n`;
    });
    menu += `0. Back`;
    return CON(menu);
  }

  async handleDataBundles(session, input) {
    if (input === "0") return this.showDashboard(session);
    const bundles = await airtimeService.getDataBundles();
    const idx = parseInt(input) - 1;

    if (idx < 0 || idx >= bundles.length) {
      return CON(`❌ Invalid selection.\n0. Back`);
    }

    const bundle = bundles[idx];
    await sessionService.setState(session.sessionId, { selectedBundle: bundle, currentMenu: "DATA_PIN" });
    return CON(
      `📶 Confirm Data\n` +
      `─────────────────\n` +
      `Phone: ${maskPhone(session.state.dataPhone)}\n` +
      `Bundle: ${bundle.data}\n` +
      `Validity: ${bundle.validity} days\n` +
      `Cost: ${formatCurrency(bundle.price)}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleDataPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { dataPhone, selectedBundle } = session.state;
    try {
      const result = await airtimeService.buyData({ userId: session.userId, phone: dataPhone, bundle: selectedBundle });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Data Purchased!\n` +
        `─────────────────\n` +
        `Phone: ${maskPhone(dataPhone)}\n` +
        `Bundle: ${selectedBundle.data}\n` +
        `Validity: ${selectedBundle.validity} days\n` +
        `Ref: ${result.reference}\n` +
        `New Bal: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      return END(`❌ Data purchase failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PAYMENTS
  // ═══════════════════════════════════════════════════════════════════════════

  async showPayments(session) {
    await sessionService.update(session.sessionId, { currentMenu: "PAYMENTS" });
    return CON(
      `💳 Payments\n` +
      `─────────────────\n` +
      `1. Pay Bills\n` +
      `2. Merchant Payment\n` +
      `3. School Fees\n` +
      `4. Utilities\n` +
      `0. Back`
    );
  }

  async handlePayments(session, input) {
    switch (input) {
      case "1": return this.startBillPayment(session, "BILL");
      case "2": return this.startMerchantPayment(session);
      case "3": return this.startBillPayment(session, "SCHOOL");
      case "4": return this.startBillPayment(session, "UTILITY");
      case "0": return this.showDashboard(session);
      default:  return this.showPayments(session);
    }
  }

  async startBillPayment(session, category) {
    const billers = await paymentService.getBillers(category);
    let menu = `💳 Pay ${category === "BILL" ? "Bills" : category === "SCHOOL" ? "School Fees" : "Utilities"}\n─────────────────\n`;
    billers.slice(0, 8).forEach((b, i) => { menu += `${i + 1}. ${b.name}\n`; });
    menu += `0. Back`;

    await sessionService.setState(session.sessionId, { billCategory: category, billers, currentMenu: "PAY_BILL_CODE" });
    return CON(menu);
  }

  async handleBillCode(session, input) {
    if (input === "0") return this.showPayments(session);
    const { billers } = session.state;
    const idx = parseInt(input) - 1;
    if (idx < 0 || !billers || idx >= billers.length) return CON(`❌ Invalid selection.\n0. Back`);

    const biller = billers[idx];
    await sessionService.setState(session.sessionId, { selectedBiller: biller, currentMenu: "PAY_BILL_ACCT" });
    return CON(`💳 ${biller.name}\n─────────────────\nEnter account/reference number:`);
  }

  async handleBillAccount(session, input) {
    const acct = input.trim();
    if (!acct || acct.length < 3) return CON(`❌ Invalid account.\nEnter account number:`);

    await sessionService.setState(session.sessionId, { billAccount: acct, currentMenu: "PAY_BILL_AMOUNT" });
    return CON(`💳 ${session.state.selectedBiller?.name}\n─────────────────\nAccount: ${acct}\nEnter amount (UGX):`);
  }

  async handleBillAmount(session, input) {
    const amount = parseFloat(input);
    if (!validateAmount(amount, 1000, 50000000)) {
      return CON(`❌ Invalid amount.\nEnter amount (UGX):`);
    }

    const wallet = await walletService.getWallet(session.userId);
    if (parseFloat(wallet?.balance || 0) < amount) {
      return END(`❌ Insufficient balance.\nAvailable: ${formatCurrency(wallet?.balance)}`);
    }

    await sessionService.setState(session.sessionId, { billAmount: amount, currentMenu: "PAY_BILL_PIN" });
    return CON(
      `💳 Confirm Payment\n` +
      `─────────────────\n` +
      `Biller: ${session.state.selectedBiller?.name}\n` +
      `Account: ${session.state.billAccount}\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleBillPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { selectedBiller, billAccount, billAmount } = session.state;
    try {
      const result = await paymentService.payBill({
        userId: session.userId,
        billerCode: selectedBiller.code,
        billerName: selectedBiller.name,
        accountRef: billAccount,
        amount: billAmount,
      });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Payment Successful!\n` +
        `─────────────────\n` +
        `Biller: ${selectedBiller.name}\n` +
        `Amount: ${formatCurrency(billAmount)}\n` +
        `Ref: ${result.reference}\n` +
        `New Bal: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      return END(`❌ Payment failed.\n${error.message}`);
    }
  }

  async startMerchantPayment(session) {
    await sessionService.update(session.sessionId, { currentMenu: "MERCHANT_CODE" });
    return CON(`🏪 Merchant Payment\n─────────────────\nEnter Merchant Code:`);
  }

  async handleMerchantCode(session, input) {
    const merchant = await paymentService.getMerchant(input.toUpperCase());
    if (!merchant) return CON(`❌ Merchant not found.\nEnter Merchant Code:\n0. Back`);

    await sessionService.setState(session.sessionId, { merchant, currentMenu: "MERCHANT_AMOUNT" });
    return CON(`🏪 ${merchant.name}\n─────────────────\nCategory: ${merchant.category}\nEnter amount (UGX):`);
  }

  async handleMerchantAmount(session, input) {
    const amount = parseFloat(input);
    if (!validateAmount(amount, 500, 50000000)) return CON(`❌ Invalid amount.\nEnter amount:`);

    const wallet = await walletService.getWallet(session.userId);
    const fee = walletService.calculateFee(amount, "MERCHANT");
    if (parseFloat(wallet?.balance || 0) < amount + fee) {
      return END(`❌ Insufficient balance.`);
    }

    await sessionService.setState(session.sessionId, { merchantAmount: amount, merchantFee: fee, currentMenu: "MERCHANT_PIN" });
    return CON(
      `🏪 Confirm Payment\n` +
      `─────────────────\n` +
      `Merchant: ${session.state.merchant?.name}\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `Fee: ${formatCurrency(fee)}\n` +
      `─────────────────\n` +
      `Enter PIN:`
    );
  }

  async handleMerchantPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { merchant, merchantAmount, merchantFee } = session.state;
    try {
      const result = await paymentService.payMerchant({
        senderId: session.userId,
        merchantCode: merchant.code,
        merchantName: merchant.name,
        amount: merchantAmount,
        fee: merchantFee,
      });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Payment Successful!\n` +
        `─────────────────\n` +
        `Merchant: ${merchant.name}\n` +
        `Amount: ${formatCurrency(merchantAmount)}\n` +
        `Ref: ${result.reference}\n` +
        `New Bal: ${formatCurrency(result.newBalance)}`
      );
    } catch (error) {
      return END(`❌ Payment failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  SAVINGS
  // ═══════════════════════════════════════════════════════════════════════════

  async showSavings(session) {
    const savings = await savingsService.getUserSavings(session.userId);
    const totalBal = savings.reduce((s, a) => s + parseFloat(a.balance), 0);

    await sessionService.update(session.sessionId, { currentMenu: "SAVINGS" });
    return CON(
      `🏦 Savings\n` +
      `─────────────────\n` +
      `Total Saved: ${formatCurrency(totalBal)}\n` +
      `─────────────────\n` +
      `1. Save Money\n` +
      `2. View Savings\n` +
      `3. Withdraw Savings\n` +
      `4. Savings Goals\n` +
      `0. Back`
    );
  }

  async handleSavings(session, input) {
    switch (input) {
      case "1":
        await sessionService.setState(session.sessionId, { currentMenu: "SAVE_AMOUNT" });
        return CON(`🏦 Save Money\n─────────────────\nEnter amount to save (UGX):\nMin: ${formatCurrency(1000)}`);
      case "2": return this.showSavingsDetails(session);
      case "3":
        await sessionService.setState(session.sessionId, { currentMenu: "SAVINGS_WITHDRAW_AMOUNT" });
        return CON(`🏦 Withdraw Savings\n─────────────────\nEnter amount to withdraw:`);
      case "4": return this.showSavingsGoals(session);
      case "0": return this.showDashboard(session);
      default:  return this.showSavings(session);
    }
  }

  async handleSaveAmount(session, input) {
    const amount = parseFloat(input);
    if (!validateAmount(amount, 1000, 50000000)) return CON(`❌ Invalid amount.\nEnter amount:`);

    const wallet = await walletService.getWallet(session.userId);
    if (parseFloat(wallet?.balance || 0) < amount) return END(`❌ Insufficient balance.`);

    await sessionService.setState(session.sessionId, { saveAmount: amount, currentMenu: "SAVE_PIN" });
    return CON(
      `🏦 Confirm Savings\n` +
      `─────────────────\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `Interest: ${process.env.SAVINGS_INTEREST_RATE || 5}% p.a.\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleSavePin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { saveAmount } = session.state;
    try {
      const result = await savingsService.deposit({ userId: session.userId, amount: saveAmount });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Savings Deposited!\n` +
        `─────────────────\n` +
        `Amount: ${formatCurrency(saveAmount)}\n` +
        `Savings Bal: ${formatCurrency(result.savingsBalance)}\n` +
        `Wallet Bal: ${formatCurrency(result.walletBalance)}\n` +
        `Interest: ${process.env.SAVINGS_INTEREST_RATE || 5}% p.a.`
      );
    } catch (error) {
      return END(`❌ Savings failed.\n${error.message}`);
    }
  }

  async showSavingsDetails(session) {
    const savings = await savingsService.getUserSavings(session.userId);
    if (!savings.length) {
      return CON(`🏦 No savings yet.\n─────────────────\n1. Start Saving\n0. Back`);
    }
    let menu = `🏦 My Savings\n─────────────────\n`;
    savings.forEach((s, i) => {
      menu += `${i + 1}. ${s.name}: ${formatCurrency(s.balance)}\n`;
    });
    menu += `0. Back`;
    return CON(menu);
  }

  async showSavingsGoals(session) {
    return CON(
      `🎯 Savings Goals\n` +
      `─────────────────\n` +
      `Set targets for:\n` +
      `1. Education\n` +
      `2. Housing\n` +
      `3. Business\n` +
      `4. Emergency Fund\n` +
      `0. Back`
    );
  }

  async handleSavingsWithdrawAmount(session, input) {
    const amount = parseFloat(input);
    const savings = await savingsService.getUserSavings(session.userId);
    const totalSaved = savings.reduce((s, a) => s + parseFloat(a.balance), 0);

    if (!validateAmount(amount, 500, totalSaved)) {
      return CON(`❌ Amount must be 500-${formatCurrency(totalSaved)}.\nEnter amount:`);
    }

    await sessionService.setState(session.sessionId, { savingsWithdrawAmount: amount, currentMenu: "SAVINGS_WITHDRAW_PIN" });
    return CON(`🏦 Confirm Withdrawal\n─────────────────\nAmount: ${formatCurrency(amount)}\n─────────────────\nEnter PIN:`);
  }

  async handleSavingsWithdrawPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { savingsWithdrawAmount } = session.state;
    try {
      const result = await savingsService.withdraw({ userId: session.userId, amount: savingsWithdrawAmount });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Savings Withdrawn!\n` +
        `─────────────────\n` +
        `Amount: ${formatCurrency(savingsWithdrawAmount)}\n` +
        `Wallet Bal: ${formatCurrency(result.walletBalance)}`
      );
    } catch (error) {
      return END(`❌ Withdrawal failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LOANS
  // ═══════════════════════════════════════════════════════════════════════════

  async showLoans(session) {
    await sessionService.update(session.sessionId, { currentMenu: "LOANS" });
    const activeLoan = await loanService.getActiveLoan(session.userId);
    return CON(
      `💰 Loans\n` +
      `─────────────────\n` +
      (activeLoan ? `Active Loan: ${formatCurrency(activeLoan.amountDue - activeLoan.amountPaid)}\n` : "") +
      `─────────────────\n` +
      `1. Request Loan\n` +
      `2. Check Loan Status\n` +
      `3. Repay Loan\n` +
      `4. Loan History\n` +
      `0. Back`
    );
  }

  async handleLoans(session, input) {
    switch (input) {
      case "1": return this.startLoanRequest(session);
      case "2": return this.showLoanStatus(session);
      case "3": return this.startLoanRepayment(session);
      case "4": return this.showLoanHistory(session);
      case "0": return this.showDashboard(session);
      default:  return this.showLoans(session);
    }
  }

  async startLoanRequest(session) {
    const activeLoan = await loanService.getActiveLoan(session.userId);
    if (activeLoan) {
      return CON(`⚠️ You have an active loan.\nRepay first before applying.\n0. Back`);
    }

    const score = await loanService.getCreditScore(session.userId);
    const maxLoan = loanService.getMaxLoanAmount(score);

    await sessionService.setState(session.sessionId, { creditScore: score, maxLoan, currentMenu: "LOAN_AMOUNT" });
    return CON(
      `💰 Request Loan\n` +
      `─────────────────\n` +
      `Credit Score: ${score}\n` +
      `Max Loan: ${formatCurrency(maxLoan)}\n` +
      `Interest: ${process.env.LOAN_INTEREST_RATE || 18}% p.a.\n` +
      `─────────────────\n` +
      `Enter loan amount:`
    );
  }

  async handleLoanAmount(session, input) {
    const amount = parseFloat(input);
    const min = parseFloat(process.env.MIN_LOAN_AMOUNT) || 10000;
    const max = session.state.maxLoan || 1000000;

    if (!validateAmount(amount, min, max)) {
      return CON(`❌ Amount must be ${formatCurrency(min)}-${formatCurrency(max)}.\nEnter loan amount:`);
    }

    await sessionService.setState(session.sessionId, { loanAmount: amount, currentMenu: "LOAN_TENOR" });
    return CON(
      `💰 Loan Period\n` +
      `─────────────────\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `─────────────────\n` +
      `Select period:\n` +
      `1. 1 Month\n` +
      `2. 3 Months\n` +
      `3. 6 Months\n` +
      `4. 12 Months`
    );
  }

  async handleLoanTenor(session, input) {
    const tenorMap = { "1": 1, "2": 3, "3": 6, "4": 12 };
    const tenor = tenorMap[input];
    if (!tenor) return CON(`❌ Invalid selection.\n1. 1 Month\n2. 3 Months\n3. 6 Months\n4. 12 Months`);

    const { loanAmount } = session.state;
    const rate = parseFloat(process.env.LOAN_INTEREST_RATE) || 18;
    const interest = (loanAmount * rate * tenor) / (100 * 12);
    const totalDue = loanAmount + interest;

    await sessionService.setState(session.sessionId, { loanTenor: tenor, loanInterest: interest, loanTotalDue: totalDue, currentMenu: "LOAN_PIN" });
    return CON(
      `💰 Confirm Loan\n` +
      `─────────────────\n` +
      `Amount: ${formatCurrency(loanAmount)}\n` +
      `Period: ${tenor} month(s)\n` +
      `Interest: ${formatCurrency(interest)}\n` +
      `Total Due: ${formatCurrency(totalDue)}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleLoanPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { loanAmount, loanTenor, loanTotalDue } = session.state;
    try {
      const loan = await loanService.requestLoan({ userId: session.userId, amount: loanAmount, tenor: loanTenor, amountDue: loanTotalDue });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Loan Approved!\n` +
        `─────────────────\n` +
        `Amount: ${formatCurrency(loanAmount)}\n` +
        `Due: ${formatCurrency(loanTotalDue)}\n` +
        `Due Date: ${formatDate(loan.dueDate)}\n` +
        `Ref: ${loan.reference}\n` +
        `Money sent to wallet!`
      );
    } catch (error) {
      return END(`❌ Loan application failed.\n${error.message}`);
    }
  }

  async showLoanStatus(session) {
    const loan = await loanService.getActiveLoan(session.userId);
    if (!loan) return CON(`💰 No active loans.\n1. Request Loan\n0. Back`);

    const remaining = parseFloat(loan.amountDue) - parseFloat(loan.amountPaid);
    return CON(
      `💰 Loan Status\n` +
      `─────────────────\n` +
      `Ref: ${loan.reference}\n` +
      `Amount: ${formatCurrency(loan.amount)}\n` +
      `Total Due: ${formatCurrency(loan.amountDue)}\n` +
      `Paid: ${formatCurrency(loan.amountPaid)}\n` +
      `Remaining: ${formatCurrency(remaining)}\n` +
      `Due: ${formatDate(loan.dueDate)}\n` +
      `Status: ${loan.status}\n` +
      `─────────────────\n` +
      `0. Back`
    );
  }

  async startLoanRepayment(session) {
    const loan = await loanService.getActiveLoan(session.userId);
    if (!loan) return CON(`💰 No active loans.\n0. Back`);

    const remaining = parseFloat(loan.amountDue) - parseFloat(loan.amountPaid);
    await sessionService.setState(session.sessionId, { repayLoan: loan, currentMenu: "LOAN_REPAY_AMOUNT" });
    return CON(
      `💰 Repay Loan\n` +
      `─────────────────\n` +
      `Remaining: ${formatCurrency(remaining)}\n` +
      `─────────────────\n` +
      `Enter repayment amount:`
    );
  }

  async handleLoanRepayAmount(session, input) {
    const amount = parseFloat(input);
    const loan = session.state.repayLoan;
    const remaining = parseFloat(loan.amountDue) - parseFloat(loan.amountPaid);

    if (!validateAmount(amount, 1000, remaining)) {
      return CON(`❌ Amount must be 1000-${formatCurrency(remaining)}.\nEnter amount:`);
    }

    const wallet = await walletService.getWallet(session.userId);
    if (parseFloat(wallet?.balance || 0) < amount) return END(`❌ Insufficient balance.`);

    await sessionService.setState(session.sessionId, { repayAmount: amount, currentMenu: "LOAN_REPAY_PIN" });
    return CON(`💰 Repay ${formatCurrency(amount)}?\n─────────────────\nEnter PIN to confirm:`);
  }

  async handleLoanRepayPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { repayLoan, repayAmount } = session.state;
    try {
      const result = await loanService.repayLoan({ userId: session.userId, loanId: repayLoan.id, amount: repayAmount });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Loan Repayment Done!\n` +
        `─────────────────\n` +
        `Paid: ${formatCurrency(repayAmount)}\n` +
        `Remaining: ${formatCurrency(result.remaining)}\n` +
        `Status: ${result.status}\n` +
        `Ref: ${result.reference}`
      );
    } catch (error) {
      return END(`❌ Repayment failed.\n${error.message}`);
    }
  }

  async showLoanHistory(session) {
    const loans = await loanService.getLoanHistory(session.userId);
    if (!loans.length) return CON(`💰 No loan history.\n0. Back`);

    let menu = `💰 Loan History\n─────────────────\n`;
    loans.slice(0, 5).forEach((l) => {
      menu += `${formatCurrency(l.amount)} - ${l.status}\n${formatDate(l.createdAt)}\n`;
    });
    menu += `0. Back`;
    return CON(menu);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  INVESTMENTS
  // ═══════════════════════════════════════════════════════════════════════════

  async showInvestments(session) {
    await sessionService.update(session.sessionId, { currentMenu: "INVESTMENTS" });
    return CON(
      `📈 Investments\n` +
      `─────────────────\n` +
      `1. Fixed Savings\n` +
      `2. Investment Plans\n` +
      `3. Investment Returns\n` +
      `4. Withdraw Investment\n` +
      `0. Back`
    );
  }

  async handleInvestments(session, input) {
    switch (input) {
      case "1": return this.showInvestmentPlans(session, "FIXED");
      case "2": return this.showInvestmentPlans(session, "GROWTH");
      case "3": return this.showInvestmentReturns(session);
      case "4": return this.startInvestmentWithdraw(session);
      case "0": return this.showDashboard(session);
      default:  return this.showInvestments(session);
    }
  }

  async showInvestmentPlans(session, type) {
    const plans = investmentService.getPlans(type);
    let menu = `📈 ${type === "FIXED" ? "Fixed Savings" : "Investment Plans"}\n─────────────────\n`;
    plans.forEach((p, i) => {
      menu += `${i + 1}. ${p.name}\n   ${p.rate}% for ${p.days} days\n`;
    });
    menu += `0. Back`;

    await sessionService.setState(session.sessionId, { investPlans: plans, currentMenu: "INVEST_PLAN" });
    return CON(menu);
  }

  async handleInvestPlan(session, input) {
    if (input === "0") return this.showInvestments(session);
    const { investPlans } = session.state;
    const idx = parseInt(input) - 1;
    if (idx < 0 || !investPlans || idx >= investPlans.length) return CON(`❌ Invalid selection.\n0. Back`);

    const plan = investPlans[idx];
    await sessionService.setState(session.sessionId, { selectedPlan: plan, currentMenu: "INVEST_AMOUNT" });
    return CON(
      `📈 ${plan.name}\n` +
      `─────────────────\n` +
      `Rate: ${plan.rate}% p.a.\n` +
      `Duration: ${plan.days} days\n` +
      `Min: ${formatCurrency(plan.min)}\n` +
      `─────────────────\n` +
      `Enter amount to invest:`
    );
  }

  async handleInvestAmount(session, input) {
    const amount = parseFloat(input);
    const plan = session.state.selectedPlan;
    if (!plan || !validateAmount(amount, plan.min, 500000000)) {
      return CON(`❌ Invalid amount.\nEnter amount:`);
    }

    const wallet = await walletService.getWallet(session.userId);
    if (parseFloat(wallet?.balance || 0) < amount) return END(`❌ Insufficient balance.`);

    const returns = (amount * plan.rate * plan.days) / (100 * 365);
    const totalReturn = amount + returns;

    await sessionService.setState(session.sessionId, {
      investAmount: amount,
      investReturns: returns,
      investTotal: totalReturn,
      currentMenu: "INVEST_PIN"
    });

    return CON(
      `📈 Confirm Investment\n` +
      `─────────────────\n` +
      `Plan: ${plan.name}\n` +
      `Amount: ${formatCurrency(amount)}\n` +
      `Duration: ${plan.days} days\n` +
      `Returns: ${formatCurrency(returns)}\n` +
      `Total Return: ${formatCurrency(totalReturn)}\n` +
      `─────────────────\n` +
      `Enter PIN to confirm:`
    );
  }

  async handleInvestPin(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter PIN:`);
    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const { selectedPlan, investAmount, investReturns, investTotal } = session.state;
    try {
      const result = await investmentService.invest({
        userId: session.userId,
        planName: selectedPlan.name,
        principal: investAmount,
        interestRate: selectedPlan.rate,
        tenor: selectedPlan.days,
        returns: investReturns,
        totalReturn: investTotal,
      });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Investment Placed!\n` +
        `─────────────────\n` +
        `Plan: ${selectedPlan.name}\n` +
        `Amount: ${formatCurrency(investAmount)}\n` +
        `Matures: ${formatDate(result.maturityDate)}\n` +
        `Expected: ${formatCurrency(investTotal)}\n` +
        `Ref: ${result.reference}`
      );
    } catch (error) {
      return END(`❌ Investment failed.\n${error.message}`);
    }
  }

  async showInvestmentReturns(session) {
    const investments = await investmentService.getUserInvestments(session.userId);
    if (!investments.length) return CON(`📈 No investments yet.\n0. Back`);

    let menu = `📈 My Investments\n─────────────────\n`;
    investments.slice(0, 5).forEach((inv, i) => {
      menu += `${i + 1}. ${inv.planName}\n   ${formatCurrency(inv.principal)} → ${inv.status}\n`;
    });
    menu += `0. Back`;
    return CON(menu);
  }

  async startInvestmentWithdraw(session) {
    const investments = await investmentService.getMaturedInvestments(session.userId);
    if (!investments.length) return CON(`📈 No matured investments to withdraw.\n0. Back`);

    let menu = `📈 Withdraw Investment\n─────────────────\n`;
    investments.forEach((inv, i) => {
      menu += `${i + 1}. ${inv.planName}: ${formatCurrency(inv.totalReturn)}\n`;
    });
    menu += `0. Back`;

    await sessionService.setState(session.sessionId, { maturedInvestments: investments, currentMenu: "INVEST_WITHDRAW_PIN" });
    return CON(menu);
  }

  async handleInvestWithdrawPin(session, input) {
    if (input === "0") return this.showInvestments(session);
    const { maturedInvestments } = session.state;
    if (!/^\d{4}$/.test(input)) {
      const idx = parseInt(input) - 1;
      if (idx >= 0 && maturedInvestments && idx < maturedInvestments.length) {
        await sessionService.setState(session.sessionId, { withdrawInvestment: maturedInvestments[idx] });
        return CON(`📈 Enter PIN to withdraw ${formatCurrency(maturedInvestments[idx].totalReturn)}:`);
      }
      return CON(`❌ Invalid.\nEnter PIN:`);
    }

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter PIN:`);
    }

    const inv = session.state.withdrawInvestment || maturedInvestments?.[0];
    if (!inv) return END(`❌ No investment selected.`);

    try {
      const result = await investmentService.withdraw({ userId: session.userId, investmentId: inv.id });
      await sessionService.end(session.sessionId);
      return END(
        `✅ Investment Withdrawn!\n` +
        `─────────────────\n` +
        `Plan: ${inv.planName}\n` +
        `Amount: ${formatCurrency(result.amount)}\n` +
        `New Bal: ${formatCurrency(result.walletBalance)}`
      );
    } catch (error) {
      return END(`❌ Withdrawal failed.\n${error.message}`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  TRANSACTION HISTORY
  // ═══════════════════════════════════════════════════════════════════════════

  async handleHistory(session, input) {
    const page = parseInt(session.state.historyPage || "0");
    const txns = await transactionService.getHistory(session.userId, { page, limit: 5 });

    if (!txns.length) return CON(`📋 No transactions.\n0. Back`);

    let menu = `📋 Transactions (p.${page + 1})\n─────────────────\n`;
    txns.forEach((t) => {
      const sign = ["RECEIVE_MONEY", "LOAN_DISBURSEMENT"].includes(t.type) ? "+" : "-";
      menu += `${sign}${formatCurrency(t.amount)}\n${t.type.replace(/_/g, " ")}\n${formatDate(t.createdAt)}\n─\n`;
    });
    menu += `1. Next Page\n0. Back`;

    if (input === "1") {
      await sessionService.setState(session.sessionId, { historyPage: page + 1, currentMenu: "HISTORY" });
      return this.handleHistory({ ...session, state: { historyPage: page + 1 } }, "");
    }

    await sessionService.setState(session.sessionId, { currentMenu: "HISTORY" });
    return CON(menu);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  SETTINGS
  // ═══════════════════════════════════════════════════════════════════════════

  async handleSettings(session, input) {
    switch (input) {
      case "1": return this.startChangePIN(session);
      case "2": return this.showTransactionLimits(session);
      case "3": return this.showLoginHistory(session);
      case "0": return this.showDashboard(session);
      default:
        return CON(
          `⚙️ Settings\n` +
          `─────────────────\n` +
          `1. Change PIN\n` +
          `2. Transaction Limits\n` +
          `3. Login History\n` +
          `0. Back`
        );
    }
  }

  async startChangePIN(session) {
    await sessionService.setState(session.sessionId, { currentMenu: "CHANGE_PIN_OLD" });
    return CON(`🔐 Change PIN\n─────────────────\nEnter current PIN:`);
  }

  async handleChangePinOld(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ Invalid PIN.\nEnter current PIN:`);

    const isValid = await userService.verifyPin(session.userId, input);
    if (!isValid) {
      const left = await userService.recordFailedPin(session.userId);
      return left <= 0 ? END(`🔒 Account locked.`) : CON(`❌ Wrong PIN. ${left} left.\nEnter current PIN:`);
    }

    await sessionService.setState(session.sessionId, { currentMenu: "CHANGE_PIN_NEW" });
    return CON(`🔐 Enter new 4-digit PIN:`);
  }

  async handleChangePinNew(session, input) {
    if (!/^\d{4}$/.test(input)) return CON(`❌ PIN must be 4 digits.\nEnter new PIN:`);
    const weakPins = ["1234", "0000", "1111", "2222", "9999"];
    if (weakPins.includes(input)) return CON(`❌ PIN too simple.\nEnter new PIN:`);

    await sessionService.setState(session.sessionId, { newPin: input, currentMenu: "CHANGE_PIN_CONFIRM" });
    return CON(`🔐 Confirm new PIN:`);
  }

  async handleChangePinConfirm(session, input) {
    if (input !== session.state.newPin) {
      return CON(`❌ PINs don't match.\nEnter new PIN:`);
    }

    try {
      await userService.changePin(session.userId, session.state.newPin);
      await sessionService.end(session.sessionId);
      return END(`✅ PIN Changed!\nYour PIN has been updated successfully.\nKeep it secret!`);
    } catch (error) {
      return END(`❌ PIN change failed.\n${error.message}`);
    }
  }

  async showTransactionLimits(session) {
    const user = await userService.findById(session.userId);
    return CON(
      `📊 Transaction Limits\n` +
      `─────────────────\n` +
      `Daily Limit: ${formatCurrency(user.dailyLimit)}\n` +
      `Daily Spent: ${formatCurrency(user.dailySpent)}\n` +
      `Remaining: ${formatCurrency(parseFloat(user.dailyLimit) - parseFloat(user.dailySpent))}\n` +
      `─────────────────\n` +
      `0. Back`
    );
  }

  async showLoginHistory(session) {
    return CON(
      `🔒 Login History\n` +
      `─────────────────\n` +
      `Last Login: ${formatDate(new Date())}\n` +
      `Device: USSD\n` +
      `Location: Uganda\n` +
      `─────────────────\n` +
      `0. Back`
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  NOTIFICATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  async handleNotifications(session, input) {
    const notifications = await notificationService.getUserNotifications(session.userId, 5);
    if (!notifications.length) return CON(`🔔 No notifications.\n0. Back`);

    let menu = `🔔 Notifications\n─────────────────\n`;
    notifications.forEach((n, i) => {
      menu += `${i + 1}. ${n.title}\n   ${n.message.slice(0, 30)}...\n`;
    });
    menu += `0. Back`;
    return CON(menu);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  FINANCIAL SERVICES
  // ═══════════════════════════════════════════════════════════════════════════

  financialServicesPublic(session) {
    return CON(
      `💼 Financial Services\n` +
      `─────────────────\n` +
      `1. Currency Exchange\n` +
      `2. Insurance Info\n` +
      `3. Investment Info\n` +
      `4. About SmartFinance\n` +
      `0. Back`
    );
  }

  async handleFinancialServices(session, input) {
    switch (input) {
      case "1": return CON(`💱 Exchange Rates\n─────────────────\nUSD: 3,750 UGX\nKES: 29 UGX\nTZS: 0.65 UGX\nZAR: 205 UGX\n─────────────────\n0. Back`);
      case "2": return CON(`🛡️ Insurance\n─────────────────\nLife Insurance: from 5,000/mo\nHealth: from 10,000/mo\nCall: 0800-SMART-FIN\n─────────────────\n0. Back`);
      case "3": return CON(`📈 Investments\n─────────────────\nFixed Savings: 8-15% p.a.\nGrowth Plans: 12-24% p.a.\nLogin to invest!\n─────────────────\n0. Back`);
      case "4": return CON(`ℹ️ About SmartFinance\n─────────────────\nYour trusted mobile\nfinancial partner.\nLicensed by Bank of Uganda\nSupport: 0800-SMART-FIN\n─────────────────\n0. Back`);
      case "0": return this.showDashboard(session);
      default:  return this.financialServicesPublic(session);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LOGOUT
  // ═══════════════════════════════════════════════════════════════════════════

  async logout(session) {
    await sessionService.end(session.sessionId);
    return END(
      `👋 Logged Out\n` +
      `─────────────────\n` +
      `Thank you for using\n` +
      `SmartFinance!\n\n` +
      `Stay smart with your\n` +
      `money. 💚`
    );
  }

  async handleAccountSettings(session, input) {
    return this.showAccount(session);
  }
}

module.exports = new USSDEngine();
