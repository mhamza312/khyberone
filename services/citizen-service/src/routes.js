'use strict';
const express = require('express');
const { query, withTransaction } = require('./db');
const { requireAuth, requireRole, requireInternal, asyncHandler } = require('./middleware');
const { callService } = require('./http');
const { parseAttachmentIds, verifyAttachments, attachDocuments } = require('./documents');
const C = require('./catalog');

const NOTIFICATION_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:4004';
const MAX_FAMILY_MEMBERS = 30;
const OPEN = ['submitted', 'under_review', 'info_required'];
const STATUS_LABELS = { submitted: 'Submitted', under_review: 'Under Review', info_required: 'More Information Required', approved: 'Approved', rejected: 'Rejected' };

// ---------- mappers ----------
const identityDto = (r) => ({
  id: r.id, userId: r.user_id, referenceNo: r.reference_no, cnic: r.cnic, fullName: r.full_name, fatherName: r.father_name,
  dateOfBirth: r.date_of_birth, gender: r.gender, maritalStatus: r.marital_status, address: r.address, district: r.district,
  status: r.status, citizenshipStatus: r.citizenship_status, remarks: r.remarks, reviewedAt: r.reviewed_at || null, createdAt: r.created_at, updatedAt: r.updated_at,
});
// Admin list view: deliberately minimal (masked CNIC, no address / father's name / date of birth).
const identityListDto = (r) => ({
  id: r.id, referenceNo: r.reference_no, fullName: r.full_name, cnicMasked: C.maskCnic(r.cnic), district: r.district,
  status: r.status, citizenshipStatus: r.citizenship_status, submittedAt: r.created_at, updatedAt: r.updated_at, reviewedAt: r.reviewed_at,
});
// Admin detail view: the full record, only when an officer opens one request to review it.
const identityAdminDto = (r) => ({ ...identityDto(r), reviewerName: r.reviewer_name || null, reviewedAt: r.reviewed_at || null });
const appDto = (r) => ({
  id: r.id, referenceNo: r.reference_no, userId: r.user_id, applicantName: r.applicant_name, applicantEmail: r.applicant_email,
  type: r.type, serviceTitle: (C.SERVICE_MAP[r.type] || {}).title || r.type, status: r.status, remarks: r.remarks,
  certificateNo: r.certificate_no, issuedAt: r.issued_at, createdAt: r.created_at, updatedAt: r.updated_at,
});
const eventDto = (e) => ({ id: e.id, status: e.status, note: e.note, actorName: e.actor_name, createdAt: e.created_at });
const familyDto = (m) => ({
  id: m.id, fullName: m.full_name, relation: m.relation, dateOfBirth: m.date_of_birth, gender: m.gender, cnic: m.cnic, createdAt: m.created_at,
});
const parseJson = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

// ---------- helpers ----------
function notifyUser({ userId, trackingId, title, message }) {
  callService(NOTIFICATION_URL, '/internal/notifications', { method: 'POST', body: { userId, trackingId, title, message }, timeoutMs: 3000 })
    .catch((err) => console.error('[citizen] notification failed:', err.message));
}
async function getIdentity(userId) {
  const r = await query('SELECT * FROM identities WHERE user_id = $1', [userId]);
  return r.rows[0] || null;
}
async function loadEvents(appId) {
  const r = await query('SELECT * FROM application_events WHERE application_id = $1 ORDER BY created_at, id', [appId]);
  return r.rows.map(eventDto);
}
// Retries a unit of work when a randomly generated reference collides with an existing one.
async function retryUnique(fn) {
  for (let i = 0; i < 5; i++) {
    try { return await fn(); } catch (err) { if (err.code !== '23505' || !/reference_no|certificate_no/.test(String(err.message)) || i === 4) throw err; }
  }
  return null;
}
const isUnique = (err, column) => err.code === '23505' && (!column || String(err.message).includes(column));
const idParam = (req) => Number(req.params.id);
const fail = (res, status, error, code) => res.status(status).json(code ? { error, code } : { error });

function identityGate(svc, identity) {
  if (svc.requires === 'none') return null;
  if (!identity) return { status: 409, code: 'IDENTITY_REQUIRED', error: 'Please register your citizen identity before applying for this service.' };
  if (svc.requires === 'verified' && identity.status !== 'verified') {
    return {
      status: 409, code: 'IDENTITY_NOT_VERIFIED',
      error: identity.status === 'rejected'
        ? 'Your identity registration was rejected. Please correct it and resubmit before applying for this service.'
        : 'Your identity registration is still awaiting verification by an officer.',
    };
  }
  return null;
}

