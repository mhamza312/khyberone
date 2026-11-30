'use strict';
const express = require('express');
const { query } = require('./db');
const { requireAuth, requireInternal, asyncHandler } = require('./middleware');
const { validateProfileUpdate } = require('./validators');

const toDto = (p) => ({
  userId: p.user_id, fullName: p.full_name, phone: p.phone, district: p.district, address: p.address,
  createdAt: p.created_at, updatedAt: p.updated_at,
});

// ---------------- public API: /api/users ----------------
const api = express.Router();

api.get('/me', requireAuth, asyncHandler(async (req, res) => {
  // Profile is created at registration; admins (seeded) get one lazily here.
  await query('INSERT INTO profiles (user_id, full_name) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING', [req.user.id, req.user.name || '']);
  const r = await query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
  res.json({ profile: toDto(r.rows[0]) });
}));

api.put('/me', requireAuth, asyncHandler(async (req, res) => {
  const { errors, value } = validateProfileUpdate(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  const r = await query(
    `INSERT INTO profiles (user_id, full_name, phone, district, address)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE
       SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, district = EXCLUDED.district,
           address = EXCLUDED.address, updated_at = NOW()
     RETURNING *`,
    [req.user.id, value.fullName, value.phone, value.district, value.address]
  );
  res.json({ profile: toDto(r.rows[0]) });
}));

// ---------------- internal API ----------------
const internal = express.Router();
internal.use(requireInternal);

internal.post('/profiles', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const userId = Number(b.userId);
  if (!Number.isInteger(userId) || userId < 1) return res.status(400).json({ error: 'userId is required' });
  const r = await query(
    `INSERT INTO profiles (user_id, full_name, phone, district) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, updated_at = NOW()
     RETURNING *`,
    [userId, String(b.fullName || '').slice(0, 100), b.phone || null, b.district || null]
  );
  res.status(201).json({ profile: toDto(r.rows[0]) });
}));

internal.get('/profiles', asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM profiles ORDER BY user_id LIMIT 1000');
  res.json({ items: r.rows.map(toDto) });
}));

module.exports = { api, internal };
