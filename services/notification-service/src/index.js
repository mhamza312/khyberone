'use strict';
const express = require('express');
const { query, waitForDb, pool } = require('./db');
const { notFound, errorHandler, requestLogger } = require('./middleware');
const { migrate } = require('./migrate');
const { api, internal } = require('./routes');

const SERVICE = 'notification-service';
const PORT = parseInt(process.env.PORT || '4004', 10);
let ready = false;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(requestLogger(SERVICE));

app.get('/health', (req, res) => res.json({ status: 'ok', service: SERVICE }));
app.get('/ready', async (req, res) => {
  if (!ready) return res.status(503).json({ status: 'starting', service: SERVICE });
  try { await query('SELECT 1'); return res.json({ status: 'ready', service: SERVICE }); }
  catch (_) { return res.status(503).json({ status: 'db-unavailable', service: SERVICE }); }
});

app.use('/api/notifications', api);
app.use('/internal', internal);
app.use(notFound);
app.use(errorHandler);

const server = app.listen(PORT, () => console.log(`[${SERVICE}] listening on :${PORT}`));

(async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
    await waitForDb();
    await migrate();
    ready = true;
    console.log(`[${SERVICE}] ready`);
  } catch (err) {
    console.error(`[${SERVICE}] startup failed:`, err.message);
    process.exit(1);
  }
})();

function shutdown(signal) {
  console.log(`[${SERVICE}] ${signal} received, shutting down`);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = { app };
