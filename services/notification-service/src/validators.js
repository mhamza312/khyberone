'use strict';

function validateNotification(body) {
  const b = body || {};
  const errors = [];
  const userId = Number(b.userId);
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const message = typeof b.message === 'string' ? b.message.trim() : '';
  const complaintId = b.complaintId === undefined || b.complaintId === null ? null : Number(b.complaintId);
  const trackingId = typeof b.trackingId === 'string' && b.trackingId ? b.trackingId.slice(0, 30) : null;

  if (!Number.isInteger(userId) || userId < 1) errors.push('userId is required');
  if (!title || title.length > 150) errors.push('title is required (max 150 characters)');
  if (!message || message.length > 1000) errors.push('message is required (max 1000 characters)');
  if (complaintId !== null && (!Number.isInteger(complaintId) || complaintId < 1)) errors.push('complaintId is invalid');

  return { errors, value: { userId, title, message, complaintId, trackingId } };
}

module.exports = { validateNotification };
