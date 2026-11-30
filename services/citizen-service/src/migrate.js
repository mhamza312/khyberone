'use strict';
const { runMigrations } = require('./db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS identities (
  id                 SERIAL PRIMARY KEY,
  user_id            INTEGER      NOT NULL UNIQUE,
  reference_no       VARCHAR(30)  NOT NULL UNIQUE,
  cnic               VARCHAR(13)  NOT NULL UNIQUE,
  full_name          VARCHAR(100) NOT NULL,
  father_name        VARCHAR(100) NOT NULL,
  date_of_birth      VARCHAR(10)  NOT NULL,
  gender             VARCHAR(10)  NOT NULL,
  marital_status     VARCHAR(20)  NOT NULL,
  address            VARCHAR(255) NOT NULL,
  district           VARCHAR(60)  NOT NULL,
  status             VARCHAR(10)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  citizenship_status VARCHAR(20)  NOT NULL DEFAULT 'not_registered' CHECK (citizenship_status IN ('not_registered','verified')),
  remarks            VARCHAR(500),
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_identities_status ON identities (status);

CREATE TABLE IF NOT EXISTS applications (
  id              SERIAL PRIMARY KEY,
  reference_no    VARCHAR(30)  NOT NULL UNIQUE,
  user_id         INTEGER      NOT NULL,
  applicant_name  VARCHAR(100) NOT NULL,
  applicant_email VARCHAR(255) NOT NULL,
  type            VARCHAR(40)  NOT NULL,
  form_data       JSONB        NOT NULL,
  status          VARCHAR(20)  NOT NULL DEFAULT 'submitted'
                  CHECK (status IN ('submitted','under_review','info_required','approved','rejected')),
  remarks         VARCHAR(500),
  certificate_no  VARCHAR(30)  UNIQUE,
  issued_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_applications_user   ON applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications (status);
CREATE INDEX IF NOT EXISTS idx_applications_type   ON applications (type);

CREATE TABLE IF NOT EXISTS application_events (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER      NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status         VARCHAR(20)  NOT NULL,
  note           VARCHAR(500),
  actor_id       INTEGER,
  actor_name     VARCHAR(100),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_events ON application_events (application_id, created_at);

CREATE TABLE IF NOT EXISTS family_members (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER      NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  relation      VARCHAR(20)  NOT NULL,
  date_of_birth VARCHAR(10)  NOT NULL,
  gender        VARCHAR(10)  NOT NULL,
  cnic          VARCHAR(13),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_family_user ON family_members (user_id);

-- Identity review audit trail (additive; safe on databases created by earlier versions)
ALTER TABLE identities ADD COLUMN IF NOT EXISTS reviewed_by   INTEGER;
ALTER TABLE identities ADD COLUMN IF NOT EXISTS reviewer_name VARCHAR(100);
ALTER TABLE identities ADD COLUMN IF NOT EXISTS reviewed_at   TIMESTAMPTZ;
`;

async function migrate() {
  await runMigrations(SCHEMA);
  console.log('[citizen] schema ready');
}

module.exports = { migrate };
