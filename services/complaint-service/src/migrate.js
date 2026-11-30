'use strict';
const { runMigrations } = require('./db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS complaints (
  id          SERIAL PRIMARY KEY,
  tracking_id VARCHAR(30)   NOT NULL UNIQUE,
  user_id     INTEGER       NOT NULL,
  user_name   VARCHAR(100)  NOT NULL,
  user_email  VARCHAR(255)  NOT NULL,
  title       VARCHAR(150)  NOT NULL,
  description VARCHAR(2000) NOT NULL,
  category    VARCHAR(50)   NOT NULL,
  district    VARCHAR(60)   NOT NULL,
  status      VARCHAR(20)   NOT NULL DEFAULT 'submitted'
              CHECK (status IN ('submitted','under_review','in_progress','resolved','rejected')),
  priority    VARCHAR(10)   NOT NULL DEFAULT 'normal'
              CHECK (priority IN ('low','normal','high','urgent')),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_complaints_user   ON complaints (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);

CREATE TABLE IF NOT EXISTS complaint_events (
  id           SERIAL PRIMARY KEY,
  complaint_id INTEGER      NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  status       VARCHAR(20)  NOT NULL,
  note         VARCHAR(500),
  actor_id     INTEGER,
  actor_name   VARCHAR(100),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_events_complaint ON complaint_events (complaint_id, created_at);
`;

async function migrate() {
  await runMigrations(SCHEMA);
  console.log('[complaint] schema ready');
}

module.exports = { migrate };
