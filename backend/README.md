# Security Bridge — Backend

Node.js + Express + Socket.IO + SQLite API powering real-time, cross-organization
security collaboration.

## Setup

```bash
cp .env.example .env     # then edit JWT secrets, CORS origin, etc.
npm install
npm run seed              # creates Org Alpha, Org Bravo, and demo users
npm run dev                # starts on http://localhost:4000 with auto-reload
```

Run `npm start` instead of `npm run dev` in production.

## Environment variables

See `.env.example`. At minimum, before any non-local use:

- Generate unique, high-entropy values for `JWT_ACCESS_SECRET` and
  `JWT_REFRESH_SECRET` (`openssl rand -hex 64`).
- Set `CORS_ORIGINS` to your actual frontend origin(s) only.
- Put the SQLite file (`DB_PATH`) on persistent, backed-up storage; in
  production consider swapping SQLite for Postgres if you need concurrent
  writers across multiple app instances (see `SECURITY.md`).

## REST API

All routes except `/health`, `/api/auth/login`, and `/api/auth/refresh`
require `Authorization: Bearer <accessToken>`.

| Method | Path                              | Description                              |
|--------|------------------------------------|-------------------------------------------|
| POST   | /api/auth/login                    | Email + password → access & refresh token |
| POST   | /api/auth/refresh                  | Refresh token → new access token          |
| POST   | /api/auth/logout                   | Revoke refresh tokens for current user    |
| GET    | /api/auth/me                       | Current user profile                      |
| GET    | /api/alerts                        | Own alerts + partner's shared alerts      |
| POST   | /api/alerts                        | Create an alert                           |
| PATCH  | /api/alerts/:id/status              | Update alert status                       |
| PATCH  | /api/alerts/:id/share                | Toggle cross-org sharing (owner org only) |
| GET    | /api/incidents                     | Joint incidents involving your org        |
| POST   | /api/incidents                     | Open a joint incident with the partner org|
| PATCH  | /api/incidents/:id/status            | Update incident status                    |
| GET    | /api/messages/:incidentId            | Message history for an incident           |
| GET    | /api/organizations                 | List the two tenant organizations         |
| GET    | /api/organizations/audit-log?limit=&offset= | Own org's audit trail (admin only) |
| GET    | /api/users?limit=&offset=           | List own org's users (admin only)         |
| POST   | /api/users                         | Create a user in own org (admin only)     |
| PATCH  | /api/users/:id/deactivate            | Deactivate a user (admin only)            |
| PATCH  | /api/users/:id/activate              | Reactivate a user (admin only)            |
| PATCH  | /api/users/:id/reset-password         | Issue a new temp password (admin only)    |
| PATCH  | /api/users/me/password               | Self-service password change              |

`GET /api/alerts` and `GET /api/incidents` also accept `?limit=&offset=` and
return `{ items, total, limit, offset }` shaped responses for pagination.

## Testing

```bash
npm test
```

Runs a Jest + Supertest suite against an in-memory SQLite database (no
Docker or real DB needed) covering auth, cross-org alert visibility, and
user-management authorization boundaries. See `tests/`.

## Running with Docker

From the repo root:

```bash
cp .env.example .env    # set JWT_ACCESS_SECRET / JWT_REFRESH_SECRET
docker compose up --build
docker compose exec backend npm run seed   # first run only
```

Backend on `http://localhost:4000`, frontend on `http://localhost:5173`.

## Realtime (Socket.IO)

Connect with `auth: { token: accessToken }`.

**Client emits**
- `incident:join` (incidentId)
- `incident:leave` (incidentId)
- `message:send` ({ incidentId, content }, ack)

**Server emits**
- `alert:event` ({ type: 'created'|'updated'|'shared'|'unshared', alert })
- `incident:event` ({ type: 'created'|'updated', incident })
- `message:new` (message)

See `SECURITY.md` for the access-control model behind these events.
