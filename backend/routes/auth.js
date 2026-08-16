const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');

const db = require('../config/db');
const User = require('../models/User');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken } = require('../utils/tokens');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

// Stricter limiter on auth endpoints to blunt credential-stuffing / brute force.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
});

router.post(
  '/login',
  loginLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isString().isLength({ min: 8 }),
  ],
  validate,
  async (req, res) => {
    const { email, password } = req.body;
    const user = User.findByEmail(email);

    // Constant-shape response whether the user exists or not, to avoid
    // leaking which emails are registered.
    const genericError = () => res.status(401).json({ error: 'Invalid email or password' });

    if (!user) return genericError();

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      recordAudit({ userId: null, orgId: user.org_id, action: 'login_failed', targetType: 'user', targetId: user.id, ip: req.ip });
      return genericError();
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    db.prepare(`
      INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
      VALUES (?, ?, ?, datetime('now', '+7 days'))
    `).run(uuidv4(), user.id, hashToken(refreshToken));

    recordAudit({ userId: user.id, orgId: user.org_id, action: 'login_success', targetType: 'user', targetId: user.id, ip: req.ip });

    res.json({
      accessToken,
      refreshToken,
      user: User.toSafeJSON(user),
    });
  }
);

// Refresh tokens are single-use: each call to /refresh issues a brand new
// refresh token and immediately revokes the one that was presented
// ("rotation"). If a revoked token is ever presented again, that's a strong
// signal the token was stolen and reused by someone else after the
// legitimate client already rotated past it — so every session for that
// user is killed rather than just rejecting the one request.
router.post('/refresh', [body('refreshToken').isString()], validate, (req, res) => {
  const { refreshToken } = req.body;

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }

  const tokenHash = hashToken(refreshToken);
  const stored = db.prepare(`
    SELECT * FROM refresh_tokens WHERE user_id = ? AND token_hash = ?
  `).get(payload.sub, tokenHash);

  if (!stored) {
    return res.status(401).json({ error: 'Refresh token not recognized' });
  }

  if (stored.revoked) {
    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(payload.sub);
    recordAudit({ userId: payload.sub, orgId: null, action: 'refresh_token_reuse_detected', targetType: 'user', targetId: payload.sub, ip: req.ip });
    return res.status(401).json({ error: 'This refresh token has already been used. All sessions have been signed out for safety — please log in again.' });
  }

  const stillValid = db.prepare("SELECT 1 FROM refresh_tokens WHERE id = ? AND expires_at > datetime('now')").get(stored.id);
  if (!stillValid) {
    return res.status(401).json({ error: 'Refresh token expired' });
  }

  const user = User.findById(payload.sub);
  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'User no longer exists or is inactive' });
  }

  const accessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);

  const rotate = db.transaction(() => {
    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(stored.id);
    db.prepare(`
      INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
      VALUES (?, ?, ?, datetime('now', '+7 days'))
    `).run(uuidv4(), user.id, hashToken(newRefreshToken));
  });
  rotate();

  res.json({ accessToken, refreshToken: newRefreshToken });
});

router.post('/logout', requireAuth, (req, res) => {
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(req.user.sub);
  recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'logout', targetType: 'user', targetId: req.user.sub, ip: req.ip });
  res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => {
  const user = User.findById(req.user.sub);
  res.json({ user: User.toSafeJSON(user) });
});

module.exports = router;
