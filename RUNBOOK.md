# Security Bridge — Production Runbook

This document is the primary reference for anyone operating Security Bridge
in production. Keep it alongside the deployment and update it when procedures
change.

---

## 1. First-Time Deployment

### Prerequisites
- Docker Engine 24+ and Docker Compose v2
- A machine/VM accessible to both organizations (or a private network they
  share)
- A reverse proxy (nginx, Caddy, or a cloud LB) in front of the containers
  handling TLS termination

### Steps

```bash
# 1. Clone the repo and enter the project root.
git clone <your-fork-url> security-bridge && cd security-bridge

# 2. Generate strong secrets.
openssl rand -hex 64   # copy output → JWT_ACCESS_SECRET
openssl rand -hex 64   # copy output → JWT_REFRESH_SECRET

# 3. Create the root .env file (read by docker-compose).
cp .env.example .env
# Edit .env: paste the two secrets above, set SEED_PASSWORD to something
# you will immediately use and then change.

# 4. Build and start the containers.
docker compose up --build -d

# 5. Seed the two organizations and demo users (first run only).
docker compose exec backend npm run seed

# 6. Verify the stack is healthy.
curl http://localhost:4000/health
# → {"status":"ok","time":"..."}
```

Log in as both org admins, **immediately change all seeded passwords**, and
deactivate the demo analyst accounts if you won't use them.

---

## 2. Routine Operations

### Start / stop / restart

```bash
docker compose up -d          # start (detached)
docker compose down           # stop (data volumes preserved)
docker compose restart backend
docker compose restart frontend
```

### View logs (live)

```bash
docker compose logs -f backend
docker compose logs -f frontend
```

### Structured application logs

Persistent logs land in the `backend_logs` Docker volume at `/app/logs/`:

```bash
docker compose exec backend cat /app/logs/combined.log | tail -50
docker compose exec backend cat /app/logs/error.log
```

---

## 3. Database Backups

### Manual backup

```bash
docker compose exec backend node scripts/backup.js
# creates /app/backups/security_bridge_<timestamp>.db inside the container
```

To copy the backup to the host:

```bash
CONTAINER=$(docker compose ps -q backend)
docker cp "$CONTAINER":/app/backups/. ./local-backups/
```

### Automated daily backup (recommended)

Add to the host's crontab (`crontab -e`):

```cron
# Daily backup at 02:00
0 2 * * * docker compose -f /path/to/security-bridge/docker-compose.yml exec -T backend node scripts/backup.js >> /var/log/security-bridge-backup.log 2>&1

# Remove backups older than 30 days
0 3 * * * docker compose -f /path/to/security-bridge/docker-compose.yml exec -T backend find /app/backups -name "*.db" -mtime +30 -delete
```

### Verify a backup

```bash
# On the host, with sqlite3 installed:
sqlite3 ./local-backups/security_bridge_<timestamp>.db "PRAGMA integrity_check;"
# → ok
```

---

## 4. Updating the Application

```bash
git pull
docker compose build            # rebuild images
docker compose up -d --no-deps  # restart with new images, keep volumes
docker compose exec backend node scripts/backup.js  # backup before and after significant upgrades
```

After an update, verify `/health` still returns 200 and run a quick smoke
test (try logging in as both orgs).

---

## 5. Secret Rotation

To rotate JWT secrets without a hard logout of all users:

1. Update `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env`.
2. `docker compose up -d backend` (restart only the backend; the new secrets
   take effect immediately for new logins).
3. **Effect:** existing access tokens remain valid until they expire (default
   15 min). Refresh tokens hashed under the old secret will fail, logging
   users out at their next token refresh. This is intentional — all sessions
   are cleanly invalidated during rotation.

---

## 6. Adding or Removing Users

All user management is done via the in-app Team page (admin-only). There is
no direct DB manipulation needed.

- **Add a user:** Team → Invite user. Copy the one-time temp password and
  relay it securely to the new user. They will be forced to change it on
  first login.
- **Remove a user:** Deactivate their account (Team page). Their sessions
  are revoked immediately. Deactivated accounts cannot log in.
- **Reset a password:** Team → Reset password. Issues a new temp password
  and revokes existing sessions.

---

## 7. Incident Response — Application Compromise

If you suspect the Security Bridge application itself has been compromised:

### Immediate containment

```bash
# 1. Take the stack offline.
docker compose down

# 2. Take a forensic snapshot of the database before any changes.
docker volume ls | grep backend_data
docker run --rm -v security-bridge_backend_data:/data -v $(pwd):/backup \
  alpine tar czf /backup/forensic_snapshot_$(date +%s).tar.gz /data
```

### Investigation

- Pull and examine `backend_logs` (combined.log, error.log).
- Review the in-app audit log (admin panel) for anomalous actions:
  unusual login times, unexpected sharing of alerts, unknown IP addresses.
- Check for `refresh_token_reuse_detected` entries in the audit log —
  these indicate a potentially stolen session token.

### Recovery

1. Rotate both JWT secrets (see §5).
2. Regenerate strong `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
3. Force-reset passwords for any accounts that may have been affected.
4. Rebuild images from source before restarting (don't trust a potentially
   compromised container layer):

```bash
docker compose build --no-cache
docker compose up -d
```

5. Notify both organizations of the incident and any data that may have
   been exposed, per your data-handling obligations.

---

## 8. Monitoring Checklist

| Signal | What to watch for | Action |
|---|---|---|
| `/health` endpoint | Non-200, timeout | Restart backend; check error.log |
| `error.log` | Unhandled errors, DB failures | Fix + redeploy |
| Audit log | `refresh_token_reuse_detected`, unusual IP | Investigate for session theft |
| Audit log | Multiple `login_failed` for same email | Possible credential stuffing; tighten rate limit or block IP at proxy |
| Disk usage | `/app/data/` (DB) and `/app/backups/` growing | Prune old backups; monitor DB size |
| Docker health | `unhealthy` status | `docker compose restart backend` + investigate |

---

## 9. Known Limitations (Production)

- **MFA/SSO not implemented.** Password auth only. Integrate an identity
  provider for higher-assurance deployments.
- **Email delivery not implemented.** Temp passwords are returned in-app
  only. Wire up a mailer before self-service onboarding at any scale.
- **Single-process Socket.IO.** Scales to one Node instance. Add a Redis
  Socket.IO adapter and shared Redis rate limiter before horizontal scaling.
- **SQLite single-writer.** Suitable for two-org traffic. Migrate to
  Postgres for higher concurrency or multi-instance deployments.
- **Audit log retention.** No automated retention/rotation policy. Add one
  per your compliance requirements; the `audit_logs` table grows without
  bound otherwise.

---

*Last updated: see git log for this file.*
