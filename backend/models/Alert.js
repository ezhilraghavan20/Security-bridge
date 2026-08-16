const db = require('../config/db');

const Alert = {
  create({ id, orgId, createdBy, title, description, severity, iocType, iocValue, shared }) {
    db.prepare(`
      INSERT INTO alerts (id, org_id, created_by, title, description, severity, ioc_type, ioc_value, shared)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, orgId, createdBy, title, description, severity, iocType || null, iocValue || null, shared ? 1 : 0);
    return Alert.findById(id);
  },
  findById(id) {
    return db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
  },
  /**
   * Returns every alert an org may see: its own (all of them) plus the
   * partner org's alerts that have been explicitly marked shared.
   */
  visibleTo(orgId, { limit = 50, offset = 0 } = {}) {
    return db.prepare(`
      SELECT * FROM alerts
      WHERE org_id = ? OR (shared = 1 AND org_id != ?)
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(orgId, orgId, limit, offset);
  },
  countVisibleTo(orgId) {
    return db.prepare(`
      SELECT COUNT(*) AS count FROM alerts WHERE org_id = ? OR (shared = 1 AND org_id != ?)
    `).get(orgId, orgId).count;
  },
  updateStatus(id, status) {
    db.prepare('UPDATE alerts SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(status, id);
    return Alert.findById(id);
  },
  setShared(id, shared) {
    db.prepare('UPDATE alerts SET shared = ?, updated_at = datetime(\'now\') WHERE id = ?').run(shared ? 1 : 0, id);
    return Alert.findById(id);
  },
};

module.exports = Alert;
