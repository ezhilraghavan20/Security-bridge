# Security Bridge — Feature & Functionality Report

**A real-time collaboration platform for two organizations to share security
alerts, run joint incidents, and communicate over an audited, access-controlled
channel.**

Stack: Node.js / Express / Socket.IO / SQLite (backend) + React / Vite /
Tailwind (frontend).

---

## 1. Core Concept

The platform hard-codes a **two-tenant model**: exactly two organizations,
each with its own users, alerts, and incidents. Nothing crosses from one
organization to the other unless explicitly and deliberately shared. Every
access-control decision is enforced **server-side** — the frontend is never
trusted to gate what a user can see or do.

| Data type | Default visibility | How it becomes cross-org visible |
|---|---|---|
| Alerts | Private to the creating org | Owning org flips a `shared` flag |
| Incidents | Joint by design | Always involves both orgs from creation — never a third party, since only two tenants exist |
| Chat messages | Scoped to one incident | Only the two orgs on that incident can join its channel |
| Audit logs | Private to each org | Never shared — each org sees only its own trail |

---

## 2. Authentication & Session Management

- **Login** — email + password, returns a short-lived access token (JWT, 15 min default) and a longer-lived refresh token (7 days default).
- **Password hashing** — bcrypt, cost factor 12.
- **Silent token refresh** — the frontend automatically exchanges an expired access token for a new one using the refresh token, queuing and retrying any requests that were in flight.
- **Refresh token storage** — only a SHA-256 hash of each refresh token is stored server-side, so a database read alone can't produce a usable token. Tokens can be individually revoked.
- **Logout** — revokes all of a user's refresh tokens.
- **Generic auth errors** — invalid password and unknown email return the identical error, preventing account enumeration.
- **Login rate limiting** — 10 attempts per 15 minutes per client, on top of a global API rate limit.
- **Self-service password change** — requires the current password; revokes all other active sessions on success.
- **`GET /api/auth/me`** — returns the current authenticated user's profile.

## 3. Organizations & Roles

- Exactly two organizations ("tenants"), seeded via a setup script.
- Two roles per user: **admin** and **analyst**. Role is embedded in the JWT and checked on every protected route.
- `GET /api/organizations` — lists both tenant organizations (used by the frontend to label the bridge).

## 4. User Management (admin only)

- **Invite/create users** — an admin creates a new user in *their own* org by email + role. The system generates a one-time temporary password (crypto-random, prefixed for clarity) and returns it once in the response; there's no email/SMTP integration in this build, so the admin relays it out-of-band.
- **List team** — admins can list every user in their own organization (paginated).
- **Deactivate / reactivate accounts** — deactivating a user immediately revokes their existing sessions and blocks future logins. An admin cannot deactivate their own account, and the system refuses to deactivate the last remaining admin in an org (prevents an org locking itself out).
- **Admin-initiated password reset** — issues a new one-time temp password and revokes the target user's sessions.
- **Strict tenant isolation** — every user-management route is scoped to `req.user.orgId`. There is no route, parameter, or admin privilege that can list, view, deactivate, or reset a user in the *partner* organization. Verified by automated tests.

## 5. Alerts (live shared threat/incident signals)

- **Create an alert** — title, description, severity (`low` / `medium` / `high` / `critical`), and optional IOC (indicator of compromise) type + value (e.g. IP, hash, domain).
- **Visibility** — an org always sees its own alerts (shared or not) plus the partner org's alerts that have been marked shared.
- **Share / unshare toggle** — only the *owning* org can flip an alert's shared flag; the partner org can never do this even for its own visibility.
- **Status workflow** — `open` → `investigating` → `resolved` / `false_positive`, updatable by either org for shared alerts.
- **Real-time propagation** — every create, status change, share, and unshare event is pushed instantly over Socket.IO to the relevant org(s); no polling.
- **Pagination** — `GET /api/alerts?limit=&offset=` with a "Load more" control in the UI once the list exceeds the initial page.

## 6. Joint Incidents

- **Open an incident** — any user can open a joint incident with the partner org (title, description, severity); it's automatically paired to both organizations at creation.
- **Status workflow** — `open` → `investigating` → `contained` → `resolved`.
- **Visibility guarantee** — an incident is visible only to its two constituent orgs (`origin_org_id`, `partner_org_id`), enforced on every read/write route via `Incident.involvesOrg()`.
- **Real-time propagation** — creation and status changes broadcast live to both orgs and to anyone with that incident's channel open.
- **Pagination** — same `limit`/`offset` + "Load more" pattern as alerts.

## 7. Secure Real-Time Chat (per incident)

