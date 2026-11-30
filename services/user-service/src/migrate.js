'use strict';
const { runMigrations } = require('./db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profiles (
  user_id    INTEGER PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL DEFAULT '',
  phone      VARCHAR(20),
  district   VARCHAR(60),
  address    VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

async function migrate() {
  await runMigrations(SCHEMA);
  console.log('[user] schema ready');
}

module.exports = { migrate };
