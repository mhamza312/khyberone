'use strict';
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: Number(p.sub), email: p.email, role: p.role, name: p.name };
    return next();
  } catch (_) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to do this' });
    return next();
  };
}

// Service-to-service calls carry a shared secret. The gateway never exposes /internal/*.
function requireInternal(req, res, next) {
  const provided = Buffer.from(String(req.headers['x-internal-key'] || ''));
  const expected = Buffer.from(process.env.INTERNAL_API_KEY || '');
  if (!expected.length || provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  return next();
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  if (res.headersSent) return next(err);
  return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
}

function requestLogger(serviceName) {
  return (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/health' || req.path === '/ready') return;
      console.log(`[${serviceName}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`);
    });
    next();
  };
}

module.exports = { requireAuth, requireRole, requireInternal, asyncHandler, notFound, errorHandler, requestLogger };
