'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validateUpload, sanitizeFilename } = require('../src/files');

const b64 = (buf) => Buffer.from(buf).toString('base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);

test('accepts real PDF, PNG and JPEG content', () => {
  assert.ok(validateUpload({ filename: 'a.pdf', contentType: 'application/pdf', data: b64(PDF) }).value);
  assert.ok(validateUpload({ filename: 'a.png', contentType: 'image/png', data: b64(PNG) }).value);
  assert.ok(validateUpload({ filename: 'a.jpg', contentType: 'image/jpeg', data: b64(JPG) }).value);
});

test('rejects disallowed types, spoofed content, empty and oversize files', () => {
  assert.ok(validateUpload({ filename: 'a.exe', contentType: 'application/x-msdownload', data: b64(PDF) }).error);
  assert.ok(validateUpload({ filename: 'a.pdf', contentType: 'application/pdf', data: b64(PNG) }).error, 'PNG bytes labelled as PDF');
  assert.ok(validateUpload({ filename: 'a.pdf', contentType: 'application/pdf', data: '' }).error);
  assert.ok(validateUpload({ filename: 'a.pdf', contentType: 'application/pdf', data: '!!notbase64!!' }).error);
  const big = Buffer.concat([PDF, Buffer.alloc(3 * 1024 * 1024)]);
  assert.ok(validateUpload({ filename: 'a.pdf', contentType: 'application/pdf', data: b64(big) }).error);
  assert.ok(validateUpload(undefined).error);
});

test('filenames are sanitised', () => {
  assert.strictEqual(sanitizeFilename('../../etc/passwd'), 'passwd');
  assert.strictEqual(sanitizeFilename('C:\\x\\my file.pdf'), 'my file.pdf');
  assert.strictEqual(sanitizeFilename('<script>.pdf'), '_script_.pdf');
  assert.strictEqual(sanitizeFilename(''), 'document');
  assert.ok(sanitizeFilename('a'.repeat(300)).length <= 100);
});
