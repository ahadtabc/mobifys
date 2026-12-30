import test from 'node:test';
import assert from 'node:assert/strict';
import ApiError from '../src/utils/ApiError.js';
import {
  getCacheValue,
  setCacheValue,
  getOrSetCache,
} from '../src/utils/memoryCache.js';

test('ApiError stores statusCode, message, and extra fields', () => {
  const err = new ApiError(400, 'Invalid payload', { code: 'BAD_INPUT' });
  assert.equal(err.name, 'ApiError');
  assert.equal(err.statusCode, 400);
  assert.equal(err.message, 'Invalid payload');
  assert.equal(err.code, 'BAD_INPUT');
});

test('memoryCache stores and retrieves values within TTL', () => {
  const key = 'test:item:1';
  setCacheValue(key, { ok: true }, 5000);
  assert.deepEqual(getCacheValue(key), { ok: true });
});

test('getOrSetCache coalesces concurrent calls for the same key', async () => {
  let loaderCalls = 0;
  const loader = async () => {
    loaderCalls += 1;
    return { count: loaderCalls };
  };

  const [a, b] = await Promise.all([
    getOrSetCache('test:coalesce:1', 5000, loader),
    getOrSetCache('test:coalesce:1', 5000, loader),
  ]);

  assert.equal(loaderCalls, 1);
  assert.deepEqual(a, { count: 1 });
  assert.deepEqual(b, { count: 1 });
});
