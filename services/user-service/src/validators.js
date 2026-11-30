'use strict';
const PHONE_RE = /^[0-9+\-\s]{7,20}$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validateProfileUpdate(body) {
  const b = body || {};
  const errors = [];
  const fullName = str(b.fullName);
  const phone = str(b.phone);
  const district = str(b.district);
  const address = str(b.address);

  if (fullName.length < 2 || fullName.length > 100) errors.push('Full name must be between 2 and 100 characters');
  if (phone && !PHONE_RE.test(phone)) errors.push('Phone number format is invalid');
  if (district.length > 60) errors.push('District is too long');
  if (address.length > 255) errors.push('Address is too long');

  return { errors, value: { fullName, phone: phone || null, district: district || null, address: address || null } };
}

module.exports = { validateProfileUpdate };
