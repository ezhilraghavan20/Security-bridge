const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');

/**
 * Writes an append-only audit record. Never throws upstream — a logging
 * failure should never block or corrupt the business action it's recording.
 */
function recordAudit({ userId = null, orgId = null, action, targetType = null, targetId = null, metadata = null, ip = null }) {
  try {
    db.prepare(`
      INSERT INTO audit_logs (id, user_id, org_id, action, target_type, target_id, metadata, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      userId,
      orgId,
      action,
      targetType,
      targetId,
      metadata ? JSON.stringify(metadata) : null,
      ip
    );
  } catch (err) {
    // eslint-disable-next-line global-require
    require('./logger').error('Failed to write audit log', { error: err.message, action });
  }
}

module.exports = { recordAudit };
