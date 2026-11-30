'use strict';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9+\-\s]{7,20}$/;
const ROLES = ['citizen', 'admin'];

const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validateRegister(body) {
  const b = body || {};
  const errors = [];
  const email = str(b.email).toLowerCase();
  const fullName = str(b.fullName);
  const password = typeof b.password === 'string' ? b.password : '';
  const phone = str(b.phone);
  const district = str(b.district);

  if (!EMAIL_RE.test(email) || email.length > 255) errors.push('A valid email address is required');
  if (fullName.length < 2 || fullName.length > 100) errors.push('Full name must be between 2 and 100 characters');
  if (password.length < 8 || password.length > 72) errors.push('Password must be between 8 and 72 characters');
  else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) errors.push('Password must contain at least one letter and one number');
  if (phone && !PHONE_RE.test(phone)) errors.push('Phone number format is invalid');
  if (district.length > 60) errors.push('District is too long');

  return { errors, value: { email, fullName, password, phone: phone || null, district: district || null } };
}

function validateLogin(body) {
  const b = body || {};
  const email = str(b.email).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const errors = [];
  if (!email) errors.push('Email is required');
  if (!password) errors.push('Password is required');
  return { errors, value: { email, password } };
}

const isValidRole = (r) => ROLES.includes(r);

module.exports = { validateRegister, validateLogin, isValidRole, ROLES };
