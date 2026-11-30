'use strict';
const { runMigrations } = require('./db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS documents (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER      NOT NULL,
  owner_type   VARCHAR(20),
  owner_id     INTEGER,
  filename     VARCHAR(100) NOT NULL,
  content_type VARCHAR(50)  NOT NULL,
  size_bytes   INTEGER      NOT NULL,
  content      BYTEA        NOT NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_documents_user  ON documents (user_id);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents (owner_type, owner_id);
`;

async function migrate() {
  await runMigrations(SCHEMA);
  console.log('[document] schema ready');
}

module.exports = { migrate };
