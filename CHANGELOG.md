# Changelog

All notable changes to Security Bridge are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.2.0] — Security Hardening & Production Readiness

### Security
- **JWT algorithm pinning** — `sign()` and `verify()` now explicitly pin
  `HS256` to prevent algorithm-confusion attacks.
- **Refresh token rotation** — every `/auth/refresh` call issues a new
  refresh token and revokes the old one. Reuse of a rotated-out token is
  treated as a theft signal: all sessions for the affected user are revoked
  and the event is recorded as `refresh_token_reuse_detected` in the audit log.
- **Forced password change** — admin-issued accounts and admin-triggered
  password resets now flag `force_password_change`. A new middleware
  (`enforcePasswordChange`) blocks all API routes except the
  password-change and sign-out endpoints until the flag is cleared. The
  frontend shows a non-dismissible change-password screen for flagged users.
- **Password strength policy** — self-service password changes now require
  at least 10 characters with at least 3 of 4 character classes (uppercase,
  lowercase, digits, symbols). See `utils/passwordPolicy.js`.
- **Chat rate limiting** — `message:send` is now rate-limited per socket
  connection (15 messages / 10 seconds) to prevent flood/DoS on the
  real-time layer.
- **Frontend edge security headers** — nginx now sends
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and
  `Permissions-Policy`.
- **Startup secret validation** — the app now refuses to start if JWT
  secrets are missing, placeholder, shorter than 32 characters, or
  identical to each other (`utils/validateEnv.js`).
- **Reverse-proxy IP handling** — added `TRUST_PROXY` configuration so
  rate limiting and audit-log IPs are correct behind nginx/a load balancer.

### Added
- Graceful shutdown on `SIGTERM`/`SIGINT` — in-flight requests complete
  before the process exits.
- Non-root user (`appuser`) in the backend Docker image.
- Database backup script (`scripts/backup.js`) using SQLite's online-backup
  API — safe to run while the app is live.
- Production runbook (`RUNBOOK.md`) covering deployment, backups, secret
  rotation, user management, incident response, and monitoring.
- Comprehensive test suite additions: `incidents.test.js`,
  `messages.test.js`, `audit.test.js` — covering cross-org incident
  visibility, auth boundaries, SQL injection safety, oversized-payload
  rejection, audit-log org scoping, and the health endpoint.
- Backend and frontend `.dockerignore` files tightened.
- Removed obsolete `version:` key from `docker-compose.yml`.

### Fixed
- Route-exemption path comparison bug in `enforcePasswordChange` — was
  comparing against router-relative `req.path` instead of `req.originalUrl`,
  which would have locked users out of the password-change route they needed
  to clear the flag. Fixed to use `req.originalUrl.split('?')[0]`.

---

## [1.1.0] — Pagination, User Management, Tests & Docker

### Added
- Pagination on all listing endpoints (`limit` / `offset` query params) with
  "Load more" in the frontend.
- Full user lifecycle management: admin invite, deactivate/reactivate,
  admin-initiated password reset, self-service password change.
- Safeguards: admin cannot deactivate their own account; system refuses to
  deactivate the last admin in an organization.
- CI workflow (GitHub Actions) running backend tests and frontend build on
  every push/PR.
- `docker-compose.yml` with healthcheck-gated startup and persistent volumes.
- Separate `Dockerfile`s for backend and frontend.
- `utils/pagination.js` shared pagination helper.

---

## [1.0.0] — Initial Implementation

### Added
- Two-tenant security collaboration platform.
- Real-time alert sharing with explicit opt-in sharing between organizations.
- Joint incident management (open, track, resolve across two orgs).
- Per-incident secure chat over Socket.IO.
- JWT-based authentication with bcrypt password hashing.
- Role-based access control (admin / analyst).
- Append-only audit log covering all sensitive actions.
- Three-panel React dashboard: alert feed, incident board, chat.
- Seed script for demo organizations and users.
