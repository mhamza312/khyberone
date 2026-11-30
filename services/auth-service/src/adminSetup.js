'use strict';
// Administrator account provisioning. Credentials only ever come from the environment / stdin, never from source code.
const bcrypt = require('bcryptjs');
const { query } = require('./db');
const { validateAdminPassword } = require('./adminPolicy');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Creates an admin, promotes an existing account, or (with resetPassword) replaces the password.
// Returns one of: 'created' | 'promoted' | 'password-reset' | 'exists'. Throws Error with a readable message on bad input.
async function ensureAdmin({ email, password, fullName = 'System Administrator', resetPassword = false }) {
  const mail = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(mail)) throw new Error('A valid administrator email is required');

  const found = await query('SELECT * FROM users WHERE email = $1', [mail]);
  const user = found.rows[0];

  if (!user) {
    const problem = validateAdminPassword(password);
    if (problem) throw new Error(problem);
    const hash = await bcrypt.hash(password, 10);
    const r = await query(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING RETURNING id`, [mail, hash, fullName]);
    return r.rows.length ? 'created' : 'exists'; // 'exists' = another replica created it first
  }

  let outcome = 'exists';
  if (user.role !== 'admin') {
    await query(`UPDATE users SET role = 'admin' WHERE id = $1`, [user.id]);
    outcome = 'promoted';
  }
  if (resetPassword) {
    const problem = validateAdminPassword(password);
    if (problem) throw new Error(problem);
    await query('UPDATE users SET password_hash = $1, is_active = TRUE WHERE id = $2', [await bcrypt.hash(password, 10), user.id]);
    outcome = 'password-reset';
  }
  return outcome;
}

module.exports = { validateAdminPassword, ensureAdmin };
