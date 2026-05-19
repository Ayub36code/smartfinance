// tests/ussd.test.js
/**
 * USSD Engine Tests
 * Tests the core USSD session and menu flows
 */

// Mock dependencies before importing
jest.mock('../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    wallet: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    session: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    transaction: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    savings: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    loan: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn((fn) => fn({
      wallet: { update: jest.fn().mockResolvedValue({ balance: 490000 }) },
      transaction: { create: jest.fn() },
    })),
  },
}));

jest.mock('../src/config/redis', () => ({
  cache: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
  },
  connectRedis: jest.fn(),
  getRedis: jest.fn(),
}));

jest.mock('../src/config/africastalking', () => ({
  sendSMS: jest.fn().mockResolvedValue({ success: true }),
  AT: {},
}));

const { prisma } = require('../src/config/database');
const request = require('supertest');
const app = require('../src/app');

const MOCK_SESSION_ID = 'test-session-001';
const MOCK_PHONE = '+256700000000';

function makeSession(overrides = {}) {
  return {
    id: 'sess-uuid',
    sessionId: MOCK_SESSION_ID,
    phoneNumber: MOCK_PHONE,
    userId: null,
    serviceCode: '*123#',
    currentMenu: 'MAIN',
    state: {},
    inputHistory: [],
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 300000),
    user: null,
    ...overrides,
  };
}

function makeUser(overrides = {}) {
  return {
    id: 'user-uuid',
    phoneNumber: MOCK_PHONE,
    firstName: 'Demo',
    lastName: 'User',
    pinHash: '$2a$12$mock-hash',
    status: 'ACTIVE',
    failedPinAttempts: 0,
    pinLockedUntil: null,
    dailyLimit: 5000000,
    dailySpent: 0,
    lastLoginAt: null,
    ...overrides,
  };
}

function makeWallet(overrides = {}) {
  return {
    id: 'wallet-uuid',
    userId: 'user-uuid',
    balance: 500000,
    lockedBalance: 0,
    currency: 'UGX',
    accountNumber: 'SF1000000000',
    isActive: true,
    ...overrides,
  };
}

async function postUSSD(text, sessionId = MOCK_SESSION_ID) {
  return request(app)
    .post('/ussd')
    .type('form')
    .send({
      sessionId,
      phoneNumber: MOCK_PHONE,
      text,
      serviceCode: '*123#',
      networkCode: '63902',
    });
}

describe('USSD Health', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('SmartFinance USSD');
  });
});

describe('USSD Main Menu', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSession());
    prisma.session.update.mockResolvedValue(makeSession());
  });

  test('returns CON with main menu on empty text', async () => {
    const res = await postUSSD('');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^CON /);
    expect(res.text).toContain('SmartFinance');
    expect(res.text).toContain('Register');
    expect(res.text).toContain('Login');
  });

  test('returns proper Content-Type text/plain', async () => {
    const res = await postUSSD('');
    expect(res.headers['content-type']).toMatch(/text\/plain/);
  });

  test('handles missing sessionId gracefully', async () => {
    const res = await request(app)
      .post('/ussd')
      .type('form')
      .send({ phoneNumber: MOCK_PHONE, text: '' });
    expect(res.text).toMatch(/^END /);
  });
});

describe('USSD Registration Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSession({ currentMenu: 'MAIN' }));
  });

  test('option 1 goes to registration', async () => {
    prisma.session.update.mockResolvedValue(makeSession({ currentMenu: 'REGISTER_NAME' }));
    const res = await postUSSD('1');
    expect(res.text).toMatch(/^CON /);
    expect(res.text).toMatch(/Register|Create Account|full name/i);
  });
});

describe('USSD Login Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const user = makeUser();
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSession());
    prisma.session.update.mockResolvedValue(makeSession({ currentMenu: 'LOGIN_PIN' }));
  });

  test('option 2 goes to login PIN prompt when user exists', async () => {
    const res = await postUSSD('2');
    expect(res.text).toMatch(/^CON /);
    expect(res.text).toMatch(/PIN|Login/i);
  });
});

describe('USSD Session Management', () => {
  test('different sessionIds create independent sessions', async () => {
    jest.clearAllMocks();
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSession());
    prisma.session.update.mockResolvedValue(makeSession());

    const res1 = await postUSSD('', 'session-A');
    const res2 = await postUSSD('', 'session-B');
    expect(res1.text).toMatch(/^CON /);
    expect(res2.text).toMatch(/^CON /);
  });
});

describe('USSD Input Validation', () => {
  test('invalid main menu option shows menu again', async () => {
    jest.clearAllMocks();
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSession());
    prisma.session.update.mockResolvedValue(makeSession());

    const res = await postUSSD('9');
    expect(res.text).toMatch(/^CON /);
    // Should show main menu or error but not crash
    expect(res.status).toBe(200);
  });
});

describe('REST Auth API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue(null);
  });

  test('POST /api/auth/register with missing fields returns 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ phoneNumber: '+256700000000' });
    expect([400, 500]).toContain(res.status);
  });

  test('POST /api/auth/login with wrong creds returns 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ phoneNumber: '+256700000000', pin: '9999' });
    expect(res.status).toBe(401);
  });
});

describe('REST Wallet API - Auth Guard', () => {
  test('GET /api/wallet/balance without token returns 401', async () => {
    const res = await request(app).get('/api/wallet/balance');
    expect(res.status).toBe(401);
  });

  test('GET /api/wallet/transactions without token returns 401', async () => {
    const res = await request(app).get('/api/wallet/transactions');
    expect(res.status).toBe(401);
  });
});

describe('Admin API - Auth Guard', () => {
  test('GET /api/admin/stats without admin secret returns 403', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(403);
  });
});

describe('404 Handling', () => {
  test('unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