async function listApplications(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const where = []; const params = [];
  const add = (sql, val) => { params.push(val); where.push(sql.replace('?', `$${params.length}`)); };
  if (req.user.role !== 'admin') add('user_id = ?', req.user.id);
  if (C.SERVICE_MAP[req.query.type]) add('type = ?', req.query.type);
  if (C.APP_STATUSES.includes(req.query.status)) add('status = ?', req.query.status);
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    params.push(`%${req.query.q.trim().slice(0, 80)}%`);
    const n = params.length;
    where.push(`(reference_no LIKE $${n} OR applicant_name LIKE $${n})`);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) AS n FROM applications ${w}`, params);
  const rows = await query(`SELECT * FROM applications ${w} ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, limit, (page - 1) * limit]);
  res.json({ items: rows.rows.map(appDto), total: Number(total.rows[0].n), page, limit });
}

async function loadApplicationFor(req, res) {
  const r = await query('SELECT * FROM applications WHERE id = $1', [idParam(req)]);
  const a = r.rows[0];
  // 404 (not 403) for other people's applications so ids cannot be probed.
  if (!a || (req.user.role !== 'admin' && a.user_id !== req.user.id)) { fail(res, 404, 'Application not found'); return null; }
  return a;
}

// ======================= public + citizen API: /api/citizen =======================
const api = express.Router();

api.get('/services', (req, res) => res.json({ items: C.SERVICES.map(C.publicService), identityFields: C.IDENTITY_FIELDS, familyFields: C.FAMILY_FIELDS }));

// Public status/certificate verification: limited fields, no personal data.
api.get('/track/:ref', asyncHandler(async (req, res) => {
  const ref = String(req.params.ref || '').trim().toUpperCase().slice(0, 30);
  const r = await query('SELECT * FROM applications WHERE reference_no = $1 OR certificate_no = $1', [ref]);
  if (!r.rows.length) return fail(res, 404, 'No application or certificate found with that number');
  const a = r.rows[0];
  const events = (await loadEvents(a.id)).map((e) => ({ status: e.status, createdAt: e.createdAt }));
  res.json({
    application: {
      referenceNo: a.reference_no, serviceTitle: appDto(a).serviceTitle, status: a.status, createdAt: a.created_at, updatedAt: a.updated_at,
      holder: C.maskName(a.applicant_name), events,
      certificate: a.certificate_no ? { certificateNo: a.certificate_no, issuedAt: a.issued_at, valid: a.status === 'approved' } : null,
    },
  });
}));

// ---- identity ----
api.get('/identity', requireAuth, asyncHandler(async (req, res) => {
  const identity = await getIdentity(req.user.id);
  let citizenshipApplication = null;
  if (identity) {
    const r = await query(`SELECT * FROM applications WHERE user_id = $1 AND type = 'citizenship_registration' ORDER BY created_at DESC, id DESC LIMIT 1`, [req.user.id]);
    if (r.rows[0]) citizenshipApplication = { id: r.rows[0].id, referenceNo: r.rows[0].reference_no, status: r.rows[0].status };
  }
  res.json({ identity: identity ? identityDto(identity) : null, citizenshipApplication });
}));

