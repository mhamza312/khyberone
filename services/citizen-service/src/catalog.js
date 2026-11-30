'use strict';
// Single source of truth for citizen services: the frontend renders forms from this catalogue
// (GET /api/citizen/services) and the backend validates submissions against the very same definitions.
const crypto = require('crypto');

const GENDERS = ['Male', 'Female', 'Other'];
const MARITAL = ['Single', 'Married', 'Divorced', 'Widowed'];
const RELATIONS = ['Father', 'Mother', 'Spouse', 'Son', 'Daughter', 'Brother', 'Sister', 'Grandfather', 'Grandmother', 'Other'];
const APP_STATUSES = ['submitted', 'under_review', 'info_required', 'approved', 'rejected'];
const FINAL_STATUSES = ['approved', 'rejected'];
const ADMIN_STATUSES = ['under_review', 'info_required', 'approved', 'rejected'];

const options = (arr) => arr.map((v) => ({ value: v, label: v }));
const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

// ---------- field validation ----------
function isRealDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function validateField(def, raw, now = new Date()) {
  const v = str(raw);
  if (!v) return def.required === false ? { value: null } : { error: `${def.label} is required` };
  switch (def.type) {
    case 'text':
    case 'textarea': {
      const min = def.min || 1;
      const max = def.max || (def.type === 'text' ? 120 : 1000);
      if (v.length < min || v.length > max) return { error: `${def.label} must be between ${min} and ${max} characters` };
      return { value: v };
    }
    case 'date': {
      if (!isRealDate(v)) return { error: `${def.label} must be a valid date` };
      const t = Date.parse(`${v}T00:00:00Z`);
      const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      if (def.notFuture !== false && t > today) return { error: `${def.label} cannot be in the future` };
      if (t < Date.UTC(1900, 0, 1)) return { error: `${def.label} is too far in the past` };
      return { value: v };
    }
    case 'select':
      return def.options.some((o) => o.value === v) ? { value: v } : { error: `Please choose a valid ${def.label.toLowerCase()}` };
    case 'cnic': {
      const digits = v.replace(/[-\s]/g, '');
      return /^\d{13}$/.test(digits) ? { value: digits } : { error: `${def.label} must be a 13-digit CNIC number` };
    }
    case 'phone':
      return /^[0-9+\-\s]{7,20}$/.test(v) ? { value: v } : { error: `${def.label} format is invalid` };
    case 'number': {
      const n = Number(v);
      const min = def.min ?? 0; const max = def.max ?? 1000000;
      return Number.isInteger(n) && n >= min && n <= max ? { value: n } : { error: `${def.label} must be a whole number between ${min} and ${max}` };
    }
    default:
      return { error: `${def.label} is invalid` };
  }
}

function validateFields(fields, data, now) {
  const src = data && typeof data === 'object' ? data : {};
  const errors = [];
  const value = {};
  for (const def of fields) {
    const r = validateField(def, src[def.key], now);
    if (r.error) errors.push(r.error); else value[def.key] = r.value;
  }
  return { errors, value };
}

// ---------- identity ----------
const IDENTITY_FIELDS = [
  { key: 'cnic', label: 'CNIC number', type: 'cnic', help: '13 digits, with or without dashes' },
  { key: 'fullName', label: 'Full name', type: 'text', min: 2, max: 100 },
  { key: 'fatherName', label: "Father's name", type: 'text', min: 2, max: 100 },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  { key: 'gender', label: 'Gender', type: 'select', options: options(GENDERS) },
  { key: 'maritalStatus', label: 'Marital status', type: 'select', options: options(MARITAL) },
  { key: 'address', label: 'Permanent address', type: 'textarea', min: 5, max: 255 },
  { key: 'district', label: 'District', type: 'text', max: 60 },
];
const IDENTITY_COLUMNS = {
  cnic: 'cnic', fullName: 'full_name', fatherName: 'father_name', dateOfBirth: 'date_of_birth',
  gender: 'gender', maritalStatus: 'marital_status', address: 'address', district: 'district',
};
const IDENTITY_DEF = Object.fromEntries(IDENTITY_FIELDS.map((f) => [f.key, f]));
const CORRECTABLE = IDENTITY_FIELDS.filter((f) => f.key !== 'cnic');

