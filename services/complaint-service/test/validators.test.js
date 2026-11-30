'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateComplaint, validateStatusUpdate, generateTrackingId, CATEGORIES } = require('../src/validators');

test('valid complaint passes', () => {
  const { errors, value } = validateComplaint({ title: 'Broken road near market', description: 'The road has been damaged for months.', category: 'Road & Infrastructure', district: 'Mardan' });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(value.district, 'Mardan');
});

test('invalid complaint is rejected with specific errors', () => {
  const r = validateComplaint({ title: 'abc', description: 'short', category: 'Nope', district: '' });
  assert.strictEqual(r.errors.length, 4);
  assert.ok(validateComplaint({ title: 'Valid title', description: 'Valid description here', category: CATEGORIES[0], district: 'Swat', attachmentIds: [1, 2, 3, 4, 5, 6] }).errors.length > 0);
  assert.ok(validateComplaint(undefined).errors.length > 0);
});

test('status update validation', () => {
  assert.deepStrictEqual(validateStatusUpdate({ status: 'resolved', note: 'Fixed' }).errors, []);
  assert.ok(validateStatusUpdate({ status: 'done' }).errors.length > 0);
  assert.ok(validateStatusUpdate({ status: 'resolved', priority: 'extreme' }).errors.length > 0);
  assert.ok(validateStatusUpdate({ status: 'resolved', note: 'x'.repeat(501) }).errors.length > 0);
  assert.strictEqual(validateStatusUpdate({ status: 'resolved' }).value.priority, null);
});

test('tracking ids have the expected shape and are not constant', () => {
  const ids = new Set(Array.from({ length: 50 }, () => generateTrackingId(new Date('2026-05-01'))));
  ids.forEach((id) => assert.match(id, /^KP-2026-\d{6}$/));
  assert.ok(ids.size > 40);
});

test('has the 12 required categories and parses attachment ids', () => {
  assert.strictEqual(CATEGORIES.length, 12);
  const ok = validateComplaint({ title: 'Valid title', description: 'Valid description here', category: 'Transportation', district: 'Swat', attachmentIds: [3, '4', 3] });
  assert.deepStrictEqual(ok.errors, []);
  assert.deepStrictEqual(ok.value.attachmentIds, [3, 4]);
  assert.ok(validateComplaint({ title: 'Valid title', description: 'Valid description here', category: 'Transportation', district: 'Swat', attachmentIds: 'x' }).errors.length > 0);
});
