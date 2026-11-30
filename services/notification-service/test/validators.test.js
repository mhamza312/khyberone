'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateNotification } = require('../src/validators');

test('accepts a valid notification', () => {
  const { errors, value } = validateNotification({ userId: 3, title: 'Update', message: 'Status changed', complaintId: 9, trackingId: 'KP-2026-123456' });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(value.userId, 3);
});

test('rejects missing or invalid fields', () => {
  assert.ok(validateNotification({}).errors.length > 0);
  assert.ok(validateNotification({ userId: 0, title: 'x', message: 'y' }).errors.length > 0);
  assert.ok(validateNotification({ userId: 1, title: '', message: 'y' }).errors.length > 0);
  assert.ok(validateNotification({ userId: 1, title: 'x', message: 'y', complaintId: 'abc' }).errors.length > 0);
});
