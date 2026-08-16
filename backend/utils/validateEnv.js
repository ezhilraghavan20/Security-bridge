const logger = require('./logger');

const PLACEHOLDER_VALUES = new Set([
  '',
  'replace_me_with_a_long_random_value',
  'replace_me_with_a_different_long_random_value',
  'changeme',
  'secret',
]);

const MIN_SECRET_LENGTH = 32;

/**
 * Fails fast at boot if the process is misconfigured in a way that would
 * otherwise silently weaken security (a missing/placeholder/short JWT
 * secret, for example, is far better caught at startup than discovered
 * later as a signing failure or, worse, a guessable token).
 */
function validateEnv() {
  const errors = [];

  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = process.env[key] || '';
    if (PLACEHOLDER_VALUES.has(value.toLowerCase())) {
      errors.push(`${key} is missing or still set to a placeholder value. Generate one with: openssl rand -hex 64`);
    } else if (value.length < MIN_SECRET_LENGTH) {
      errors.push(`${key} is too short (${value.length} chars). Use at least ${MIN_SECRET_LENGTH} characters — generate with: openssl rand -hex 64`);
    }
  }

  if (process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) {
    errors.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be the same value.');
  }

  if (process.env.NODE_ENV === 'production') {
    const origins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (origins.length === 0) {
      errors.push('CORS_ORIGINS must be set explicitly in production.');
    }
    if (origins.some((o) => o.includes('localhost') || o.includes('127.0.0.1'))) {
      logger.warn('CORS_ORIGINS includes a localhost origin in a production environment — confirm this is intentional.');
    }
    if ((process.env.SEED_PASSWORD || '').length > 0 && process.env.SEED_PASSWORD === 'ChangeMe123!') {
      logger.warn('SEED_PASSWORD is still the documented default. Do not run the seed script against production with this value.');
    }
  }

  if (errors.length > 0) {
    // eslint-disable-next-line no-console
    console.error('\nRefusing to start: invalid configuration.\n');
    errors.forEach((e) => console.error(`  - ${e}`));
    console.error('\nSee backend/.env.example and backend/SECURITY.md for guidance.\n');
    process.exit(1);
  }
}

module.exports = { validateEnv };
