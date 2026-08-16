const db = require('../config/db');

const Message = {
  create({ id, incidentId, senderId, orgId, content }) {
    db.prepare(`
      INSERT INTO messages (id, incident_id, sender_id, org_id, content)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, incidentId, senderId, orgId, content);
    return Message.findById(id);
  },
  findById(id) {
    return db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
  },
  forIncident(incidentId) {
    return db.prepare(`
      SELECT m.*, u.email AS sender_email, o.name AS org_name
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      JOIN organizations o ON o.id = m.org_id
      WHERE m.incident_id = ?
      ORDER BY m.created_at ASC
    `).all(incidentId);
  },
};

module.exports = Message;
