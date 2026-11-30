'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/catalog');

const NOW = new Date('2026-06-15T12:00:00Z');

test('catalogue covers all required service families with unique types', () => {
  const types = C.SERVICES.map((s) => s.type);
  assert.strictEqual(new Set(types).size, types.length);
  for (const t of ['citizenship_registration', 'identity_correction', 'birth_registration', 'death_registration', 'family_registration',
    'domicile_certificate', 'residency_certificate', 'character_certificate', 'document_request']) assert.ok(types.includes(t), t);
  C.SERVICES.forEach((s) => { assert.ok(s.fields.length > 0); assert.ok(['identity', 'verified'].includes(s.requires)); });
});

test('CNIC normalisation and validation', () => {
  assert.strictEqual(C.validateField({ label: 'CNIC', type: 'cnic' }, '17301-1234567-1').value, '1730112345671');
  assert.ok(C.validateField({ label: 'CNIC', type: 'cnic' }, '123').error);
  assert.strictEqual(C.validateField({ label: 'CNIC', type: 'cnic', required: false }, '').value, null);
  assert.strictEqual(C.formatCnic('1730112345671'), '17301-1234567-1');
});

test('date validation rejects impossible, future and ancient dates', () => {
  const d = { label: 'Date', type: 'date' };
  assert.strictEqual(C.validateField(d, '1990-02-28', NOW).value, '1990-02-28');
  assert.ok(C.validateField(d, '1990-02-30', NOW).error);
  assert.ok(C.validateField(d, '2026-06-16', NOW).error);
  assert.ok(C.validateField(d, '1850-01-01', NOW).error);
  assert.ok(C.validateField(d, 'yesterday', NOW).error);
  assert.strictEqual(C.validateField(d, '2026-06-15', NOW).value, '2026-06-15');
});

test('select, number, text and required handling', () => {
  assert.ok(C.validateField({ label: 'G', type: 'select', options: [{ value: 'A', label: 'A' }] }, 'B').error);
  assert.strictEqual(C.validateField({ label: 'N', type: 'number', min: 0, max: 10 }, '7').value, 7);
  assert.ok(C.validateField({ label: 'N', type: 'number', min: 0, max: 10 }, '70').error);
  assert.ok(C.validateField({ label: 'N', type: 'number' }, '1.5').error);
  assert.ok(C.validateField({ label: 'T', type: 'text', min: 3 }, 'ab').error);
  assert.ok(C.validateField({ label: 'T', type: 'text' }, '   ').error);
});

test('birth registration form validates end to end and ignores unknown keys', () => {
  const svc = C.SERVICE_MAP.birth_registration;
  const good = { childName: 'Zara Khan', dateOfBirth: '2026-05-01', gender: 'Female', placeOfBirth: 'Mardan', fatherName: 'Ali Khan', fatherCnic: '17301-1234567-1', motherName: 'Sana Khan', evil: '<script>' };
  const r = C.validateFields(svc.fields, good, NOW);
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.value.evil, undefined);
  assert.strictEqual(r.value.motherCnic, null);
  assert.ok(C.validateFields(svc.fields, { ...good, dateOfBirth: '2027-01-01' }, NOW).errors.length > 0);
  assert.ok(C.validateFields(svc.fields, undefined, NOW).errors.length >= 6);
});

test('identity validation and correction values', () => {
  const ok = C.validateIdentity({ cnic: '1730112345671', fullName: 'Ali Khan', fatherName: 'Gul Khan', dateOfBirth: '1990-01-01', gender: 'Male', maritalStatus: 'Single', address: 'Street 1, Mardan', district: 'Mardan' }, NOW);
  assert.deepStrictEqual(ok.errors, []);
  assert.ok(C.validateIdentity({}, NOW).errors.length >= 8);
  assert.strictEqual(C.validateCorrectionValue('dateOfBirth', '1991-02-03', NOW).value, '1991-02-03');
  assert.ok(C.validateCorrectionValue('dateOfBirth', 'nope', NOW).error);
  assert.ok(C.validateCorrectionValue('cnic', '1730112345671', NOW).error, 'CNIC is not correctable online');
  assert.ok(C.validateCorrectionValue('__proto__', 'x', NOW).error);
});

test('references, masking and data description', () => {
  assert.match(C.generateRef('APP', new Date('2026-01-01')), /^APP-2026-\d{6}$/);
  assert.strictEqual(C.maskName('Ali Khan'), 'A*** K***');
  const rows = C.describeData(C.SERVICE_MAP.character_certificate, { purpose: 'Employment', addressedTo: 'ACME', remarks: null });
  assert.strictEqual(rows[0].value, 'Employment');
  assert.strictEqual(rows[2].value, '-');
});

test('family member validation', () => {
  assert.deepStrictEqual(C.validateFamilyMember({ fullName: 'Sana Khan', relation: 'Spouse', dateOfBirth: '1992-03-04', gender: 'Female' }, NOW).errors, []);
  assert.ok(C.validateFamilyMember({ fullName: 'S', relation: 'Pet' }, NOW).errors.length > 0);
});

test('maskCnic hides the middle digits', () => {
  assert.strictEqual(C.maskCnic('1730112345671'), '17301-*******-1');
  assert.strictEqual(C.maskCnic('bad'), '');
});
