'use strict';
const crypto = require('crypto');

const CATEGORIES = [
  'Municipal & Sanitation', 'Electricity & Water Supply', 'Gas & Utility', 'Road & Infrastructure',
  'Public Health & Hospitals', 'Education & Schools', 'Law & Public Safety', 'Government Employee Misconduct',
  'Corruption & Administrative Issues', 'Land & Property Disputes', 'Transportation', 'Other General Complaints',
];
// Categories used by earlier versions: existing complaints keep them, and the admin filter still accepts them.
const LEGACY_CATEGORIES = [
  'Health', 'Education', 'Roads & Infrastructure', 'Water & Sanitation', 'Electricity', 'Police & Security', 'Corruption', 'Other',
];
const STATUSES = ['submitted', 'under_review', 'in_progress', 'resolved', 'rejected'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const STATUS_LABELS = {
  submitted: 'Submitted', under_review: 'Under Review', in_progress: 'In Progress',
  resolved: 'Resolved', rejected: 'Rejected',
};

const { parseAttachmentIds } = require('./documents');
const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validateComplaint(body) {
  const b = body || {};
  const errors = [];
  const title = str(b.title);
  const description = str(b.description);
  const category = str(b.category);
  const district = str(b.district);

  if (title.length < 5 || title.length > 150) errors.push('Title must be between 5 and 150 characters');
  if (description.length < 10 || description.length > 2000) errors.push('Description must be between 10 and 2000 characters');
  if (!CATEGORIES.includes(category)) errors.push('Please choose a valid category');
  if (!district || district.length > 60) errors.push('District is required');
  const att = parseAttachmentIds(b.attachmentIds);
  if (att.error) errors.push(att.error);

  return { errors, value: { title, description, category, district, attachmentIds: att.ids || [] } };
}

function validateStatusUpdate(body) {
  const b = body || {};
  const errors = [];
  const status = str(b.status);
  const note = str(b.note);
  const priority = b.priority === undefined || b.priority === '' ? null : str(b.priority);

  if (!STATUSES.includes(status)) errors.push('Invalid status');
  if (note.length > 500) errors.push('Note must be at most 500 characters');
  if (priority !== null && !PRIORITIES.includes(priority)) errors.push('Invalid priority');

  return { errors, value: { status, note: note || null, priority } };
}

function generateTrackingId(date = new Date()) {
  return `KP-${date.getFullYear()}-${crypto.randomInt(100000, 1000000)}`;
}

module.exports = {
  CATEGORIES, LEGACY_CATEGORIES, STATUSES, PRIORITIES, STATUS_LABELS,
  validateComplaint, validateStatusUpdate, generateTrackingId,
};
