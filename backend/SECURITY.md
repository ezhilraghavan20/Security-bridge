# Security Model

## Tenancy boundary

The platform hard-codes a **two-tenant** model: exactly two organizations,
each with its own users. Every alert and incident row carries an owning
`org_id` (alerts) or an `origin_org_id` / `partner_org_id` pair (incidents).
Cross-tenant visibility is opt-in and explicit:

- Alerts are private to the creating org until an admin/analyst there sets
  `shared = true`. Only the **owning org** can flip that flag
  (`PATCH /api/alerts/:id/share` checks `alert.org_id === req.user.orgId`).
- Incidents are, by design, joint from creation — they always involve both
  orgs — but no third party can ever see them, since there are only two
  tenants and both are recorded on the row.
- Chat messages are scoped to one incident's Socket.IO room
  (`incident:<id>`), and a socket can only join that room after the server
  verifies the user's org is one of the two parties (`Incident.involvesOrg`).

All of this is enforced **server-side**, on every REST route and every
socket event — the frontend is not part of the trust boundary.

## AuthN / AuthZ

- Passwords hashed with bcrypt (cost factor 12).
- Short-lived JWT access tokens (default 15m) + longer-lived refresh tokens
  stored server-side only as a SHA-256 hash (`refresh_tokens.token_hash`),
  so a database read alone can't produce a usable token.
- JWT signing/verification is pinned to `HS256` explicitly (both `sign()`
  and `verify()` pass `algorithms: ['HS256']`) to rule out algorithm-confusion
  attacks rather than relying on library defaults.
- **Refresh tokens rotate on every use**: each call to `/api/auth/refresh`
  issues a new refresh token and revokes the one presented. If a *revoked*
  token is ever presented again — a sign of token theft, since the
  legitimate client would have already moved to the newer one — every
  refresh token for that user is revoked immediately (`refresh_token_reuse_detected`
  in the audit log), forcing a full re-login everywhere.
- Role check middleware (`requireRole`) for admin-only endpoints, e.g. the
  audit log.
- **Forced password change**: accounts created by an admin, or reset by an
  admin, are flagged `force_password_change`. While set, `enforcePasswordChange`
  middleware blocks every API route except `/api/users/me/password` (and
  `/api/auth/logout`, `/api/auth/me`) with `403 PASSWORD_CHANGE_REQUIRED`,
  so a temp password an admin has also seen can't become a standing
  credential. The frontend detects this and shows a non-dismissible
  change-password screen before rendering the dashboard.
- Self-service password changes (`PATCH /api/users/me/password`) enforce a
  minimum-strength policy (10+ chars, 3 of 4 character classes — see
  `utils/passwordPolicy.js`) and reject reusing the current password.
- Socket.IO connections authenticate with the same JWT via `socket.handshake.auth.token`, verified in `io.use()` before any event handler runs.

## Input handling

- `express-validator` on every mutating route: type, length, and enum
  constraints on all fields.
- `better-sqlite3` uses parameterized queries throughout — no string-built
  SQL — which prevents SQL injection by construction.
- JSON body size capped at 1MB; chat messages capped at 5000 characters at
  both the socket handler and the eventual DB constraint layer.

## Transport & headers

- `helmet()` sets standard hardening headers (CSP baseline, no-sniff,
  frame-ancestors, etc.). Review and tighten the CSP for your actual
  frontend asset origins before production.
- CORS is an explicit allow-list (`CORS_ORIGINS`), not a wildcard.
- The frontend's nginx container sends baseline hardening headers
  (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`) — see `frontend/nginx.conf`.
- **TLS is not handled by this app.** Terminate TLS at a reverse proxy
  (nginx, Caddy, cloud load balancer) in front of both the HTTP and
  WebSocket upgrade traffic. Socket.IO will upgrade to `wss://`
  automatically once the proxy and client are configured for HTTPS. Add
  `Strict-Transport-Security` at that layer once TLS is actually terminated
  there — it's deliberately not set on the plain-HTTP nginx config here.
- `TRUST_PROXY` (env var, default `0`) tells Express how many reverse-proxy
  hops sit in front of it. If you put a proxy in front of the **API**
  itself (the default docker-compose topology does not — port 4000 is
  published directly), set this to the hop count, or `req.ip` will resolve
  to the proxy and both rate limiting and audit-log IPs will be wrong.

## Rate limiting & abuse resistance

- Global rate limit on all API routes.
- Tighter limit specifically on `/api/auth/login` (10 attempts / 15 min) to
  slow credential stuffing.
- Login failures return an identical generic error whether the email
  exists or not, to avoid user enumeration.
- Chat is rate-limited per socket connection (15 messages / 10 seconds,
  in-memory — see `sockets/index.js`) since it sits outside the HTTP
  middleware stack and was otherwise unthrottled.

## Startup validation

- `utils/validateEnv.js` runs before the app accepts any connections and
  **refuses to start** if `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` are
  missing, still a documented placeholder, too short (< 32 chars), or
  identical to each other. In production it also requires `CORS_ORIGINS`
  to be set and warns if it still points at localhost. This turns a class
  of "deployed with a weak secret" mistakes into a boot-time failure
  instead of a silent vulnerability. Skipped only under `NODE_ENV=test`,
  where the test suite supplies its own fixture secrets.

## Audit trail

- `audit_logs` is append-only from the application's perspective (no
  UPDATE/DELETE routes are exposed). It records actor, org, action, target,
  metadata, and source IP for: logins/failures, alert create/status/share
  changes, incident create/status changes, and messages sent.
