'use strict';
const URLS = {
  auth: process.env.AUTH_SERVICE_URL || 'http://auth-service:4001',
  user: process.env.USER_SERVICE_URL || 'http://user-service:4002',
  complaint: process.env.COMPLAINT_SERVICE_URL || 'http://complaint-service:4003',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:4004',
  citizen: process.env.CITIZEN_SERVICE_URL || 'http://citizen-service:4006',
  document: process.env.DOCUMENT_SERVICE_URL || 'http://document-service:4007',
};

// Merge auth users with profile data (phone, district) by user id.
function mergeUsers(users, profiles) {
  const byId = new Map((profiles || []).map((p) => [p.userId, p]));
  return (users || []).map((u) => {
    const p = byId.get(u.id) || {};
    return { ...u, phone: p.phone || null, district: p.district || null };
  });
}

module.exports = { URLS, mergeUsers };
