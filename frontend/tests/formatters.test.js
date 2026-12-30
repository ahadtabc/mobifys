import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatINR,
  formatDate,
  getOrderStatusBadgeStyle,
} from '../src/utils/formatters.js';

test('formatINR formats numbers with Indian rupee symbol and grouping', () => {
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(2499), '₹2,499');
  assert.equal(formatINR(125000), '₹1,25,000');
});

test('formatDate returns fallback when dateValue is empty', () => {
  assert.equal(formatDate(null), '—');
  assert.equal(formatDate('', 'N/A'), 'N/A');
  assert.ok(formatDate('2026-12-30').includes('2026'));
});

test('getOrderStatusBadgeStyle returns mapped color and falls back to Default', () => {
  assert.deepEqual(getOrderStatusBadgeStyle('Delivered'), { color: '#059669' });
  assert.deepEqual(getOrderStatusBadgeStyle('Cancelled'), { color: '#dc2626' });
  assert.deepEqual(getOrderStatusBadgeStyle('UnknownStatus'), { color: '#ea580c' });
});