api.post('/identity', requireAuth, asyncHandler(async (req, res) => {
  const { errors, value } = C.validateIdentity(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  if (await getIdentity(req.user.id)) return fail(res, 409, 'You have already registered your identity. You can update it instead.');
  let row;
  try {
    row = await retryUnique(async () => {
      const r = await query(
        `INSERT INTO identities (user_id, reference_no, cnic, full_name, father_name, date_of_birth, gender, marital_status, address, district)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [req.user.id, C.generateRef('ID'), value.cnic, value.fullName, value.fatherName, value.dateOfBirth, value.gender, value.maritalStatus, value.address, value.district]);
      return r.rows[0];
    });
  } catch (err) {
    if (isUnique(err, 'cnic')) return fail(res, 409, 'This CNIC number is already registered to another account.');
    if (isUnique(err, 'user_id')) return fail(res, 409, 'You have already registered your identity.');
    throw err;
  }
  notifyUser({ userId: req.user.id, trackingId: row.reference_no, title: 'Identity registration received', message: `Your identity registration ${row.reference_no} was received and is awaiting verification.` });
  res.status(201).json({ identity: identityDto(row) });
}));

// Pending/rejected identities can be edited and resubmitted; verified ones change only through a correction application.
api.put('/identity', requireAuth, asyncHandler(async (req, res) => {
  const current = await getIdentity(req.user.id);
  if (!current) return fail(res, 404, 'Register your identity first.', 'IDENTITY_REQUIRED');
  if (current.status === 'verified') return fail(res, 403, 'A verified identity cannot be edited directly. Submit an "Identity Information Update & Correction" application instead.');
  const { errors, value } = C.validateIdentity(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  try {
    const r = await query(
      `UPDATE identities SET cnic = $1, full_name = $2, father_name = $3, date_of_birth = $4, gender = $5, marital_status = $6,
              address = $7, district = $8, status = 'pending', remarks = NULL, reviewed_by = NULL, reviewer_name = NULL, reviewed_at = NULL, updated_at = NOW()
       WHERE user_id = $9 RETURNING *`,
      [value.cnic, value.fullName, value.fatherName, value.dateOfBirth, value.gender, value.maritalStatus, value.address, value.district, req.user.id]);
    res.json({ identity: identityDto(r.rows[0]) });
  } catch (err) {
    if (isUnique(err, 'cnic')) return fail(res, 409, 'This CNIC number is already registered to another account.');
    throw err;
  }
}));

// ---- applications ----
api.post('/applications', requireAuth, asyncHandler(async (req, res) => {
  const body = req.body || {};
  const svc = C.SERVICE_MAP[body.type];
  if (!svc) return fail(res, 400, 'Unknown service type');

  const identity = await getIdentity(req.user.id);
  const gate = identityGate(svc, identity);
  if (gate) return fail(res, gate.status, gate.error, gate.code);

  const { errors, value: data } = C.validateFields(svc.fields, body.data);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  if (svc.type === 'citizenship_registration') {
    if (identity.citizenship_status === 'verified') return fail(res, 409, 'Your citizenship is already verified.');
    const open = await query(`SELECT id FROM applications WHERE user_id = $1 AND type = 'citizenship_registration' AND status IN ('submitted','under_review','info_required')`, [req.user.id]);
    if (open.rows.length) return fail(res, 409, 'You already have a citizenship application in progress.');
  }
  if (svc.type === 'identity_correction') {
    const check = C.validateCorrectionValue(data.field, data.newValue);
    if (check.error) return res.status(400).json({ error: check.error });
    data.newValue = check.value;
    const currentValue = identity[C.IDENTITY_COLUMNS[data.field]];
    if (String(currentValue) === String(check.value)) return fail(res, 400, 'The new value is the same as your current record.');
  }
  if (svc.type === 'family_registration') {
    const m = await query('SELECT * FROM family_members WHERE user_id = $1 ORDER BY id', [req.user.id]);
    if (!m.rows.length) return fail(res, 409, 'Add at least one family member under Family Records before applying.', 'FAMILY_REQUIRED');
    data.members = m.rows.map((x) => ({ fullName: x.full_name, relation: x.relation, dateOfBirth: x.date_of_birth, gender: x.gender }));
  }

  const att = parseAttachmentIds(body.attachmentIds);
  if (att.error) return fail(res, 400, att.error);
  const problem = await verifyAttachments(req.user.id, att.ids);
  if (problem) return fail(res, problem.status, problem.error);

  const app = await retryUnique(() => withTransaction(async (c) => {
    const ins = await c.query(
      `INSERT INTO applications (reference_no, user_id, applicant_name, applicant_email, type, form_data)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [C.generateRef('APP'), req.user.id, identity ? identity.full_name : (req.user.name || ''), req.user.email || '', svc.type, JSON.stringify(data)]);
    await c.query(
      `INSERT INTO application_events (application_id, status, note, actor_id, actor_name) VALUES ($1, 'submitted', 'Application submitted', $2, $3)`,
      [ins.rows[0].id, req.user.id, req.user.name || '']);
    return ins.rows[0];
  }));

  const attached = await attachDocuments(req.user.id, att.ids, 'application', app.id);
  notifyUser({ userId: req.user.id, trackingId: app.reference_no, title: 'Application received', message: `Your ${svc.title} application was received. Reference number: ${app.reference_no}.` });
  res.status(201).json({
    application: appDto(app),
    ...(attached ? {} : { warning: 'Your application was saved, but its attachments could not be linked.' }),
  });
}));

api.get('/applications', requireAuth, asyncHandler(listApplications));

api.get('/applications/:id(\\d+)', requireAuth, asyncHandler(async (req, res) => {
  const a = await loadApplicationFor(req, res); if (!a) return;
  const svc = C.SERVICE_MAP[a.type];
  const data = parseJson(a.form_data);
  res.json({
    application: {
      ...appDto(a), details: svc ? C.describeData(svc, data) : [], members: data.members || null,
      issuesCertificate: Boolean(svc && svc.issuesCertificate), events: await loadEvents(a.id),
    },
  });
}));

// Citizen answers an "information required" request; the application returns to review.
api.post('/applications/:id(\\d+)/respond', requireAuth, asyncHandler(async (req, res) => {
  const a = await loadApplicationFor(req, res); if (!a) return;
  if (a.user_id !== req.user.id) return fail(res, 403, 'Only the applicant can respond');
  if (a.status !== 'info_required') return fail(res, 409, 'This application is not waiting for more information.');
  const message = typeof (req.body || {}).message === 'string' ? req.body.message.trim() : '';
  if (message.length < 5 || message.length > 500) return fail(res, 400, 'Your response must be between 5 and 500 characters');
  const att = parseAttachmentIds(req.body.attachmentIds);
  if (att.error) return fail(res, 400, att.error);
  const problem = await verifyAttachments(req.user.id, att.ids);
  if (problem) return fail(res, problem.status, problem.error);

  await withTransaction(async (c) => {
    await c.query(`UPDATE applications SET status = 'under_review', updated_at = NOW() WHERE id = $1`, [a.id]);
    await c.query(`INSERT INTO application_events (application_id, status, note, actor_id, actor_name) VALUES ($1, 'under_review', $2, $3, $4)`, [a.id, message, req.user.id, req.user.name || '']);
  });
  await attachDocuments(req.user.id, att.ids, 'application', a.id);
  const r = await query('SELECT * FROM applications WHERE id = $1', [a.id]);
  res.json({ application: { ...appDto(r.rows[0]), events: await loadEvents(a.id) } });
}));

api.patch('/applications/:id(\\d+)/status', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const status = typeof (req.body || {}).status === 'string' ? req.body.status.trim() : '';
  const remarks = typeof req.body.remarks === 'string' ? req.body.remarks.trim() : '';
  if (!C.ADMIN_STATUSES.includes(status)) return fail(res, 400, 'Invalid status');
  if (remarks.length > 500) return fail(res, 400, 'Remarks must be at most 500 characters');
  if ((status === 'rejected' || status === 'info_required') && remarks.length < 5) return fail(res, 400, 'Please explain the reason or what is required (at least 5 characters).');

  const existing = await query('SELECT * FROM applications WHERE id = $1', [idParam(req)]);
  const a = existing.rows[0];
  if (!a) return fail(res, 404, 'Application not found');
  if (C.FINAL_STATUSES.includes(a.status)) return fail(res, 409, `This application is already ${a.status} and can no longer be changed.`);
  const svc = C.SERVICE_MAP[a.type];
  const data = parseJson(a.form_data);

  // Validate the identity correction BEFORE approving, so a bad value cannot be half-applied.
  let correction = null;
  if (status === 'approved' && a.type === 'identity_correction') {
    const check = C.validateCorrectionValue(data.field, data.newValue);
    if (check.error) return fail(res, 400, `Cannot apply the correction: ${check.error}`);
    correction = { column: C.IDENTITY_COLUMNS[data.field], value: check.value };
  }

  let updated;
  try {
    updated = await retryUnique(() => withTransaction(async (c) => {
      const issue = status === 'approved' && svc && svc.issuesCertificate;
      const r = await c.query(
        `UPDATE applications SET status = $1, remarks = $2, certificate_no = COALESCE($3, certificate_no),
                issued_at = COALESCE($4, issued_at), updated_at = NOW()
         WHERE id = $5 AND status NOT IN ('approved','rejected') RETURNING *`,
        [status, remarks || null, issue ? C.generateRef('CERT') : null, issue ? new Date().toISOString() : null, a.id]);
      if (!r.rows.length) return null;
      await c.query(`INSERT INTO application_events (application_id, status, note, actor_id, actor_name) VALUES ($1, $2, $3, $4, $5)`,
        [a.id, status, remarks || null, req.user.id, req.user.name || 'Administrator']);
      if (status === 'approved' && a.type === 'citizenship_registration') {
        await c.query(`UPDATE identities SET citizenship_status = 'verified', updated_at = NOW() WHERE user_id = $1`, [a.user_id]);
      }
      if (correction) {
        // column comes from a fixed whitelist (IDENTITY_COLUMNS), never from user input
        await c.query(`UPDATE identities SET ${correction.column} = $1, updated_at = NOW() WHERE user_id = $2`, [correction.value, a.user_id]);
      }
      return r.rows[0];
    }));
  } catch (err) {
    if (isUnique(err, 'cnic')) return fail(res, 409, 'The corrected value conflicts with an existing record.');
    throw err;
  }
  if (!updated) return fail(res, 409, 'This application was already finalised.');

  notifyUser({
    userId: updated.user_id, trackingId: updated.reference_no, title: `Application ${STATUS_LABELS[status]}`,
    message: `Your ${svc ? svc.title : 'application'} (${updated.reference_no}) is now "${STATUS_LABELS[status]}".${remarks ? ` Note: ${remarks}` : ''}${updated.certificate_no ? ` Certificate no: ${updated.certificate_no}.` : ''}`,
  });
  res.json({ application: { ...appDto(updated), events: await loadEvents(updated.id) } });
}));

