'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateRegister, validateLogin, isValidRole } = require('../src/validators');

test('valid registration passes and normalises email', () => {
  const { errors, value } = validateRegister({ email: ' Ali@Example.COM ', fullName: 'Ali Khan', password: 'Secret123', phone: '+92 300 1234567', district: 'Mardan' });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(value.email, 'ali@example.com');
  assert.strictEqual(value.district, 'Mardan');
});

test('rejects bad email, short name and weak passwords', () => {
  assert.ok(validateRegister({ email: 'nope', fullName: 'Ali Khan', password: 'Secret123' }).errors.length > 0);
  assert.ok(validateRegister({ email: 'a@b.com', fullName: 'A', password: 'Secret123' }).errors.length > 0);
  assert.ok(validateRegister({ email: 'a@b.com', fullName: 'Ali Khan', password: 'short1' }).errors.length > 0);
  assert.ok(validateRegister({ email: 'a@b.com', fullName: 'Ali Khan', password: 'onlyletters' }).errors.length > 0);
  assert.ok(validateRegister({ email: 'a@b.com', fullName: 'Ali Khan', password: '12345678' }).errors.length > 0);
});

test('rejects invalid phone', () => {
  assert.ok(validateRegister({ email: 'a@b.com', fullName: 'Ali Khan', password: 'Secret123', phone: 'abc' }).errors.length > 0);
});

test('handles missing body safely', () => {
  assert.ok(validateRegister(undefined).errors.length > 0);
  assert.ok(validateLogin(null).errors.length > 0);
});

test('login validation and roles', () => {
  assert.deepStrictEqual(validateLogin({ email: 'A@B.com', password: 'x' }).errors, []);
  assert.ok(isValidRole('admin'));
  assert.ok(!isValidRole('root'));
});

test('administrator password policy rejects weak and placeholder passwords', () => {
  const { validateAdminPassword } = require('../src/adminPolicy');
  assert.strictEqual(validateAdminPassword('Zx9!kLm2pQ7w'), null);
  assert.ok(validateAdminPassword('short1'));
  assert.ok(validateAdminPassword('onlyletterspassword'));
  assert.ok(validateAdminPassword('ChangeMe123456'), 'placeholder');
  assert.ok(validateAdminPassword('MyPassword12345'), 'common word');
  assert.ok(validateAdminPassword(undefined));
});
