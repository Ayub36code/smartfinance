// tests/wallet.test.js
/**
 * Wallet Service Tests
 */

jest.mock('../src/config/database', () => ({
  prisma: {
    wallet: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    transaction: { create: jest.fn() },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock('../src/config/redis', () => ({
  cache: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
  },
}));

jest.mock('../src/services/userService', () => ({
  checkDailyLimit: jest.fn().mockResolvedValue(true),
  updateDailySpent: jest.fn().mockResolvedValue(true),
  findByPhone: jest.fn().mockResolvedValue(null),
}));

const { prisma } = require('../src/config/database');
const walletService = require('../src/services/walletService');

const MOCK_WALLET = {
  id: 'wallet-1',
  userId: 'user-1',
  balance: 500000,
  lockedBalance: 0,
  currency: 'UGX',
  accountNumber: 'SF1000000000',
};

describe('WalletService.calculateFee', () => {
  test('SEND fee is 1%', () => {
    expect(walletService.calculateFee(100000, 'SEND')).toBe(1000);
  });

  test('WITHDRAW fee is 1.5%', () => {
    expect(walletService.calculateFee(100000, 'WITHDRAW')).toBe(1500);
  });

  test('MERCHANT fee is 0.5%', () => {
    expect(walletService.calculateFee(100000, 'MERCHANT')).toBe(500);
  });

  test('unknown type returns 0 fee', () => {
    expect(walletService.calculateFee(100000, 'UNKNOWN')).toBe(0);
  });

  test('fee rounds up to nearest integer', () => {
    const fee = walletService.calculateFee(333, 'SEND'); // 3.33 → 4
    expect(Number.isInteger(fee)).toBe(true);
    expect(fee).toBeGreaterThan(3);
  });
});

describe('WalletService.getWallet', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns wallet from DB when cache misses', async () => {
    prisma.wallet.findUnique.mockResolvedValue(MOCK_WALLET);
    const wallet = await walletService.getWallet('user-1');
    expect(wallet).toEqual(MOCK_WALLET);
    expect(prisma.wallet.findUnique).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
  });
});

describe('WalletService.sendMoney', () => {
  beforeEach(() => jest.clearAllMocks());

  test('throws if sender wallet not found', async () => {
    prisma.wallet.findUnique.mockResolvedValue(null);
    await expect(
      walletService.sendMoney({
        senderId: 'user-1',
        recipientPhone: '+256701234567',
        amount: 10000,
        fee: 100,
      })
    ).rejects.toThrow('Wallet not found');
  });

  test('throws if insufficient balance', async () => {
    prisma.wallet.findUnique.mockResolvedValue({
      ...MOCK_WALLET,
      balance: 100,
    });
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      walletService.sendMoney({
        senderId: 'user-1',
        recipientPhone: '+256701234567',
        amount: 10000,
        fee: 100,
      })
    ).rejects.toThrow('Insufficient balance');
  });

  test('succeeds with sufficient balance', async () => {
    prisma.wallet.findUnique.mockResolvedValue(MOCK_WALLET);
    prisma.user.findUnique.mockResolvedValue(null); // recipient not found (external)

    const mockUpdatedWallet = { ...MOCK_WALLET, balance: 488900 };
    prisma.$transaction.mockImplementation(async (fn) => {
      const result = await fn({
        wallet: {
          update: jest.fn().mockResolvedValue(mockUpdatedWallet),
        },
        transaction: { create: jest.fn() },
      });
      return result;
    });

    // After transaction, getWallet is called again for new balance
    prisma.wallet.findUnique
      .mockResolvedValueOnce(MOCK_WALLET)     // initial balance check
      .mockResolvedValueOnce(mockUpdatedWallet); // post-send balance

    const result = await walletService.sendMoney({
      senderId: 'user-1',
      recipientPhone: '+256701234567',
      amount: 10000,
      fee: 100,
    });

    expect(result).toHaveProperty('reference');
    expect(result.reference).toMatch(/^TRF/);
  });
});

describe('WalletService.debit', () => {
  beforeEach(() => jest.clearAllMocks());

  test('throws if wallet not found', async () => {
    prisma.wallet.findUnique.mockResolvedValue(null);
    await expect(
      walletService.debit({ userId: 'user-1', amount: 5000, fee: 0, type: 'BUY_AIRTIME', description: 'Test' })
    ).rejects.toThrow('Wallet not found');
  });

  test('throws if balance insufficient', async () => {
    prisma.wallet.findUnique.mockResolvedValue({ ...MOCK_WALLET, balance: 100 });
    await expect(
      walletService.debit({ userId: 'user-1', amount: 5000, fee: 0, type: 'BUY_AIRTIME', description: 'Test' })
    ).rejects.toThrow('Insufficient balance');
  });
});
