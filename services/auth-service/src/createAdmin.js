'use strict';
// Command-line tool to create / promote an administrator or reset an administrator password.
//   docker compose exec -T -e ADMIN_EMAIL auth-service node src/createAdmin.js --password-stdin [--reset-password]
// The password is read from ADMIN_PASSWORD or (preferred) from stdin, so it never appears in a command line.
const { pool, waitForDb } = require('./db');
const { migrate } = require('./migrate');
const { ensureAdmin } = require('./adminSetup');

const readStdin = () => new Promise((resolve) => {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { data += c; });
  process.stdin.on('end', () => resolve(data.replace(/[\r\n]+$/, '')));
});

async function main(argv = process.argv.slice(2)) {
  const resetPassword = argv.includes('--reset-password');
  const email = process.env.ADMIN_EMAIL;
  const password = argv.includes('--password-stdin') ? await readStdin() : process.env.ADMIN_PASSWORD;
  await waitForDb(5, 1000);
  await migrate(false);
  const outcome = await ensureAdmin({ email, password, resetPassword });
  const msg = {
    created: `Administrator ${email} created.`,
    promoted: `Existing account ${email} promoted to administrator (password unchanged).`,
    'password-reset': `Password for administrator ${email} was reset.`,
    exists: `${email} is already an administrator (nothing changed; use --reset-password to change the password).`,
  }[outcome];
  console.log(msg);
}

if (require.main === module) {
  main().then(() => pool.end()).catch(async (err) => { console.error(`ERROR: ${err.message}`); await pool.end().catch(() => {}); process.exit(1); });
}

module.exports = { main };