- Admins can only read their **own** org's audit log
  (`/api/organizations/audit-log`), never the partner's — each org's
  activity trail is its own record.

## Production hardening checklist

- [x] Fail-fast validation of JWT secrets at startup (`utils/validateEnv.js`).
- [x] JWT algorithm pinned explicitly (`HS256`) on sign and verify.
- [x] Refresh token rotation with reuse detection.
- [x] Forced password change after admin-issued temp passwords.
- [x] Minimum password-strength policy on self-service change.
- [x] Per-socket rate limiting on chat.
- [x] Baseline security headers on the frontend edge (nginx).
- [x] `TRUST_PROXY` support for correct client IPs behind a reverse proxy.
- [ ] Rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` to unique, high-entropy values for your actual environment (the app will refuse to start until you do).
- [ ] Put TLS termination in front of the app (reverse proxy or LB); redirect HTTP → HTTPS; add HSTS at that layer.
- [ ] Set `CORS_ORIGINS` to the real deployed frontend origin(s) only.
- [ ] If you add a reverse proxy in front of the API itself, set `TRUST_PROXY` to match.
- [ ] Move SQLite to a durable volume with regular backups, or migrate to Postgres if you need multiple app instances writing concurrently (SQLite + WAL is fine for a single writer/process).
- [ ] Put the API behind a WAF / DDoS-aware edge if internet-facing.
- [ ] Enforce MFA at the identity layer if you front this with SSO (this project ships password auth only, as a baseline).
- [ ] Configure centralized log shipping for `logs/*.log` and the audit trail (e.g. to a SIEM) — a compromised host shouldn't be the only place the trail lives.
- [ ] Set up automated dependency scanning (`npm audit`, Dependabot/Renovate) — this is example code and its pinned versions will age.
- [ ] Load-test the Socket.IO layer and configure a Redis adapter (for both Socket.IO and the chat rate limiter, which is currently in-memory/per-process) if you scale beyond one Node process.
- [ ] Have a real incident response plan for the bridge itself — who revokes access if one org's account is compromised.
- [ ] Run the automated test suite (`npm test`) in a real environment — see the note at the end of this document.

## User lifecycle

- Users are provisioned by an **admin of their own org only** — there is no
  public self-signup, by design (this is a closed two-tenant system, not a
  public SaaS).
- `POST /api/users` generates a one-time temporary password, flags the
  account `force_password_change`, and returns the password once in the
  response; there's no SMTP/email integration in this reference build, so
  the admin relays it out-of-band. Wire up a mailer and switch this to an
  email-invite flow before relying on it operationally.
- Deactivating a user (`PATCH /api/users/:id/deactivate`) flips `is_active`
  and revokes all of that user's outstanding refresh tokens, so existing
  sessions die on their next token refresh.
- Both admin-driven (`/api/users/:id/reset-password`) and self-service
  (`/api/users/me/password`) password changes revoke other sessions for
  that account. Admin-driven resets also re-flag `force_password_change`;
  a successful self-service change clears it.
- An admin can only ever see, create, deactivate, or reset users in their
  **own** org — there's no cross-org user directory, mirroring how alerts
  and incidents are scoped.

## Known limitations of this reference implementation

- Single-process Socket.IO (no Redis adapter) — fine for one instance, needs
  the adapter to scale horizontally. The chat rate limiter is similarly
  in-memory/per-process and would need a shared backing store (Redis) to
  stay correct across multiple instances.
- SQLite is single-writer; suitable for two orgs' worth of traffic but not
  a high-throughput multi-tenant SaaS.
- No built-in MFA/SSO — integrate an identity provider for real deployments.
- No email delivery — temp passwords and resets are returned in the API
  response only, not emailed.
- Audit log has no automated retention/rotation policy — add one per your
  compliance requirements.
- Refresh-token reuse detection revokes *all* sessions for the affected
  user, which is the safe default but is a blunt instrument — a SIEM-fed
  alert on `refresh_token_reuse_detected` audit events is recommended so a
  human actually investigates rather than the user just quietly
  re-logging-in.

## Note on verification

This codebase has been syntax-verified and its logic manually traced
end-to-end (including the flows added in this hardening pass: refresh
rotation, forced password change, and the socket rate limiter, all of
which have accompanying automated tests). It has **not** been executed in
a live Node.js runtime as part of this work, due to sandbox network
restrictions during development. Run `npm test` in `backend/` as the first
step in any real environment before deploying.