- Each joint incident has its own chat channel (`incident:<id>` Socket.IO room).
- A user can only join a channel after the server verifies their org is actually one of the two parties on that incident — never trusted from the client.
- **Message history** — `GET /api/messages/:incidentId` backfills prior messages when a user opens an incident.
- **Live send/receive** — new messages are emitted instantly (`message:send` → `message:new`) to everyone in the channel, with delivery acknowledgment back to the sender.
- **Input limits** — messages capped at 5,000 characters, enforced both client- and server-side.
- Every message is attributed to its sender's email and organization in the UI.

## 8. Audit Logging

- Append-only log of sensitive actions: logins (success/failure), alert create/status-change/share/unshare, incident create/status-change, messages sent, and every user-management action (create, deactivate, reactivate, password reset/change).
- Each entry records actor, organization, action, target type/ID, metadata, source IP, and timestamp.
- **Admin-only, own-org-only access** — `GET /api/organizations/audit-log`, paginated, capped at 500 rows per page. An admin can never read the partner org's audit trail.

## 9. Real-Time Layer (Socket.IO)

- Every socket connection authenticates with the same JWT used for HTTP (`socket.handshake.auth.token`), verified before any event handler runs.
- **Rooms:**
  - `org:<orgId>` — every connected user of an org, for org-wide broadcasts (alerts, incident updates).
  - `incident:<incidentId>` — the two orgs collaborating on one specific incident (chat + incident status).
- Room membership is always derived server-side from the JWT and current database state — never accepted as a claim from the client.
- The header displays a live "bridge" status indicator (connected/offline) reflecting the actual socket connection state.

## 10. Security Controls (cross-cutting)

- **Input validation** — `express-validator` on every mutating route: type, length, and enum constraints.
- **SQL injection resistance** — parameterized queries throughout (`better-sqlite3`); no string-built SQL.
- **HTTP hardening headers** — via `helmet()`.
- **CORS** — explicit origin allow-list, not a wildcard.
- **Rate limiting** — global API limiter plus a stricter limiter on the login endpoint.
- **Request body size cap** — 1MB.
- **TLS** — not handled by the app itself; documented as a reverse-proxy responsibility (`SECURITY.md`).

## 11. Frontend Application

- **Login page** — email/password form, error display, loading state.
- **Dashboard** — three-panel live console:
  - **Alert feed** — create alerts, toggle sharing, update status, paginated, live-updating.
  - **Incident board** — open joint incidents, update status, paginated, live-updating, click to select and open its chat.
  - **Secure chat panel** — message history + live send/receive for the selected incident.
- **Bridge header** — shows both org names, a live/offline connection indicator with an animated "pulse" between two org-colored nodes (the platform's signature visual — literalizes the idea of a live channel between two organizations), current user's email/role, sign-out, and (for admins) a link to Team management and a password-change control.
- **Team page** (admin only) — list org users, invite new users (reveals one-time temp password), deactivate/reactivate, trigger password resets.
- **Change-password modal** — available to every signed-in user.
- **Design system** — dark, monospace-accented "SOC console" palette; severity badges (low/medium/high/critical, color-coded); org-colored dots on every shared item so provenance is visible at a glance.
- **Resilient API client** — Axios instance with automatic access-token refresh and request queuing on 401s.

## 12. Testing

- Jest + Supertest, run against an in-memory SQLite database (no external DB needed).
- Coverage focuses on the properties that matter most for this platform:
  - A private alert stays invisible to the partner org.
  - A shared alert becomes visible to the partner org.
  - Only the owning org can toggle an alert's sharing flag.
  - Full auth lifecycle: login, invalid credentials (generic error), missing/malformed tokens, refresh, logout revocation.
  - User management: admin-only creation, cross-org isolation (an admin cannot list, deactivate, or otherwise touch the partner org's users), self-deactivation blocked, deactivated accounts can't log in.

## 13. Deployment & Operations

- **Docker** — separate `Dockerfile`s for backend (Node + native `better-sqlite3` build) and frontend (multi-stage build served via nginx), orchestrated with `docker-compose.yml` including a healthcheck-gated startup order.
- **CI** — GitHub Actions workflow running the backend test suite and the frontend production build on every push/PR.
- **Environment-based configuration** — `.env` files for both backend and root (Docker) with `.env.example` templates; no secrets committed.
- **Seed script** — creates the two demo organizations and four demo users (admin + analyst per org) for first-run testing.

## 14. Known Limitations (by design, not oversights)

These are documented in `backend/SECURITY.md` as things to add before a real production deployment, not silent gaps:

- No MFA or SSO integration — password auth only.
- No email/SMTP delivery — invite and reset credentials are shown once in-app for manual relay.
- Single-process Socket.IO — needs a Redis adapter to scale beyond one server instance.
- SQLite is single-writer — appropriate for two orgs' traffic; migrate to Postgres for higher concurrency.
- No automated audit-log retention/rotation policy.
- TLS termination is left to a reverse proxy / load balancer, not handled in-app.