const validateIdentity = (data, now) => validateFields(IDENTITY_FIELDS, data, now);

function validateCorrectionValue(field, newValue, now) {
  const def = CORRECTABLE.find((f) => f.key === field);
  if (!def) return { error: 'This field cannot be corrected online' };
  return validateField(def, newValue, now);
}

// ---------- family members ----------
const FAMILY_FIELDS = [
  { key: 'fullName', label: 'Full name', type: 'text', min: 2, max: 100 },
  { key: 'relation', label: 'Relation', type: 'select', options: options(RELATIONS) },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  { key: 'gender', label: 'Gender', type: 'select', options: options(GENDERS) },
  { key: 'cnic', label: 'CNIC / B-Form number', type: 'cnic', required: false },
];
const validateFamilyMember = (data, now) => validateFields(FAMILY_FIELDS, data, now);

// ---------- service catalogue ----------
// requires: 'identity' = a registered identity is needed, 'verified' = identity must be verified by an officer.
const SERVICES = [
  {
    type: 'citizenship_registration', category: 'Identity & Citizenship', title: 'Citizenship Registration & Verification',
    description: 'Apply to have your citizenship recorded and verified against your registered identity.',
    requires: 'identity', issuesCertificate: true, certificateTitle: 'Citizenship Verification Certificate',
    documentsHint: 'Attach a copy of your birth record or your parents\u2019 CNIC.',
    fields: [
      { key: 'basis', label: 'Basis of citizenship', type: 'select', options: options(['By birth', 'By descent', 'By marriage', 'By naturalization']) },
      { key: 'birthPlace', label: 'Place of birth', type: 'text', max: 100 },
      { key: 'fatherCnic', label: "Father's CNIC", type: 'cnic', required: false },
      { key: 'motherName', label: "Mother's name", type: 'text', min: 2, max: 100 },
      { key: 'yearsOfResidence', label: 'Years of residence in Pakistan', type: 'number', min: 0, max: 120 },
      { key: 'remarks', label: 'Additional information', type: 'textarea', required: false, max: 500 },
    ],
  },
  {
    type: 'identity_correction', category: 'Identity & Citizenship', title: 'Identity Information Update & Correction',
    description: 'Request a correction to details on your verified identity record (name, date of birth, address, etc.).',
    requires: 'verified', issuesCertificate: false,
    documentsHint: 'Attach evidence supporting the correction (for example a certificate or an old record).',
    fields: [
      { key: 'field', label: 'Detail to correct', type: 'select', options: CORRECTABLE.map((f) => ({ value: f.key, label: f.label })) },
      { key: 'newValue', label: 'Correct value', type: 'text', max: 255, help: 'For dates use the format YYYY-MM-DD' },
      { key: 'reason', label: 'Reason for correction', type: 'textarea', min: 10, max: 500 },
    ],
  },
  {
    type: 'birth_registration', category: 'Civil Registration', title: 'Birth Registration',
    description: 'Register the birth of a child and obtain a birth registration certificate.',
    requires: 'identity', issuesCertificate: true, certificateTitle: 'Birth Registration Certificate',
    documentsHint: 'Attach the hospital or midwife birth slip.',
    fields: [
      { key: 'childName', label: "Child's name", type: 'text', min: 2, max: 100 },
      { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
      { key: 'gender', label: 'Gender', type: 'select', options: options(GENDERS) },
      { key: 'placeOfBirth', label: 'Place of birth', type: 'text', max: 100 },
      { key: 'fatherName', label: "Father's name", type: 'text', min: 2, max: 100 },
      { key: 'fatherCnic', label: "Father's CNIC", type: 'cnic' },
      { key: 'motherName', label: "Mother's name", type: 'text', min: 2, max: 100 },
      { key: 'motherCnic', label: "Mother's CNIC", type: 'cnic', required: false },
    ],
  },
  {
    type: 'death_registration', category: 'Civil Registration', title: 'Death Registration',
    description: 'Register a death and obtain a death registration certificate.',
    requires: 'identity', issuesCertificate: true, certificateTitle: 'Death Registration Certificate',
    documentsHint: 'Attach the medical certificate or the burial/cremation record.',
    fields: [
      { key: 'deceasedName', label: "Deceased person's name", type: 'text', min: 2, max: 100 },
      { key: 'deceasedCnic', label: "Deceased person's CNIC", type: 'cnic', required: false },
      { key: 'dateOfDeath', label: 'Date of death', type: 'date' },
      { key: 'placeOfDeath', label: 'Place of death', type: 'text', max: 100 },
      { key: 'cause', label: 'Cause of death', type: 'select', options: options(['Natural causes', 'Illness', 'Accident', 'Other / unknown']) },
      { key: 'relation', label: 'Your relation to the deceased', type: 'text', max: 60 },
    ],
  },
  {
    type: 'marriage_registration', category: 'Civil Registration', title: 'Marriage Registration',
    description: 'Register a marriage and obtain a marriage registration certificate.',
    requires: 'identity', issuesCertificate: true, certificateTitle: 'Marriage Registration Certificate',
    documentsHint: 'Attach the Nikah Nama or marriage deed.',
    fields: [
      { key: 'husbandName', label: "Husband's name", type: 'text', min: 2, max: 100 },
      { key: 'husbandCnic', label: "Husband's CNIC", type: 'cnic' },
      { key: 'wifeName', label: "Wife's name", type: 'text', min: 2, max: 100 },
      { key: 'wifeCnic', label: "Wife's CNIC", type: 'cnic' },
      { key: 'dateOfMarriage', label: 'Date of marriage', type: 'date' },
      { key: 'placeOfMarriage', label: 'Place of marriage', type: 'text', max: 100 },
    ],
  },
  {
    type: 'family_registration', category: 'Civil Registration', title: 'Family Registration Certificate',
    description: 'Request an official family registration certificate based on the members in your family records.',
    requires: 'identity', issuesCertificate: true, certificateTitle: 'Family Registration Certificate',
    note: 'Add your family members under Family Records first; they are included in the certificate.',
    fields: [
      { key: 'headOfFamily', label: 'Head of family', type: 'text', min: 2, max: 100 },
      { key: 'address', label: 'Family address', type: 'textarea', min: 5, max: 255 },
      { key: 'remarks', label: 'Remarks', type: 'textarea', required: false, max: 500 },
    ],
  },
  {
    type: 'domicile_certificate', category: 'Certificates', title: 'Domicile Certificate',
    description: 'Certify that you are domiciled in a district of Khyber Pakhtunkhwa.',
    requires: 'verified', issuesCertificate: true, certificateTitle: 'Domicile Certificate',
    documentsHint: 'Attach a utility bill or property record showing your residence.',
    fields: [
      { key: 'district', label: 'District of domicile', type: 'text', max: 60 },
      { key: 'yearsOfResidence', label: 'Years of residence', type: 'number', min: 0, max: 120 },
      { key: 'address', label: 'Residential address', type: 'textarea', min: 5, max: 255 },
      { key: 'purpose', label: 'Purpose', type: 'text', max: 150 },
    ],
  },
  {
    type: 'residency_certificate', category: 'Certificates', title: 'Residency Certificate',
    description: 'Certify your current place of residence.',
    requires: 'verified', issuesCertificate: true, certificateTitle: 'Residency Certificate',
    documentsHint: 'Attach a utility bill or rent agreement.',
    fields: [
      { key: 'currentAddress', label: 'Current address', type: 'textarea', min: 5, max: 255 },
      { key: 'residingSince', label: 'Residing here since', type: 'date' },
      { key: 'purpose', label: 'Purpose', type: 'text', max: 150 },
    ],
  },
  {
    type: 'character_certificate', category: 'Certificates', title: 'Character Certificate',
    description: 'Request a character certificate for employment, education or travel.',
    requires: 'verified', issuesCertificate: true, certificateTitle: 'Character Certificate',
    fields: [
      { key: 'purpose', label: 'Purpose', type: 'select', options: options(['Employment', 'Education', 'Visa / travel', 'Other']) },
      { key: 'addressedTo', label: 'Organization it is addressed to', type: 'text', max: 150 },
      { key: 'remarks', label: 'Additional information', type: 'textarea', required: false, max: 500 },
    ],
  },
  {
    type: 'income_certificate', category: 'Certificates', title: 'Income Certificate',
    description: 'Obtain an income certificate for scholarships, fee concessions or welfare programmes.',
    requires: 'verified', issuesCertificate: true, certificateTitle: 'Income Certificate',
    documentsHint: 'Attach salary slips or a business/income declaration.',
    fields: [
      { key: 'occupation', label: 'Occupation', type: 'text', max: 100 },
      { key: 'monthlyIncome', label: 'Monthly income (PKR)', type: 'number', min: 0, max: 100000000 },
      { key: 'purpose', label: 'Purpose', type: 'text', max: 150 },
    ],
  },
  {
    type: 'document_request', category: 'Documentation', title: 'General Documentation Services',
    description: 'Request attested copies, affidavit attestation, a No Objection Certificate or a duplicate document.',
    requires: 'verified', issuesCertificate: false,
    fields: [
      { key: 'documentType', label: 'Service required', type: 'select', options: options([
        'Attested copy of identity record', 'Attested copy of an issued certificate', 'Affidavit attestation',
        'No Objection Certificate (NOC)', 'Duplicate of a previously issued document']) },
      { key: 'previousReference', label: 'Previous reference number', type: 'text', required: false, max: 30 },
      { key: 'purpose', label: 'Purpose', type: 'text', max: 150 },
      { key: 'delivery', label: 'Delivery', type: 'select', options: options(['Collect in person', 'Courier']) },
    ],
  },
];
const SERVICE_MAP = Object.fromEntries(SERVICES.map((s) => [s.type, s]));

const publicService = (s) => ({
  type: s.type, category: s.category, title: s.title, description: s.description, requires: s.requires,
  issuesCertificate: s.issuesCertificate, documentsHint: s.documentsHint || null, note: s.note || null, fields: s.fields,
});

// ---------- helpers ----------
function generateRef(prefix, date = new Date()) {
  return `${prefix}-${date.getFullYear()}-${crypto.randomInt(100000, 1000000)}`;
}
function maskName(name) {
  return String(name || '').split(/\s+/).filter(Boolean).map((w) => `${w[0]}***`).join(' ');
}
const maskCnic = (d) => (/^\d{13}$/.test(d || '') ? `${d.slice(0, 5)}-*******-${d.slice(12)}` : '');
const formatCnic = (d) => (/^\d{13}$/.test(d || '') ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : d || '');

// Human-readable rows for an application's submitted data.
function describeData(svc, data) {
  return svc.fields.map((f) => {
    let v = data ? data[f.key] : null;
    if (v === null || v === undefined || v === '') return { label: f.label, value: '-' };
    if (f.type === 'select') { const o = f.options.find((x) => x.value === v); v = o ? o.label : v; }
    if (f.type === 'cnic') v = formatCnic(v);
    return { label: f.label, value: String(v) };
  });
}

module.exports = {
  APP_STATUSES, FINAL_STATUSES, ADMIN_STATUSES, SERVICES, SERVICE_MAP, publicService,
  IDENTITY_FIELDS, IDENTITY_COLUMNS, IDENTITY_DEF, CORRECTABLE, FAMILY_FIELDS,
  validateField, validateFields, validateIdentity, validateCorrectionValue, validateFamilyMember,
  generateRef, maskName, formatCnic, maskCnic, describeData, isRealDate,
};
