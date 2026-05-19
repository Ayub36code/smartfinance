// tests/auth.test.js
/**
 * Auth & User Service Tests
 */

jest.mock('../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    savings: { create: jest.fn() },
  },
}));

jest.mock('../src/config/redis', () => ({
  cache: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
  },
}));

const { prisma } = require('../src/config/database');
const userService = require('../src/services/userService');
const { generateAccountNumber, generateReference, generateOTP } = require('../src/utils/generators');
const { validatePhone, validateAmount, validatePin } = require('../src/utils/validators');
const { formatCurrency, maskPhone } = require('../src/utils/formatters');

// ── Generator Tests ───────────────────────────────────────────────────────────

describe('Generators', () => {
  test('generateReference creates unique refs', () => {
    const refs = new Set();
    for (let i = 0; i < 100; i++) refs.add(generateReference('TRF'));
    expect(refs.size).toBe(100);
  });

  test('generateReference uses prefix', () => {
    expect(generateReference('LN')).toMatch(/^LN/);
    expect(generateReference('WTH')).toMatch(/^WTH/);
  });

  test('generateAccountNumber starts with SF', () => {
    expect(generateAccountNumber()).toMatch(/^SF\d+$/);
  });

  test('generateAccountNumber is numeric after prefix', () => {
    const acct = generateAccountNumber();
    expect(acct.slice(2)).toMatch(/^\d+$/);
  });

  test('generateOTP produces 6 digits', () => {
    const otp = generateOTP(6);
    expect(otp).toMatch(/^\d{6}$/);
  });

  test('generateOTP length is configurable', () => {
    expect(generateOTP(4)).toHaveLength(4);
    expect(generateOTP(8)).toHaveLength(8);
  });
});

// ── Validator Tests ───────────────────────────────────────────────────────────

describe('Validators - validatePhone', () => {
  test('accepts valid Uganda E.164 number', () => {
    expect(validatePhone('+256701234567')).toBe(true);
    expect(validatePhone('+256780000000')).toBe(true);
  });

  test('rejects local format (no country code)', () => {
    expect(validatePhone('0701234567')).toBe(false);
  });

  test('rejects wrong country code', () => {
    expect(validatePhone('+254701234567')).toBe(false);
  });

  test('rejects too short', () => {
    expect(validatePhone('+25670123')).toBe(false);
  });

  test('rejects letters', () => {
    expect(validatePhone('+256ABC12345')).toBe(false);
  });
});

describe('Validators - validateAmount', () => {
  test('accepts valid amount within range', () => {
    expect(validateAmount(5000, 500, 1000000)).toBe(true);
  });

  test('rejects below minimum', () => {
    expect(validateAmount(100, 500, 1000000)).toBe(false);
  });

  test('rejects above maximum', () => {
    expect(validateAmount(2000000, 500, 1000000)).toBe(false);
  });

  test('rejects NaN', () => {
    expect(validateAmount(NaN, 0, 1000000)).toBe(false);
  });

  test('rejects Infinity', () => {
    expect(validateAmount(Infinity, 0, 1000000)).toBe(false);
  });

  test('accepts boundary values', () => {
    expect(validateAmount(500, 500, 1000000)).toBe(true);
    expect(validateAmount(1000000, 500, 1000000)).toBe(true);
  });
});

describe('Validators - validatePin', () => {
  test('accepts 4-digit PIN', () => {
    expect(validatePin('1234')).toBe(true);
    expect(validatePin('0000')).toBe(true);
    expect(validatePin('9999')).toBe(true);
  });

  test('rejects 3-digit PIN', () => {
    expect(validatePin('123')).toBe(false);
  });

  test('rejects 5-digit PIN', () => {
    expect(validatePin('12345')).toBe(false);
  });

  test('rejects letters', () => {
    expect(validatePin('abcd')).toBe(false);
  });

  test('rejects empty string', () => {
    expect(validatePin('')).toBe(false);
  });
});

// ── Formatter Tests ───────────────────────────────────────────────────────────

describe('Formatters - formatCurrency', () => {
  test('formats number with UGX prefix', () => {
    expect(formatCurrency(500000)).toContain('UGX');
    expect(formatCurrency(500000)).toContain('500');
  });

  test('handles zero', () => {
    expect(formatCurrency(0)).toContain('0');
  });

  test('handles decimal input (floor)', () => {
    const result = formatCurrency(1234.99);
    expect(result).toContain('1,234');
  });

  test('handles undefined/null gracefully', () => {
    expect(() => formatCurrency(undefined)).not.toThrow();
    expect(() => formatCurrency(null)).not.toThrow();
  });
});

describe('Formatters - maskPhone', () => {
  test('masks middle digits', () => {
    const masked = maskPhone('+256701234567');
    expect(masked).toContain('*');
    expect(masked.length).toBeGreaterThan(0);
  });

  test('handles null gracefully', () => {
    expect(() => maskPhone(null)).not.toThrow();
  });
});

// ── UserService Tests ─────────────────────────────────────────────────────────

describe('UserService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findByPhone', () => {
    test('returns user when found', async () => {
      const mockUser = {
        id: 'user-1',
        phoneNumber: '+256700000000',
        firstName: 'Demo',
        lastName: 'User',
        status: 'ACTIVE',
      };
      prisma.user.findUnique.mockResolvedValue(mockUser);

      const user = await userService.findByPhone('+256700000000');
      expect(user).toBeTruthy();
      expect(user.phoneNumber).toBe('+256700000000');
    });

    test('returns null when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const user = await userService.findByPhone('+256799999999');
      expect(user).toBeNull();
    });
  });

  describe('normalizePhone', () => {
    test('converts 07XX to +25607XX', () => {
      const normalized = userService.normalizePhone('0701234567');
      expect(normalized).toBe('+256701234567');
    });

    test('keeps E.164 format unchanged', () => {
      const normalized = userService.normalizePhone('+256701234567');
      expect(normalized).toBe('+256701234567');
    });

    test('strips spaces', () => {
      const normalized = userService.normalizePhone('+256 701 234 567');
      expect(normalized).toBe('+256701234567');
    });
  });

  describe('recordFailedPin', () => {
    test('decrements attempts remaining', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        failedPinAttempts: 1,
        phoneNumber: '+256700000000',
      });
      prisma.user.update.mockResolvedValue({ failedPinAttempts: 2 });

      const remaining = await userService.recordFailedPin('user-1');
      expect(remaining).toBe(1); // MAX(3) - current(2) = 1
    });

    test('locks account after max attempts', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        failedPinAttempts: 2,
        phoneNumber: '+256700000000',
      });
      prisma.user.update.mockResolvedValue({ failedPinAttempts: 3 });

      const remaining = await userService.recordFailedPin('user-1');
      expect(remaining).toBe(0);
      // Verify pinLockedUntil was set
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pinLockedUntil: expect.any(Date),
          }),
        })
      );
    });
  });
});
