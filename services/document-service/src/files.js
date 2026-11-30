'use strict';
// Pure helpers: upload validation (type, size, real file signature) and filename sanitising.
const MAX_FILE_BYTES = parseInt(process.env.MAX_FILE_BYTES || String(2 * 1024 * 1024), 10);
const ALLOWED = {
  'application/pdf': (b) => b.length > 4 && b.slice(0, 5).toString('latin1') === '%PDF-',
  'image/png': (b) => b.length > 8 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
};

function sanitizeFilename(name) {
  const base = String(name || '').split(/[\\/]/).pop().replace(/[^A-Za-z0-9._ -]/g, '_').replace(/^\.+/, '').trim();
  return (base || 'document').slice(0, 100);
}

function validateUpload(body) {
  const b = body || {};
  const contentType = typeof b.contentType === 'string' ? b.contentType.trim().toLowerCase() : '';
  if (!ALLOWED[contentType]) return { error: 'Only PDF, JPG and PNG files are allowed' };
  if (typeof b.data !== 'string' || !b.data) return { error: 'File content is missing' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)) return { error: 'File content is not valid base64' };
  const buffer = Buffer.from(b.data, 'base64');
  if (!buffer.length) return { error: 'The file is empty' };
  if (buffer.length > MAX_FILE_BYTES) return { error: `File is too large (maximum ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB)` };
  if (!ALLOWED[contentType](buffer)) return { error: 'The file content does not match its type' };
  return { value: { filename: sanitizeFilename(b.filename), contentType, buffer } };
}

module.exports = { validateUpload, sanitizeFilename, MAX_FILE_BYTES };
