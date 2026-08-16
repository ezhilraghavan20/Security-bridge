const db = require('../config/db');

const User = {
  findByEmail(email) {
    return db.prepare('SELECT * FROM users WHERE email = ? AND is_active = 1').get(email);
  },
  /** Includes inactive accounts too — used for admin lookups where the target may be deactivated. */
  findById(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },
  emailExists(email) {
    const row = db.prepare('SELECT 1 FROM users WHERE email = ?').get(email);
    return !!row;
  },
  create({ id, orgId, email, passwordHash, role }) {
    db.prepare(`
      INSERT INTO users (id, org_id, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, orgId, email, passwordHash, role);
    return User.findById(id);
  },
  listByOrg(orgId, { limit = 50, offset = 0 } = {}) {
    return db.prepare(`
      SELECT id, org_id, email, role, is_active, created_at
      FROM users WHERE org_id = ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(orgId, limit, offset);
  },
  countByOrg(orgId) {
    return db.prepare('SELECT COUNT(*) AS count FROM users WHERE org_id = ?').get(orgId).count;
  },
  countAdminsInOrg(orgId) {
    return db.prepare(`
      SELECT COUNT(*) AS count FROM users WHERE org_id = ? AND role = 'admin' AND is_active = 1
    `).get(orgId).count;
  },
  setActive(id, isActive) {
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
    return User.findById(id);
  },
  setPasswordHash(id, passwordHash) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);
    return User.findById(id);
  },
  setForcePasswordChange(id, force) {
    db.prepare('UPDATE users SET force_password_change = ? WHERE id = ?').run(force ? 1 : 0, id);
    return User.findById(id);
  },
  toSafeJSON(user) {
    if (!user) return null;
    const { password_hash, ...safe } = user;
    return safe;
  },
};

module.exports = User;
