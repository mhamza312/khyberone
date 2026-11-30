'use strict';
const { runMigrations } = require('./db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER      NOT NULL,
  complaint_id INTEGER,
  tracking_id  VARCHAR(30),
  title        VARCHAR(150) NOT NULL,
  message      VARCHAR(1000) NOT NULL,
  is_read      BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at DESC);
`;

async function migrate() {
  await runMigrations(SCHEMA);
  console.log('[notification] schema ready');
}

module.exports = { migrate };
