/**
 * Minimum viable password strength check: length floor plus a character-class
 * diversity requirement. This is intentionally simple (no external
 * dictionary/breach-list dependency) but blocks the most common weak
 * choices ("password1", "12345678", etc.) that pure length checks let
 * through.
 */
function isStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 10) return false;

  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/];
  const satisfied = classes.filter((re) => re.test(password)).length;
  return satisfied >= 3;
}

const POLICY_DESCRIPTION =
  'Password must be at least 10 characters and include at least 3 of: lowercase, uppercase, numbers, symbols.';

module.exports = { isStrongPassword, POLICY_DESCRIPTION };
