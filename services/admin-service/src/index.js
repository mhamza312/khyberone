'use strict';
const express = require('express');
const { notFound, errorHandler, requestLogger } = require('./middleware');
const { api } = require('./routes');

const SERVICE = 'admin-service';
const PORT = parseInt(process.env.PORT || '4005', 10);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(requestLogger(SERVICE));

// Stateless service: no database, so liveness and readiness are the same.
app.get('/health', (req, res) => res.json({ status: 'ok', service: SERVICE }));
app.get('/ready', (req, res) => res.json({ status: 'ready', service: SERVICE }));

app.use('/api/admin', api);
app.use(notFound);
app.use(errorHandler);

if (!process.env.JWT_SECRET) {
  console.error(`[${SERVICE}] JWT_SECRET is not set`);
  process.exit(1);
}
const server = app.listen(PORT, () => console.log(`[${SERVICE}] listening on :${PORT}`));

function shutdown(signal) {
  console.log(`[${SERVICE}] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = { app };
