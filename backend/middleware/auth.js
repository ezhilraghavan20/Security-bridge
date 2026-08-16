const { verifyAccessToken } = require('../utils/tokens');
const User = require('../models/User');

/** Requires a valid access token; attaches req.user = { sub, orgId, role, email } */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Restricts a route to specific roles, e.g. requireRole('admin') */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    return next();
  };
}

// Routes a user must still be able to reach even while force_password_change
// is set — otherwise they'd be locked out with no way to satisfy it.
const PASSWORD_CHANGE_EXEMPT_PATHS = new Set([
  '/api/auth/logout',
  '/api/auth/me',
  '/api/users/me/password',
]);

/**
 * Blocks API access (beyond a small allow-list) for users whose account is
 * flagged force_password_change — the state a user is left in immediately
 * after an admin creates their account or resets their password. This is
 * what actually makes that flag meaningful, rather than just a database
 * column nothing reads. Must run after requireAuth.
 */
function enforcePasswordChange(req, res, next) {
  if (!req.user) return next();

  // req.path is relative to wherever the router is mounted (e.g. inside
  // users.js, the password-change route is just "/me/password", not
  // "/api/users/me/password") — the exemption list uses full API paths, so
  // it must be compared against the full request URL, not req.path.
  const fullPath = req.originalUrl.split('?')[0];
  if (PASSWORD_CHANGE_EXEMPT_PATHS.has(fullPath)) return next();

  const user = User.findById(req.user.sub);
  if (user && user.force_password_change) {
    return res.status(403).json({
      error: 'Password change required before continuing.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
  }
  return next();
}

module.exports = { requireAuth, requireRole, enforcePasswordChange };
