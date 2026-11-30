'use strict';
const express = require('express');
const { requireAuth, requireRole, asyncHandler } = require('./middleware');
const { callService } = require('./http');
const { URLS, mergeUsers } = require('./services');

const api = express.Router();
api.use(requireAuth, requireRole('admin'));

api.get('/dashboard', asyncHandler(async (req, res) => {
  const [stats, users, citizen] = await Promise.all([
    callService(URLS.complaint, '/internal/stats'),
    callService(URLS.auth, '/internal/users'),
    callService(URLS.citizen, '/internal/stats').catch(() => null), // dashboard still works if citizen-service is down
  ]);
  const citizens = users.items.filter((u) => u.role === 'citizen').length;
  res.json({ complaints: stats, applications: citizen, users: { total: users.items.length, citizens, admins: users.items.length - citizens } });
}));

api.get('/users', asyncHandler(async (req, res) => {
  const [users, profiles] = await Promise.all([
    callService(URLS.auth, '/internal/users'),
    callService(URLS.user, '/internal/profiles').catch(() => ({ items: [] })), // degrade gracefully
  ]);
  res.json({ items: mergeUsers(users.items, profiles.items) });
}));

api.patch('/users/:id(\\d+)/role', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'You cannot change your own role' });
  const result = await callService(URLS.auth, `/internal/users/${id}/role`, { method: 'PATCH', body: { role: req.body && req.body.role } });
  res.json(result);
}));

// Live availability of every backend service (used by the admin dashboard).
api.get('/system', asyncHandler(async (req, res) => {
  const checks = Object.entries(URLS).map(async ([name, url]) => {
    const started = Date.now();
    try {
      await callService(url, '/ready', { timeoutMs: 2000 });
      return { service: `${name}-service`, status: 'up', latencyMs: Date.now() - started };
    } catch (err) {
      return { service: `${name}-service`, status: 'down', latencyMs: null, error: err.message };
    }
  });
  const services = [{ service: 'admin-service', status: 'up', latencyMs: 0 }, ...(await Promise.all(checks))];
  res.json({ services, allUp: services.every((s) => s.status === 'up'), checkedAt: new Date().toISOString() });
}));

module.exports = { api };
