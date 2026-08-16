const db = require('../config/db');

const Organization = {
  all() {
    return db.prepare('SELECT id, name, created_at FROM organizations').all();
  },
  findById(id) {
    return db.prepare('SELECT id, name, created_at FROM organizations WHERE id = ?').get(id);
  },
  create({ id, name }) {
    db.prepare('INSERT INTO organizations (id, name) VALUES (?, ?)').run(id, name);
    return Organization.findById(id);
  },
  /** The "other" org relative to a given org — this platform is scoped to exactly two tenants. */
  partnerOf(orgId) {
    return db.prepare('SELECT id, name FROM organizations WHERE id != ? LIMIT 1').get(orgId);
  },
};

module.exports = Organization;