api.get('/applications/:id(\\d+)/certificate', requireAuth, asyncHandler(async (req, res) => {
  const a = await loadApplicationFor(req, res); if (!a) return;
  if (a.status !== 'approved' || !a.certificate_no) return fail(res, 409, 'No certificate has been issued for this application.');
  const svc = C.SERVICE_MAP[a.type];
  const idn = await getIdentity(a.user_id);
  const data = parseJson(a.form_data);
  res.json({
    certificate: {
      certificateNo: a.certificate_no, title: svc.certificateTitle || svc.title, issuedAt: a.issued_at, referenceNo: a.reference_no,
      holder: idn ? { fullName: idn.full_name, fatherName: idn.father_name, cnic: C.formatCnic(idn.cnic), district: idn.district } : { fullName: a.applicant_name },
      details: C.describeData(svc, data), members: data.members || null,
    },
  });
}));

// ---- family records ----
async function requireIdentity(req, res) {
  const idn = await getIdentity(req.user.id);
  if (!idn) { fail(res, 409, 'Please register your citizen identity before managing family records.', 'IDENTITY_REQUIRED'); return null; }
  return idn;
}

api.get('/family', requireAuth, asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM family_members WHERE user_id = $1 ORDER BY id', [req.user.id]);
  res.json({ items: r.rows.map(familyDto) });
}));

