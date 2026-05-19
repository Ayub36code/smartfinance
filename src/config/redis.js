// src/config/redis.js
const Redis = require("ioredis");
const logger = require("./logger");

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
      password: process.env.REDIS_PASSWORD || undefined,
      retryStrategy: (times) => Math.min(times * 50, 2000),
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    });

    redisClient.on("error", (err) => logger.error("Redis error:", err));
    redisClient.on("connect", () => logger.info("Redis connecting..."));
    redisClient.on("ready", () => logger.info("Redis ready"));

    await redisClient.connect();
    return redisClient;
  } catch (err) {
    logger.warn("Redis not available, using in-memory fallback:", err.message);
    // Return a simple in-memory cache fallback
    redisClient = createMemoryCache();
    return redisClient;
  }
};

// In-memory cache fallback when Redis is unavailable
function createMemoryCache() {
  const store = new Map();
  return {
    get: async (key) => store.get(key) || null,
    set: async (key, value, ...args) => {
      store.set(key, value);
      // Handle EX ttl
      const exIdx = args.indexOf("EX");
      if (exIdx !== -1) {
        const ttl = args[exIdx + 1];
        setTimeout(() => store.delete(key), ttl * 1000);
      }
      return "OK";
    },
    del: async (key) => { store.delete(key); return 1; },
    exists: async (key) => store.has(key) ? 1 : 0,
    expire: async () => 1,
    ttl: async () => -1,
    incr: async (key) => {
      const val = parseInt(store.get(key) || "0") + 1;
      store.set(key, String(val));
      return val;
    },
    keys: async (pattern) => {
      const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
      return [...store.keys()].filter(k => regex.test(k));
    },
    flushall: async () => { store.clear(); return "OK"; },
  };
}

const getRedis = () => redisClient;

// Cache helpers
const cache = {
  async get(key) {
    const client = getRedis();
    if (!client) return null;
    const val = await client.get(key);
    return val ? JSON.parse(val) : null;
  },

  async set(key, value, ttlSeconds = 300) {
    const client = getRedis();
    if (!client) return;
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  },

  async del(key) {
    const client = getRedis();
    if (!client) return;
    await client.del(key);
  },

  async invalidatePattern(pattern) {
    const client = getRedis();
    if (!client) return;
    const keys = await client.keys(pattern);
    if (keys.length > 0) {
      await Promise.all(keys.map(k => client.del(k)));
    }
  },
};

module.exports = { connectRedis, getRedis, cache };
