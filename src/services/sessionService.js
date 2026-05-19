// src/services/sessionService.js
const { prisma } = require("../config/database");
const { cache } = require("../config/redis");
const logger = require("../config/logger");

const SESSION_TIMEOUT = parseInt(process.env.SESSION_TIMEOUT) || 300; // 5 min
const SESSION_CACHE_PREFIX = "ussd:session:";

class SessionService {
  /**
   * Get or create a USSD session
   */
  async getOrCreate(sessionId, phoneNumber, serviceCode) {
    // Try cache first
    const cached = await cache.get(`${SESSION_CACHE_PREFIX}${sessionId}`);
    if (cached) {
      // Refresh TTL
      await cache.set(`${SESSION_CACHE_PREFIX}${sessionId}`, cached, SESSION_TIMEOUT);
      return cached;
    }

    // Check DB
    let session = await prisma.session.findUnique({
      where: { sessionId },
      include: { user: true },
    });

    if (!session) {
      // Find user by phone
      const user = await prisma.user.findUnique({
        where: { phoneNumber: this.normalizePhone(phoneNumber) },
      });

      session = await prisma.session.create({
        data: {
          sessionId,
          phoneNumber: this.normalizePhone(phoneNumber),
          serviceCode,
          currentMenu: "MAIN",
          state: {},
          inputHistory: [],
          expiresAt: new Date(Date.now() + SESSION_TIMEOUT * 1000),
          userId: user?.id || null,
          status: "ACTIVE",
        },
        include: { user: true },
      });
    }

    const sessionData = this.serialize(session);
    await cache.set(`${SESSION_CACHE_PREFIX}${sessionId}`, sessionData, SESSION_TIMEOUT);
    return sessionData;
  }

  /**
   * Update session state
   */
  async update(sessionId, updates) {
    const session = await prisma.session.update({
      where: { sessionId },
      data: {
        ...updates,
        updatedAt: new Date(),
        expiresAt: new Date(Date.now() + SESSION_TIMEOUT * 1000),
      },
      include: { user: true },
    });

    const sessionData = this.serialize(session);
    await cache.set(`${SESSION_CACHE_PREFIX}${sessionId}`, sessionData, SESSION_TIMEOUT);
    return sessionData;
  }

  /**
   * End a session
   */
  async end(sessionId) {
    await cache.del(`${SESSION_CACHE_PREFIX}${sessionId}`);
    await prisma.session.update({
      where: { sessionId },
      data: { status: "ENDED", updatedAt: new Date() },
    }).catch(() => {}); // Ignore if already deleted
  }

  /**
   * Append input to session history
   */
  async appendInput(sessionId, input) {
    const session = await cache.get(`${SESSION_CACHE_PREFIX}${sessionId}`);
    if (!session) return;

    const history = session.inputHistory || [];
    history.push({ input, timestamp: new Date().toISOString() });

    await this.update(sessionId, {
      inputHistory: history,
      state: session.state,
      currentMenu: session.currentMenu,
    });
  }

  /**
   * Link session to authenticated user
   */
  async linkUser(sessionId, userId) {
    return this.update(sessionId, { userId });
  }

  /**
   * Set session state data
   */
  async setState(sessionId, stateUpdates) {
    const session = await cache.get(`${SESSION_CACHE_PREFIX}${sessionId}`);
    const currentState = session?.state || {};
    const newState = { ...currentState, ...stateUpdates };
    return this.update(sessionId, {
      state: newState,
      currentMenu: stateUpdates.currentMenu || session?.currentMenu || "MAIN",
    });
  }

  normalizePhone(phone) {
    // Normalize to E.164 format
    phone = phone.replace(/\s+/g, "").replace(/-/g, "");
    if (phone.startsWith("0")) phone = "+256" + phone.slice(1);
    if (!phone.startsWith("+")) phone = "+" + phone;
    return phone;
  }

  serialize(session) {
    return {
      id: session.id,
      sessionId: session.sessionId,
      phoneNumber: session.phoneNumber,
      userId: session.userId,
      serviceCode: session.serviceCode,
      currentMenu: session.currentMenu,
      state: session.state || {},
      inputHistory: session.inputHistory || [],
      status: session.status,
      expiresAt: session.expiresAt,
      user: session.user ? {
        id: session.user.id,
        phoneNumber: session.user.phoneNumber,
        firstName: session.user.firstName,
        lastName: session.user.lastName,
        status: session.user.status,
        pinLockedUntil: session.user.pinLockedUntil,
      } : null,
    };
  }
}

module.exports = new SessionService();
