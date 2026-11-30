'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { mergeUsers } = require('../src/services');

test('mergeUsers attaches profile data by id and tolerates missing profiles', () => {
  const users = [{ id: 1, email: 'a@x.com' }, { id: 2, email: 'b@x.com' }];
  const profiles = [{ userId: 2, phone: '0300', district: 'Swat' }];
  const merged = mergeUsers(users, profiles);
  assert.strictEqual(merged[0].phone, null);
  assert.strictEqual(merged[1].district, 'Swat');
  assert.deepStrictEqual(mergeUsers(undefined, undefined), []);
});

test('URLS include every backend service that the system check probes', () => {
  const { URLS } = require('../src/services');
  assert.deepStrictEqual(Object.keys(URLS).sort(), ['auth', 'citizen', 'complaint', 'document', 'notification', 'user']);
});
