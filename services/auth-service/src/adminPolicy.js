'use strict';
// Pure password policy for administrator accounts (no dependencies, unit-testable).
const WEAK_RE = /change.?me|password|qwerty|admin123|letmein/i;

// Returns an error message, or null when the password is acceptable for an administrator.
function validateAdminPassword(pw) {
  const p = typeof pw === 'string' ? pw : '';
  if (p.length < 10) return 'Administrator password must be at least 10 characters';
  if (p.length > 72) return 'Administrator password must be at most 72 characters';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Administrator password must contain a letter and a number';
  if (WEAK_RE.test(p)) return 'Administrator password is too easy to guess (placeholder or common word)';
  return null;
}

module.exports = { validateAdminPassword };
