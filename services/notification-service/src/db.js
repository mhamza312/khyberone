'use strict';
const { Pool, Client } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  max: parseInt(process.env.DB_POOL_MAX || '10', 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});
pool.on('error', (err) => console.error('[db] idle client error:', err.message));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Creates the service database when the Postgres volume pre-dates it (init scripts only run on a fresh volume).
async function createDatabaseIfMissing() {
  const name = process.env.DB_NAME || '';
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error('Invalid DB_NAME');
  const admin = new Client({
    host: process.env.DB_HOST || 'localhost', port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: 'postgres',
  });
  await admin.connect();
  try {
    const r = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (!r.rows.length) {
      try { await admin.query(`CREATE DATABASE "${name}"`); console.log(`[db] created database ${name}`); }
      catch (err) { if (err.code !== '42P04') throw err; } // 42P04: another replica created it first
    }
  } finally {
    await admin.end();
  }
}

async function waitForDb(retries = 40, delayMs = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      console.log('[db] connected');
      return;
    } catch (err) {
      if (err.code === '3D000') { // database does not exist yet
        try { await createDatabaseIfMissing(); continue; } catch (e) { console.log(`[db] could not create database: ${e.message}`); }
      }
      console.log(`[db] waiting for database (${i}/${retries}): ${err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error('Database not reachable');
}

// Serialises schema creation across replicas that start at the same time.
async function runMigrations(sql) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(727001)');
    await client.query(sql);
  } finally {
    try { await client.query('SELECT pg_advisory_unlock(727001)'); } catch (_) { /* ignore */ }
    client.release();
  }
}

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query: (text, params) => pool.query(text, params), waitForDb, runMigrations, withTransaction };
