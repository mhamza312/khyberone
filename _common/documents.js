'use strict';
// Helpers for services that accept attachments (complaint-service, citizen-service).
// Files live in document-service; this service only keeps ids and asks document-service to bind them.
const { callService } = require('./http');

const DOCUMENT_URL = process.env.DOCUMENT_SERVICE_URL || 'http://document-service:4007';
const MAX_ATTACHMENTS = 5;

function parseAttachmentIds(raw) {
  if (raw === undefined || raw === null) return { ids: [] };
  if (!Array.isArray(raw)) return { error: 'attachmentIds must be a list' };
  const ids = [...new Set(raw.map(Number))];
  if (ids.some((n) => !Number.isInteger(n) || n < 1)) return { error: 'Invalid attachment id' };
  if (ids.length > MAX_ATTACHMENTS) return { error: `You can attach at most ${MAX_ATTACHMENTS} documents` };
  return { ids };
}

// Returns null when all documents belong to the user and are still unattached, else {status, error}.
async function verifyAttachments(userId, ids) {
  if (!ids.length) return null;
  try {
    await callService(DOCUMENT_URL, '/internal/documents/verify', { method: 'POST', body: { userId, ids } });
    return null;
  } catch (err) {
    if (err.status === 400 || err.status === 409) return { status: 400, error: err.message };
    console.error('[documents] verify failed:', err.message);
    return { status: 502, error: 'The document service is unavailable. Please try again shortly.' };
  }
}

async function attachDocuments(userId, ids, ownerType, ownerId) {
  if (!ids.length) return true;
  try {
    await callService(DOCUMENT_URL, '/internal/documents/attach', { method: 'POST', body: { userId, ids, ownerType, ownerId } });
    return true;
  } catch (err) {
    console.error('[documents] attach failed:', err.message);
    return false;
  }
}

module.exports = { parseAttachmentIds, verifyAttachments, attachDocuments, MAX_ATTACHMENTS };
