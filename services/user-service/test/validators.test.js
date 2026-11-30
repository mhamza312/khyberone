'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateProfileUpdate } = require('../src/validators');

test('accepts a valid profile and nulls empty optionals', () => {
  const { errors, value } = validateProfileUpdate({ fullName: 'Ali Khan', phone: '', district: 'Swat', address: '' });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(value.phone, null);
  assert.strictEqual(value.district, 'Swat');
});

test('rejects short names, bad phones and missing body', () => {
  assert.ok(validateProfileUpdate({ fullName: 'A' }).errors.length > 0);
  assert.ok(validateProfileUpdate({ fullName: 'Ali Khan', phone: 'xx' }).errors.length > 0);
  assert.ok(validateProfileUpdate(undefined).errors.length > 0);
});
