const express = require('express');
const db = require('../config/db');
const Organization = require('../models/Organization');
const { requireAuth, requireRole, enforcePasswordChange } = require('../middleware/auth');
const { parsePagination } = require('../utils/pagination');

const router = express.Router();
router.use(requireAuth);
router.use(enforcePasswordChange);

router.get('/', (req, res) => {
  res.json({ organizations: Organization.all() });
});

// Admin-only: read the audit trail for their own organization.
// Admins never see the partner org's audit log — that's the partner's own record.
router.get('/audit-log', requireRole('admin'), (req, res) => {
  const { limit, offset } = parsePagination(req.query, { defaultLimit: 100, maxLimit: 500 });

  const logs = db.prepare(`
    SELECT a.*, u.email AS user_email
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE a.org_id = ?
    ORDER BY a.created_at DESC
    LIMIT ? OFFSET ?
  `).all(req.user.orgId, limit, offset);

  const total = db.prepare('SELECT COUNT(*) AS count FROM audit_logs WHERE org_id = ?').get(req.user.orgId).count;

  res.json({ logs, total, limit, offset });
});

module.exports = router;
