// src/utils/i18n.js
/**
 * Multi-language support for USSD menus
 * Currently supports: English (en), Luganda (lg), Swahili (sw)
 */

const messages = {
  en: {
    welcome: "Welcome to SmartFinance\nYour Trusted Financial Partner",
    register: "Register",
    login: "Login",
    exit: "Exit",
    enterName: "Enter your full name:",
    createPin: "Create a 4-digit PIN:\n(Keep it secret!)",
    confirmPin: "Enter PIN again to confirm:",
    enterPin: "Enter your 4-digit PIN:",
    pinsMismatch: "PINs do not match!",
    pinTooSimple: "PIN too simple. Choose a stronger PIN.",
    wrongPin: "Wrong PIN.",
    accountLocked: "Account locked.",
    accountCreated: "Account Created!",
    sendMoney: "Send Money",
    enterRecipient: "Enter recipient phone:",
    enterAmount: "Enter amount (UGX):",
    insufficientBalance: "Insufficient balance.",
    confirmTransfer: "Confirm Transfer",
    moneySent: "Money Sent!",
    thankYou: "Thank you for using SmartFinance!\nStay smart with your money!",
    balance: "Balance",
    savings: "Savings",
    loans: "Loans",
    investments: "Investments",
    back: "Back",
    cancel: "Cancel",
    confirm: "Confirm",
  },
  lg: {
    welcome: "Tukwagala mu SmartFinance\nOmukwasobola wa Sente Zo",
    register: "Wandiika",
    login: "Yingira",
    exit: "Vaamu",
    enterName: "Yingiza erinnya lyo lyonna:",
    createPin: "Kola PIN ya binamba bina:\n(Suuma ng'ekibanga!)",
    confirmPin: "Yingiza PIN nate okukakasa:",
    enterPin: "Yingiza PIN yo ya binamba bina:",
    pinsMismatch: "AMAPIN ga sikyavvana!",
    pinTooSimple: "PIN mpoola nnyo. Kola PIN enkakafu.",
    wrongPin: "PIN etali ntuufu.",
    accountLocked: "Akaaunti yakufungwa.",
    accountCreated: "Akaaunti Yakozesebwa!",
    sendMoney: "Tuma Sente",
    enterRecipient: "Yingiza esimu ya omukozesa:",
    enterAmount: "Yingiza omuwendo (UGX):",
    insufficientBalance: "Ensimbi tezigonze.",
    confirmTransfer: "Kakasa Okutuma",
    moneySent: "Sente Zetumiddwa!",
    thankYou: "Webale okozesa SmartFinance!\nFumba ensimbi zo bulungi!",
    balance: "Ennamba ya Sente",
    savings: "Okukuuma Sente",
    loans: "Enjali",
    investments: "Okutaba Sente",
    back: "Ddayo",
    cancel: "Sazaamu",
    confirm: "Kakasa",
  },
  sw: {
    welcome: "Karibu SmartFinance\nMshirika wako wa Fedha",
    register: "Jisajili",
    login: "Ingia",
    exit: "Toka",
    enterName: "Ingiza jina lako kamili:",
    createPin: "Unda PIN ya tarakimu 4:\n(Isimbie siri!)",
    confirmPin: "Ingiza PIN tena kuthibitisha:",
    enterPin: "Ingiza PIN yako ya tarakimu 4:",
    pinsMismatch: "PIN hazifanani!",
    pinTooSimple: "PIN rahisi sana. Chagua PIN ngumu zaidi.",
    wrongPin: "PIN si sahihi.",
    accountLocked: "Akaunti imefungwa.",
    accountCreated: "Akaunti Imeundwa!",
    sendMoney: "Tuma Pesa",
    enterRecipient: "Ingiza simu ya mpokeaji:",
    enterAmount: "Ingiza kiasi (UGX):",
    insufficientBalance: "Salio halitosha.",
    confirmTransfer: "Thibitisha Uhamisho",
    moneySent: "Pesa Zimetumwa!",
    thankYou: "Asante kwa kutumia SmartFinance!\nSimamia pesa zako vizuri!",
    balance: "Salio",
    savings: "Akiba",
    loans: "Mkopo",
    investments: "Uwekezaji",
    back: "Rudi",
    cancel: "Ghairi",
    confirm: "Thibitisha",
  },
};

/**
 * Get translation for a key in the given language
 * Falls back to English if key not found
 */
function t(key, lang = "en") {
  const langMessages = messages[lang] || messages.en;
  return langMessages[key] || messages.en[key] || key;
}

/**
 * Get user's preferred language from session/user object
 */
function getUserLang(user) {
  return user?.language || "en";
}

module.exports = { t, getUserLang, messages };
