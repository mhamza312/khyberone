'use strict';
const express = require('express');
const { query } = require('./db');
const { requireAuth, requireInternal, asyncHandler } = require('./middleware');
const { validateUpload } = require('./files');

const MAX_UNATTACHED = 10;
const OWNER_TYPES = ['complaint', 'application'];

const toDto = (d) => ({
  id: d.id, filename: d.filename, contentType: d.content_type, size: Number(d.size_bytes),
  ownerType: d.owner_type, ownerId: d.owner_id, createdAt: d.created_at,
});
const META = 'id, user_id, owner_type, owner_id, filename, content_type, size_bytes, created_at';
const placeholders = (ids, offset = 0) => ids.map((_, i) => `$${i + 1 + offset}`).join(', ');

// ---------------- public API: /api/documents ----------------
const api = express.Router();
api.use(requireAuth);

// Upload (JSON + base64). The file stays private to its uploader until bound to a complaint/application.
api.post('/', asyncHandler(async (req, res) => {
  const { error, value } = validateUpload(req.body);
  if (error) return res.status(400).json({ error });
  const pending = await query('SELECT COUNT(*) AS n FROM documents WHERE user_id = $1 AND owner_id IS NULL', [req.user.id]);
  if (Number(pending.rows[0].n) >= MAX_UNATTACHED) return res.status(409).json({ error: 'Too many unused uploads. Remove some before uploading more.' });
  const r = await query(
    `INSERT INTO documents (user_id, filename, content_type, size_bytes, content) VALUES ($1, $2, $3, $4, $5) RETURNING ${META}`,
    [req.user.id, value.filename, value.contentType, value.buffer.length, value.buffer]);
  res.status(201).json({ document: toDto(r.rows[0]) });
}));

// List documents of one complaint/application. Citizens only ever see their own; admins see any.
api.get('/', asyncHandler(async (req, res) => {
  const { ownerType } = req.query;
  const ownerId = Number(req.query.ownerId);
  if (!OWNER_TYPES.includes(ownerType) || !Number.isInteger(ownerId) || ownerId < 1) return res.status(400).json({ error: 'ownerType and ownerId are required' });
  const r = req.user.role === 'admin'
    ? await query(`SELECT ${META} FROM documents WHERE owner_type = $1 AND owner_id = $2 ORDER BY id`, [ownerType, ownerId])
    : await query(`SELECT ${META} FROM documents WHERE owner_type = $1 AND owner_id = $2 AND user_id = $3 ORDER BY id`, [ownerType, ownerId, req.user.id]);
  res.json({ items: r.rows.map(toDto) });
}));

api.get('/:id(\\d+)/download', asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM documents WHERE id = $1', [Number(req.params.id)]);
  const d = r.rows[0];
  if (!d || (req.user.role !== 'admin' && d.user_id !== req.user.id)) return res.status(404).json({ error: 'Document not found' });
  res.set({
    'Content-Type': d.content_type,
    'Content-Disposition': `attachment; filename="${d.filename.replace(/"/g, '')}"`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  });
  res.send(Buffer.from(d.content));
}));

// Only the uploader can remove a file, and only while it is not attached to a record.
api.delete('/:id(\\d+)', asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM documents WHERE id = $1 AND user_id = $2 AND owner_id IS NULL RETURNING id', [Number(req.params.id), req.user.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Document not found, or it is already attached to a record' });
  res.json({ ok: true });
}));

// ---------------- internal API ----------------
const internal = express.Router();
internal.use(requireInternal);

function parseIds(body) {
  const b = body || {};
  const userId = Number(b.userId);
  const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map(Number))] : [];
  if (!Number.isInteger(userId) || userId < 1 || !ids.length || ids.length > 10 || ids.some((n) => !Number.isInteger(n) || n < 1)) return null;
  return { userId, ids };
}

internal.post('/documents/verify', asyncHandler(async (req, res) => {
  const p = parseIds(req.body);
  if (!p) return res.status(400).json({ error: 'Invalid request' });
  const r = await query(`SELECT id FROM documents WHERE user_id = $1 AND owner_id IS NULL AND id IN (${placeholders(p.ids, 1)})`, [p.userId, ...p.ids]);
  if (r.rows.length !== p.ids.length) return res.status(409).json({ error: 'One or more attachments are invalid or already used' });
  res.json({ ok: true });
}));

internal.post('/documents/attach', asyncHandler(async (req, res) => {
  const p = parseIds(req.body);
  const ownerType = req.body && req.body.ownerType;
  const ownerId = Number(req.body && req.body.ownerId);
  if (!p || !OWNER_TYPES.includes(ownerType) || !Number.isInteger(ownerId) || ownerId < 1) return res.status(400).json({ error: 'Invalid request' });
  const r = await query(
    `UPDATE documents SET owner_type = $1, owner_id = $2 WHERE user_id = $3 AND owner_id IS NULL AND id IN (${placeholders(p.ids, 3)}) RETURNING id`,
    [ownerType, ownerId, p.userId, ...p.ids]);
  if (r.rows.length !== p.ids.length) return res.status(409).json({ error: 'One or more attachments are invalid or already used' });
  res.json({ ok: true, attached: r.rows.length });
}));

module.exports = { api, internal };
