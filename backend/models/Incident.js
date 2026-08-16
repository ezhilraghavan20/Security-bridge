const db = require('../config/db');

const Incident = {
  create({ id, title, description, severity, originOrgId, partnerOrgId, createdBy }) {
    db.prepare(`
      INSERT INTO incidents (id, title, description, severity, origin_org_id, partner_org_id, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, description, severity, originOrgId, partnerOrgId, createdBy);
    return Incident.findById(id);
  },
  findById(id) {
    return db.prepare('SELECT * FROM incidents WHERE id = ?').get(id);
  },
  /** A joint incident is visible to both the originating and partner org — never a third party. */
  visibleTo(orgId, { limit = 50, offset = 0 } = {}) {
    return db.prepare(`
      SELECT * FROM incidents
      WHERE origin_org_id = ? OR partner_org_id = ?
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `).all(orgId, orgId, limit, offset);
  },
  countVisibleTo(orgId) {
    return db.prepare(`
      SELECT COUNT(*) AS count FROM incidents WHERE origin_org_id = ? OR partner_org_id = ?
    `).get(orgId, orgId).count;
  },
  involvesOrg(incident, orgId) {
    return incident.origin_org_id === orgId || incident.partner_org_id === orgId;
  },
  updateStatus(id, status) {
    db.prepare('UPDATE incidents SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(status, id);
    return Incident.findById(id);
  },
};

module.exports = Incident;
