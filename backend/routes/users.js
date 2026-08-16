const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { body, param } = require('express-validator');

const db = require('../config/db');
const User = require('../models/User');
const validate = require('../middleware/validate');
const { requireAuth, requireRole, enforcePasswordChange } = require('../middleware/auth');
const { parsePagination } = require('../utils/pagination');
const { recordAudit } = require('../utils/audit');
const { isStrongPassword, POLICY_DESCRIPTION } = require('../utils/passwordPolicy');

const router = express.Router();
router.use(requireAuth);
router.use(enforcePasswordChange);

/** Generates a random, human-typeable one-time password for new/reset accounts. */
function generateTempPassword() {
  // 16 hex chars from crypto-safe randomness, prefixed so it visibly reads
  // as a system-generated temp credential rather than a real password.
  return `Tmp-${crypto.randomBytes(8).toString('hex')}`;
}

// GET /api/users?limit=&offset= - list users in the caller's own org (admin only).
// Deliberately scoped to req.user.orgId — there is no way to list the partner
// org's users through this API; user directories are not part of the bridge.
router.get('/', requireRole('admin'), (req, res) => {
  const { limit, offset } = parsePagination(req.query);
  const users = User.listByOrg(req.user.orgId, { limit, offset }).map(User.toSafeJSON);
  res.json({ users, total: User.countByOrg(req.user.orgId), limit, offset });
});

// POST /api/users - admin creates a new user in their own org.
// Returns a one-time generated password; there is no email/SMTP integration
// in this reference build, so the admin is responsible for relaying it
// out-of-band. Swap this for an email-invite flow if you wire up a mailer.
router.post(
  '/',
  requireRole('admin'),
  [
    body('email').isEmail().normalizeEmail(),
    body('role').isIn(['admin', 'analyst']),
  ],
  validate,
  async (req, res) => {
    const { email, role } = req.body;

    if (User.emailExists(email)) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    let user = User.create({
      id: uuidv4(),
      orgId: req.user.orgId,
      email,
      passwordHash,
      role,
    });
    user = User.setForcePasswordChange(user.id, true);

    recordAudit({
      userId: req.user.sub,
      orgId: req.user.orgId,
      action: 'user_created',
      targetType: 'user',
      targetId: user.id,
      metadata: { email, role },
      ip: req.ip,
    });

    res.status(201).json({ user: User.toSafeJSON(user), tempPassword });
  }
);

router.patch(
  '/:id/deactivate',
  requireRole('admin'),
  [param('id').isUUID()],
  validate,
  (req, res) => {
    const target = User.findById(req.params.id);
    if (!target || target.org_id !== req.user.orgId) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (target.id === req.user.sub) {
      return res.status(400).json({ error: 'You cannot deactivate your own account' });
    }
    if (target.role === 'admin' && User.countAdminsInOrg(req.user.orgId) <= 1) {
      return res.status(400).json({ error: 'Cannot deactivate the last remaining admin for this organization' });
    }

    const updated = User.setActive(target.id, false);
    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(target.id);

    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'user_deactivated', targetType: 'user', targetId: target.id, ip: req.ip });
    res.json({ user: User.toSafeJSON(updated) });
  }
);

router.patch(
  '/:id/activate',
  requireRole('admin'),
  [param('id').isUUID()],
  validate,
  (req, res) => {
    const target = User.findById(req.params.id);
    if (!target || target.org_id !== req.user.orgId) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updated = User.setActive(target.id, true);
    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'user_activated', targetType: 'user', targetId: target.id, ip: req.ip });
    res.json({ user: User.toSafeJSON(updated) });
  }
);

// PATCH /api/users/:id/reset-password - admin-initiated reset.
// Issues a new one-time temp password and revokes the user's existing
// sessions, forcing them to re-authenticate with the new credential.
router.patch(
  '/:id/reset-password',
  requireRole('admin'),
  [param('id').isUUID()],
  validate,
  async (req, res) => {
    const target = User.findById(req.params.id);
    if (!target || target.org_id !== req.user.orgId) {
      return res.status(404).json({ error: 'User not found' });
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 12);
    User.setPasswordHash(target.id, passwordHash);
    User.setForcePasswordChange(target.id, true);
    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(target.id);

    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'user_password_reset_by_admin', targetType: 'user', targetId: target.id, ip: req.ip });
    res.json({ tempPassword });
  }
);

// PATCH /api/users/me/password - self-service password change.
// Requires the current password; revokes other sessions on success.
// Also clears force_password_change, since this is exactly the action that
// flag exists to require after an admin-issued temp password.
router.patch(
  '/me/password',
  [
    body('currentPassword').isString(),
    body('newPassword').isString().custom((value) => {
      if (!isStrongPassword(value)) throw new Error(POLICY_DESCRIPTION);
      return true;
    }),
  ],
  validate,
  async (req, res) => {
    const user = User.findById(req.user.sub);
    const ok = await bcrypt.compare(req.body.currentPassword, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Current password is incorrect' });

    if (req.body.newPassword === req.body.currentPassword) {
      return res.status(400).json({ error: 'New password must be different from the current password' });
    }

    const passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    User.setPasswordHash(user.id, passwordHash);
    User.setForcePasswordChange(user.id, false);
    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(user.id);

    recordAudit({ userId: user.id, orgId: user.org_id, action: 'user_password_changed_self', targetType: 'user', targetId: user.id, ip: req.ip });
    res.json({ success: true });
  }
);

module.exports = router;
