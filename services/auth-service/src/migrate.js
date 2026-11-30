'use strict';
const { runMigrations } = require('./db');
const { ensureAdmin } = require('./adminSetup');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen','admin')),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
`;

async function migrate(log = true) {
  await runMigrations(SCHEMA);
  if (log) console.log('[auth] schema ready');
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) {
    console.log('[auth] ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping admin seed (use scripts/create-admin.sh to create one)');
    return;
  }
  try {
    const outcome = await ensureAdmin({ email, password });
    if (outcome === 'created') console.log(`[auth] seeded administrator ${email}`);
  } catch (err) {
    // A weak/placeholder password must never become an administrator login; the service still starts.
    console.error(`[auth] administrator NOT seeded: ${err.message}. Fix ADMIN_PASSWORD or run scripts/create-admin.sh`);
  }
}

module.exports = { migrate, seedAdmin };
