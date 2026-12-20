// In-Memory TTL Cache: coalesce concurrent public reads and reduce Atlas round-trips

import { emitCatalogUpdate } from './catalogEvents.js';

const DEFAULT_MAX_ENTRIES = 400;

const cacheStore = new Map();
const inflightLoads = new Map();
let invalidationEpoch = 0;
const keyInvalidatedEpochs = [];

// --- Internal Helpers ---
const pruneIfNeeded = () => {
  if (cacheStore.size < DEFAULT_MAX_ENTRIES) return;
  const oldestKey = cacheStore.keys().next().value;
  if (oldestKey !== undefined) {
    cacheStore.delete(oldestKey);
  }
};

// --- Cache Operations ---
export const getCacheValue = (key) => {
  const entry = cacheStore.get(key);
  if (!entry) return undefined;

  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key);
    return undefined;
  }

  return entry.value;
};

export const setCacheValue = (key, value, ttlMs = 30000) => {
  pruneIfNeeded();
  cacheStore.set(key, {
    value,
    expiresAt: Date.now() + Math.max(500, ttlMs),
  });
  return value;
};

const wasInvalidatedSince = (key, startEpoch) =>
  keyInvalidatedEpochs.some(
    (record) => record.epoch > startEpoch && key.startsWith(record.prefix)
  );

export const getOrSetCache = async (key, ttlMs, loader) => {
  const cached = getCacheValue(key);
  if (cached !== undefined) {
    return cached;
  }

  if (inflightLoads.has(key)) {
    return inflightLoads.get(key);
  }

  const startEpoch = invalidationEpoch;
  const pending = Promise.resolve()
    .then(loader)
    .then((result) => {
      if (!wasInvalidatedSince(key, startEpoch)) {
        setCacheValue(key, result, ttlMs);
      }
      return result;
    })
    .finally(() => {
      if (inflightLoads.get(key) === pending) {
        inflightLoads.delete(key);
      }
    });

  inflightLoads.set(key, pending);
  return pending;
};

export const invalidateCachePrefix = (...prefixes) => {
  const activePrefixes = prefixes.flat().filter(Boolean);
  if (activePrefixes.length === 0) return;

  invalidationEpoch += 1;
  for (const prefix of activePrefixes) {
    keyInvalidatedEpochs.push({ prefix, epoch: invalidationEpoch });
  }
  if (keyInvalidatedEpochs.length > 50) {
    keyInvalidatedEpochs.splice(0, keyInvalidatedEpochs.length - 50);
  }

  for (const key of cacheStore.keys()) {
    if (activePrefixes.some((prefix) => key.startsWith(prefix))) {
      cacheStore.delete(key);
    }
  }

  for (const key of inflightLoads.keys()) {
    if (activePrefixes.some((prefix) => key.startsWith(prefix))) {
      inflightLoads.delete(key);
    }
  }
};

export const invalidateStorefrontCatalogCache = (meta = {}) => {
  invalidateCachePrefix('storefront:');
  emitCatalogUpdate(meta);
};
