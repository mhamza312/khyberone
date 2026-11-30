'use strict';
const express = require('express');
const { query } = require('./db');
const { requireAuth, requireInternal, asyncHandler } = require('./middleware');
const { validateNotification } = require('./validators');

const toDto = (n) => ({
  id: n.id, complaintId: n.complaint_id, trackingId: n.tracking_id, title: n.title,
  message: n.message, isRead: n.is_read, createdAt: n.created_at,
});

// ---------------- public API: /api/notifications ----------------
const api = express.Router();
api.use(requireAuth);

api.get('/', asyncHandler(async (req, res) => {
  const [items, unread] = await Promise.all([
    query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 50', [req.user.id]),
    query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = FALSE', [req.user.id]),
  ]);
  res.json({ items: items.rows.map(toDto), unread: unread.rows[0].n });
}));

api.post('/read-all', asyncHandler(async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [req.user.id]);
  res.json({ ok: true });
}));

api.patch('/:id/read', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid notification id' });
  const r = await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *', [id, req.user.id]);
  if (!r.rows.length) return res.status(404).json({ error: 'Notification not found' });
  res.json({ notification: toDto(r.rows[0]) });
}));

// ---------------- internal API ----------------
const internal = express.Router();
internal.use(requireInternal);

internal.post('/notifications', asyncHandler(async (req, res) => {
  const { errors, value } = validateNotification(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  const r = await query(
    `INSERT INTO notifications (user_id, complaint_id, tracking_id, title, message)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [value.userId, value.complaintId, value.trackingId, value.title, value.message]
  );
  // Stand-in for an email/SMS gateway integration.
  console.log(`[notification] -> user ${value.userId}: ${value.title}`);
  res.status(201).json({ notification: toDto(r.rows[0]) });
}));

module.exports = { api, internal };
