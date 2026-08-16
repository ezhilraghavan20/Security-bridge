const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const ALGORITHM = 'HS256';

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, orgId: user.org_id, role: user.role, email: user.email },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_TTL || '15m', algorithm: ALGORITHM }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_TTL || '7d', algorithm: ALGORITHM }
  );
}

// Explicitly pinning the accepted algorithm(s) prevents algorithm-confusion
// attacks (e.g. a token crafted with "alg: none" or an unexpected algorithm
// being accepted). Never derive the algorithm from the token itself.
function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: [ALGORITHM] });
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: [ALGORITHM] });
}

// We store only a hash of the refresh token server-side, so a DB read
// never exposes a usable token.
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
};
