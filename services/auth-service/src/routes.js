'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('./db');
const { requireAuth, requireInternal, asyncHandler } = require('./middleware');
const { callService } = require('./http');
const { validateRegister, validateLogin, isValidRole } = require('./validators');

const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://user-service:4002';
// Used to keep login timing similar for unknown emails.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const signToken = (u) =>
  jwt.sign({ sub: String(u.id), email: u.email, role: u.role, name: u.full_name }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });

const publicUser = (u) => ({ id: u.id, email: u.email, fullName: u.full_name, role: u.role, createdAt: u.created_at });

// ---------------- public API: /api/auth ----------------
const api = express.Router();

api.post('/register', asyncHandler(async (req, res) => {
  const { errors, value } = validateRegister(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const hash = await bcrypt.hash(value.password, 10);
  let user;
  try {
    const r = await query(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, 'citizen') RETURNING *`,
      [value.email, hash, value.fullName]
    );
    user = r.rows[0];
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'An account with this email already exists' });
    throw err;
  }

  // Create the citizen profile in user-service. Roll back the account if that fails.
  try {
    await callService(USER_SERVICE_URL, '/internal/profiles', {
      method: 'POST',
      body: { userId: user.id, fullName: value.fullName, phone: value.phone, district: value.district },
    });
  } catch (err) {
    console.error('[auth] profile creation failed, rolling back user:', err.message);
    await query('DELETE FROM users WHERE id = $1', [user.id]);
    return res.status(502).json({ error: 'Registration could not be completed right now. Please try again.' });
  }

  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

api.post('/login', asyncHandler(async (req, res) => {
  const { errors, value } = validateLogin(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const r = await query('SELECT * FROM users WHERE email = $1', [value.email]);
  const user = r.rows[0];
  const ok = await bcrypt.compare(value.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok || !user.is_active) return res.status(401).json({ error: 'Invalid email or password' });

  return res.json({ token: signToken(user), user: publicUser(user) });
}));

// Staff sign-in. Only accounts that hold the admin role can use it; every other outcome is the same generic 401,
// so this endpoint cannot be used to discover which emails belong to administrators.
api.post('/admin/login', asyncHandler(async (req, res) => {
  const { errors, value } = validateLogin(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  const r = await query('SELECT * FROM users WHERE email = $1', [value.email]);
  const user = r.rows[0];
  const ok = await bcrypt.compare(value.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok || !user.is_active || user.role !== 'admin') return res.status(401).json({ error: 'Invalid administrator credentials' });
  return res.json({ token: signToken(user), user: publicUser(user) });
}));

api.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!r.rows.length || !r.rows[0].is_active) return res.status(401).json({ error: 'Account no longer exists' });
  return res.json({ user: publicUser(r.rows[0]) });
}));

// ---------------- internal API: /internal (service-to-service only) ----------------
const internal = express.Router();
internal.use(requireInternal);

internal.get('/users', asyncHandler(async (req, res) => {
  const r = await query('SELECT id, email, full_name, role, is_active, created_at FROM users ORDER BY id');
  res.json({ items: r.rows.map((u) => ({ ...publicUser(u), isActive: u.is_active })) });
}));

internal.patch('/users/:id/role', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const role = req.body && req.body.role;
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid user id' });
  if (!isValidRole(role)) return res.status(400).json({ error: 'Role must be "citizen" or "admin"' });
  const r = await query('UPDATE users SET role = $1 WHERE id = $2 RETURNING *', [role, id]);
  if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
  res.json({ user: publicUser(r.rows[0]) });
}));

module.exports = { api, internal };
