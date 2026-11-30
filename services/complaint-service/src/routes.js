'use strict';
const express = require('express');
const { query, withTransaction } = require('./db');
const { requireAuth, requireRole, requireInternal, asyncHandler } = require('./middleware');
const { callService } = require('./http');
const { verifyAttachments, attachDocuments } = require('./documents');
const {
  CATEGORIES, LEGACY_CATEGORIES, STATUSES, STATUS_LABELS,
  validateComplaint, validateStatusUpdate, generateTrackingId,
} = require('./validators');

const NOTIFICATION_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:4004';

const toDto = (r) => ({
  id: r.id, trackingId: r.tracking_id, userId: r.user_id, userName: r.user_name, userEmail: r.user_email,
  title: r.title, description: r.description, category: r.category, district: r.district,
  status: r.status, priority: r.priority, createdAt: r.created_at, updatedAt: r.updated_at,
});
const eventDto = (e) => ({
  id: e.id, status: e.status, note: e.note, actorName: e.actor_name, createdAt: e.created_at,
});

// Fire-and-forget: a notification failure must never fail the complaint operation.
function notifyUser({ userId, complaintId, trackingId, title, message }) {
  callService(NOTIFICATION_URL, '/internal/notifications', {
    method: 'POST', body: { userId, complaintId, trackingId, title, message }, timeoutMs: 3000,
  }).catch((err) => console.error('[complaint] notification failed:', err.message));
}

async function loadEvents(complaintId) {
  const r = await query('SELECT * FROM complaint_events WHERE complaint_id = $1 ORDER BY created_at, id', [complaintId]);
  return r.rows.map(eventDto);
}

// ---------------- public API: /api/complaints ----------------
const api = express.Router();

// Public tracking by tracking ID (limited fields, no personal data).
api.get('/track/:trackingId', asyncHandler(async (req, res) => {
  const trackingId = String(req.params.trackingId || '').trim().toUpperCase().slice(0, 30);
  const r = await query('SELECT * FROM complaints WHERE tracking_id = $1', [trackingId]);
  if (!r.rows.length) return res.status(404).json({ error: 'No complaint found with that tracking ID' });
  const c = r.rows[0];
  const events = (await loadEvents(c.id)).map((e) => ({ status: e.status, note: e.note, createdAt: e.createdAt }));
  res.json({
    complaint: {
      trackingId: c.tracking_id, title: c.title, category: c.category, district: c.district,
      status: c.status, createdAt: c.created_at, updatedAt: c.updated_at, events,
    },
  });
}));

api.get('/meta', (req, res) => res.json({ categories: CATEGORIES, statuses: STATUSES, statusLabels: STATUS_LABELS }));

