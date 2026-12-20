// Client API Cache: in-memory + sessionStorage stale-while-revalidate cache & request deduping

import axiosInstance from '@/api/axiosInstance';

const STORAGE_PREFIX = 'mobifys_api_cache:';
const MAX_MEMORY_ENTRIES = 120;

const memoryCache = new Map();
const inflightRequests = new Map();

// --- Cache Key Normalization ---
const normalizeParams = (params = {}) => {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(entries);
};

export const buildApiCacheKey = (url = '', config = {}) => {
  const [rawPath, rawQuery = ''] = String(url).split('?');
  const merged = {};

  if (rawQuery) {
    const search = new URLSearchParams(rawQuery);
    search.forEach((value, key) => {
      if (value !== '') merged[key] = value;
    });
  }

  if (config?.params) {
    Object.assign(merged, normalizeParams(config.params));
  }

  const normalizedParams = normalizeParams(merged);
  const qs = new URLSearchParams(normalizedParams).toString();
  return qs ? `${rawPath}?${qs}` : rawPath;
};

// --- Storage Read / Write ---
const readStorageEntry = (key) => {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
};

const writeStorageEntry = (key, entry) => {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length > 180000) return;
    window.sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
  } catch {
    // Ignore sessionStorage quota limits
  }
};

const pruneMemoryIfNeeded = () => {
  if (memoryCache.size < MAX_MEMORY_ENTRIES) return;
  const oldestKey = memoryCache.keys().next().value;
  if (oldestKey !== undefined) memoryCache.delete(oldestKey);
};

const getEntry = (key) => {
  const mem = memoryCache.get(key);
  if (mem) return mem;

  const stored = readStorageEntry(key);
  if (stored) {
    pruneMemoryIfNeeded();
    memoryCache.set(key, stored);
  }
  return stored;
};

const setEntry = (key, data) => {
  const entry = { data, savedAt: Date.now() };
  pruneMemoryIfNeeded();
  memoryCache.set(key, entry);
  writeStorageEntry(key, entry);
  return entry;
};

// --- Synchronous Snapshot Read ---
export const readCachedApi = (
  url,
  config = {},
  { maxStaleMs = 180000 } = {}
) => {
  const key = buildApiCacheKey(url, config);
  const entry = getEntry(key);
  if (!entry) return null;

  if (Date.now() - entry.savedAt > maxStaleMs) {
    memoryCache.delete(key);
    return null;
  }

  return entry.data;
};

// --- Deduplicated Stale-While-Revalidate Fetch ---
export const swrGet = async (
  url,
  config = {},
  {
    ttlMs = 30000,
    maxStaleMs = 180000,
    force = false,
    onRevalidate,
  } = {}
) => {
  const key = buildApiCacheKey(url, config);
  const entry = getEntry(key);
  const ageMs = entry ? Date.now() - entry.savedAt : Infinity;

  if (!force && entry && ageMs < ttlMs) {
    return { data: entry.data, fromCache: true };
  }

  const startNetworkFetch = () => {
    if (inflightRequests.has(key)) {
      return inflightRequests.get(key);
    }

    const request = axiosInstance
      .get(url, config)
      .then((response) => {
        setEntry(key, response.data);
        return response;
      })
      .finally(() => {
        inflightRequests.delete(key);
      });

    inflightRequests.set(key, request);
    return request;
  };

  if (!force && entry && ageMs < maxStaleMs && typeof onRevalidate === 'function') {
    startNetworkFetch()
      .then((response) => onRevalidate(response.data))
      .catch(() => {});
    return { data: entry.data, fromCache: true };
  }

  const response = await startNetworkFetch();
  return { data: response.data, fromCache: false };
};

// --- Invalidation ---
export const invalidateApiCache = (prefix = '') => {
  for (const key of memoryCache.keys()) {
    if (!prefix || key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const toDelete = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const storageKey = window.sessionStorage.key(i);
        if (
          storageKey &&
          storageKey.startsWith(STORAGE_PREFIX) &&
          (!prefix || storageKey.slice(STORAGE_PREFIX.length).startsWith(prefix))
        ) {
          toDelete.push(storageKey);
        }
      }
      toDelete.forEach((storageKey) => window.sessionStorage.removeItem(storageKey));
    } catch {
      // Ignore storage cleanup errors
    }
  }
};