api.post('/family', requireAuth, asyncHandler(async (req, res) => {
  if (!(await requireIdentity(req, res))) return;
  const { errors, value } = C.validateFamilyMember(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  const count = await query('SELECT COUNT(*) AS n FROM family_members WHERE user_id = $1', [req.user.id]);
  if (Number(count.rows[0].n) >= MAX_FAMILY_MEMBERS) return fail(res, 409, `You can record at most ${MAX_FAMILY_MEMBERS} family members.`);
  const r = await query(
    `INSERT INTO family_members (user_id, full_name, relation, date_of_birth, gender, cnic) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [req.user.id, value.fullName, value.relation, value.dateOfBirth, value.gender, value.cnic]);
  res.status(201).json({ member: familyDto(r.rows[0]) });
}));

api.put('/family/:id(\\d+)', requireAuth, asyncHandler(async (req, res) => {
  const { errors, value } = C.validateFamilyMember(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });
  const r = await query(
    `UPDATE family_members SET full_name = $1, relation = $2, date_of_birth = $3, gender = $4, cnic = $5, updated_at = NOW()
     WHERE id = $6 AND user_id = $7 RETURNING *`,
    [value.fullName, value.relation, value.dateOfBirth, value.gender, value.cnic, idParam(req), req.user.id]);
  if (!r.rows.length) return fail(res, 404, 'Family member not found');
  res.json({ member: familyDto(r.rows[0]) });
}));

api.delete('/family/:id(\\d+)', requireAuth, asyncHandler(async (req, res) => {
  const r = await query('DELETE FROM family_members WHERE id = $1 AND user_id = $2 RETURNING id', [idParam(req), req.user.id]);
  if (!r.rows.length) return fail(res, 404, 'Family member not found');
  res.json({ ok: true });
}));

// ---- admin: identity verification ----
api.get('/admin/identities', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const where = []; const params = [];
  if (['pending', 'verified', 'rejected'].includes(req.query.status)) { params.push(req.query.status); where.push(`status = $${params.length}`); }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    params.push(`%${req.query.q.trim().slice(0, 80)}%`);
    const n = params.length;
    where.push(`(full_name LIKE $${n} OR cnic LIKE $${n} OR reference_no LIKE $${n})`);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) AS n FROM identities ${w}`, params);
  const rows = await query(`SELECT * FROM identities ${w} ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, limit, (page - 1) * limit]);
  res.json({ items: rows.rows.map(identityListDto), total: Number(total.rows[0].n), page, limit });
}));

api.get('/admin/identities/:id(\\d+)', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM identities WHERE id = $1', [idParam(req)]);
  if (!r.rows.length) return fail(res, 404, 'Identity record not found');
  res.json({ identity: identityAdminDto(r.rows[0]) });
}));

api.patch('/admin/identities/:id(\\d+)/status', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const status = (req.body || {}).status;
  const remarks = typeof req.body.remarks === 'string' ? req.body.remarks.trim() : '';
  if (!['verified', 'rejected'].includes(status)) return fail(res, 400, 'Status must be "verified" or "rejected"');
  if (remarks.length > 500) return fail(res, 400, 'The note must be at most 500 characters');

  const found = await query('SELECT * FROM identities WHERE id = $1', [idParam(req)]);
  const current = found.rows[0];
  if (!current) return fail(res, 404, 'Identity record not found');
  if (current.user_id === req.user.id) return fail(res, 403, 'You cannot review your own identity record.');
  if (current.status !== 'pending') return fail(res, 409, `This identity request was already ${current.status === 'verified' ? 'approved' : current.status}.`);

  // The status guard in the WHERE clause makes the decision atomic: two officers cannot both decide the same request.
  const r = await query(
    `UPDATE identities SET status = $1, remarks = $2, reviewed_by = $3, reviewer_name = $4, reviewed_at = NOW(), updated_at = NOW()
     WHERE id = $5 AND status = 'pending' RETURNING *`,
    [status, remarks || null, req.user.id, req.user.name || 'Officer', current.id]);
  if (!r.rows.length) return fail(res, 409, 'This identity request was just decided by another officer.');

  notifyUser({
    userId: r.rows[0].user_id, trackingId: r.rows[0].reference_no,
    title: status === 'verified' ? 'Identity verified' : 'Identity registration rejected',
    message: status === 'verified'
      ? 'Your citizen identity has been verified. You can now apply for certificates and other services.'
      : `Your identity registration was rejected. ${remarks ? `Reason: ${remarks}` : 'No reason was provided.'} You can correct your details and resubmit.`,
  });
  res.json({ identity: identityAdminDto(r.rows[0]) });
}));

// ======================= internal API =======================
const internal = express.Router();
internal.use(requireInternal);

internal.get('/stats', asyncHandler(async (req, res) => {
  const [byStatus, byType, idn, totals] = await Promise.all([
    query('SELECT status, COUNT(*) AS count FROM applications GROUP BY status'),
    query('SELECT type, COUNT(*) AS count FROM applications GROUP BY type ORDER BY count DESC'),
    query('SELECT status, COUNT(*) AS count FROM identities GROUP BY status'),
    query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days') AS last7days FROM applications`),
  ]);
  const toMap = (rows, keys) => { const m = Object.fromEntries(keys.map((k) => [k, 0])); rows.forEach((r) => { m[r.status] = Number(r.count); }); return m; };
  res.json({
    total: Number(totals.rows[0].total), last7days: Number(totals.rows[0].last7days),
    byStatus: toMap(byStatus.rows, C.APP_STATUSES),
    byType: byType.rows.map((r) => ({ type: r.type, title: (C.SERVICE_MAP[r.type] || {}).title || r.type, count: Number(r.count) })),
    identities: toMap(idn.rows, ['pending', 'verified', 'rejected']),
  });
}));

module.exports = { api, internal };