api.post('/', requireAuth, asyncHandler(async (req, res) => {
  const { errors, value } = validateComplaint(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const attachmentProblem = await verifyAttachments(req.user.id, value.attachmentIds);
  if (attachmentProblem) return res.status(attachmentProblem.status).json({ error: attachmentProblem.error });

  let complaint = null;
  for (let attempt = 0; attempt < 5 && !complaint; attempt++) {
    try {
      complaint = await withTransaction(async (c) => {
        const ins = await c.query(
          `INSERT INTO complaints (tracking_id, user_id, user_name, user_email, title, description, category, district)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
          [generateTrackingId(), req.user.id, req.user.name || '', req.user.email || '',
            value.title, value.description, value.category, value.district]
        );
        await c.query(
          `INSERT INTO complaint_events (complaint_id, status, note, actor_id, actor_name)
           VALUES ($1, 'submitted', 'Complaint submitted', $2, $3)`,
          [ins.rows[0].id, req.user.id, req.user.name || '']
        );
        return ins.rows[0];
      });
    } catch (err) {
      if (err.code !== '23505') throw err; // tracking-id collision: retry with a new id
    }
  }
  if (!complaint) return res.status(500).json({ error: 'Could not generate a tracking ID, please retry' });

  notifyUser({
    userId: complaint.user_id, complaintId: complaint.id, trackingId: complaint.tracking_id,
    title: 'Complaint received', message: `Your complaint "${complaint.title}" was received. Tracking ID: ${complaint.tracking_id}.`,
  });
  const attached = await attachDocuments(req.user.id, value.attachmentIds, 'complaint', complaint.id);
  return res.status(201).json({
    complaint: toDto(complaint),
    ...(attached ? {} : { warning: 'Your complaint was saved, but its attachments could not be linked. You can re-upload them later.' }),
  });
}));

api.get('/', requireAuth, asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const where = [];
  const params = [];
  const add = (sql, val) => { params.push(val); where.push(sql.replace('?', `$${params.length}`)); };

  if (req.user.role !== 'admin') add('user_id = ?', req.user.id); // citizens only ever see their own
  if (STATUSES.includes(req.query.status)) add('status = ?', req.query.status);
  if (CATEGORIES.includes(req.query.category) || LEGACY_CATEGORIES.includes(req.query.category)) add('category = ?', req.query.category);
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const like = `%${req.query.q.trim().slice(0, 80).replace(/[%_\\]/g, '\\$&')}%`;
    params.push(like);
    const n = params.length;
    where.push(`(title ILIKE $${n} OR tracking_id ILIKE $${n} OR description ILIKE $${n})`);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = await query(`SELECT COUNT(*)::int AS n FROM complaints ${w}`, params);
  const rows = await query(
    `SELECT * FROM complaints ${w} ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  res.json({ items: rows.rows.map(toDto), total: total.rows[0].n, page, limit });
}));

api.get('/:id(\\d+)', requireAuth, asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM complaints WHERE id = $1', [Number(req.params.id)]);
  const c = r.rows[0];
  // 404 (not 403) for other people's complaints, so IDs can't be probed.
  if (!c || (req.user.role !== 'admin' && c.user_id !== req.user.id)) return res.status(404).json({ error: 'Complaint not found' });
  res.json({ complaint: { ...toDto(c), events: await loadEvents(c.id) } });
}));

api.patch('/:id(\\d+)/status', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { errors, value } = validateStatusUpdate(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const updated = await withTransaction(async (c) => {
    const r = await c.query(
      `UPDATE complaints SET status = $1, priority = COALESCE($2, priority), updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [value.status, value.priority, Number(req.params.id)]
    );
    if (!r.rows.length) return null;
    await c.query(
      `INSERT INTO complaint_events (complaint_id, status, note, actor_id, actor_name) VALUES ($1, $2, $3, $4, $5)`,
      [r.rows[0].id, value.status, value.note, req.user.id, req.user.name || 'Administrator']
    );
    return r.rows[0];
  });
  if (!updated) return res.status(404).json({ error: 'Complaint not found' });

  notifyUser({
    userId: updated.user_id, complaintId: updated.id, trackingId: updated.tracking_id,
    title: `Complaint ${STATUS_LABELS[updated.status]}`,
    message: `Your complaint ${updated.tracking_id} is now "${STATUS_LABELS[updated.status]}".${value.note ? ` Note: ${value.note}` : ''}`,
  });
  res.json({ complaint: { ...toDto(updated), events: await loadEvents(updated.id) } });
}));

// ---------------- internal API ----------------
const internal = express.Router();
internal.use(requireInternal);

internal.get('/stats', asyncHandler(async (req, res) => {
  const [byStatus, byCategory, totals] = await Promise.all([
    query('SELECT status, COUNT(*)::int AS count FROM complaints GROUP BY status'),
    query('SELECT category, COUNT(*)::int AS count FROM complaints GROUP BY category ORDER BY count DESC'),
    query(`SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS last7days
           FROM complaints`),
  ]);
  const statusCounts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  byStatus.rows.forEach((r) => { statusCounts[r.status] = r.count; });
  const { total, last7days } = totals.rows[0];
  res.json({
    total, last7days, byStatus: statusCounts, byCategory: byCategory.rows,
    resolutionRate: total ? Math.round((statusCounts.resolved / total) * 100) : 0,
  });
}));

module.exports = { api, internal };
