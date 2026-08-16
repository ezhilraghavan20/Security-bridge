<div align="center">

# 🛡️ Security Bridge

### Real-Time Cross-Organization Security Collaboration Platform

[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-010101?style=flat-square&logo=socket.io)](https://socket.io)
[![SQLite](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=flat-square&logo=sqlite)](https://sqlite.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docker.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

**A production-hardened, real-time platform that lets two independent security organizations share threat alerts, run joint incident response, and communicate securely — without either side gaining access to the other's internal systems.**

[Features](#-features) • [Demo](#-demo) • [Quick Start](#-quick-start) • [Architecture](#-architecture) • [Security](#-security-model) • [API](#-api-reference) • [Deployment](#-deployment)

---

![Security Bridge Dashboard](https://raw.githubusercontent.com/ezhilraghavan20/Security-bridge/main/docs/dashboard-preview.png)

</div>

---

## 🎯 What Is Security Bridge?

Security Bridge is a **two-tenant SOC-to-SOC collaboration platform** — a narrow, purpose-built channel between exactly two security organizations. Think of it as a secure DMZ for your security operations:

- Only information **explicitly marked as shared** crosses the organizational boundary
- Every action is **logged in an append-only audit trail**
- Every session is **authenticated, role-scoped, and monitored**
- Real-time updates via **WebSocket** — no polling, no delay

Built for scenarios where two organizations need to collaborate on security incidents (supply chain attacks, shared infrastructure threats, coordinated campaigns) without giving each other access to their internal systems.

---

## ✨ Features

### 🔴 Real-Time Threat Intelligence Sharing
- Create alerts with severity levels (Critical / High / Medium / Low) and IOC details (IP, hash, domain)
- **Owner-controlled sharing** — only the creating org decides what crosses the boundary
- Instantly visible on the partner side the moment it's shared — no refresh needed
- Status workflow: `Open → Investigating → Resolved / False Positive`

### 🤝 Joint Incident Management
- Open joint incidents automatically paired to both organizations
- Status tracking: `Open → Investigating → Contained → Resolved`
- Real-time status updates visible to both sides simultaneously

### 💬 Secure Per-Incident Chat
- Dedicated encrypted communication channel per incident
- Server-verified room access — only the two orgs on that incident can join
- Full message history with sender attribution (user + organization)
- Rate-limited to prevent flood/abuse (15 messages / 10 seconds)

### 👥 User & Team Management
- Admin-controlled user lifecycle: invite, deactivate, reactivate, password reset
- **Forced password change** on admin-issued temp credentials
- Strict tenant isolation — admins can only manage their own org's users
- Self-service password change with strength enforcement

### 📋 Audit Logging
- Append-only trail of every sensitive action
- Records actor, organization, action, target, metadata, and source IP
- Admin-only access, strictly scoped to own organization

### 🔒 Security-First Architecture
- JWT with algorithm pinning (HS256) + refresh token rotation with reuse detection
- Bcrypt password hashing (cost factor 12)
- Rate limiting on API and login endpoints
- Parameterized queries throughout (SQL injection resistant)
- Helmet.js security headers + strict CORS
- Non-root Docker containers
- Graceful shutdown on SIGTERM/SIGINT

---

## 🚀 Demo

Load realistic demo data and see every feature working in under 5 minutes.

### Demo Accounts

| Email | Organization | Role | Password |
|---|---|---|---|
| `admin@apex.demo` | Apex Financial Services | Admin | `ChangeMe123!` |
| `analyst@apex.demo` | Apex Financial Services | Analyst | `ChangeMe123!` |
| `admin@nexus.demo` | Nexus Technology Group | Admin | `ChangeMe123!` |
| `analyst@nexus.demo` | Nexus Technology Group | Analyst | `ChangeMe123!` |

### Demo Dataset Included

| Type | Count | Details |
|---|---|---|
| Alerts | 8 | Critical C2 beacon, ransomware precursor, spear-phishing, data exfil, brute-force, cryptominer + 2 private internal alerts |
| Joint Incidents | 3 | Active APT investigation (critical), contained supply chain compromise (high), resolved DDoS (medium) |
| Chat Messages | 17 | Pre-populated realistic SOC conversation across all incidents |

### Run the Demo

```bash
git clone https://github.com/ezhilraghavan20/Security-bridge.git
cd Security-bridge

# Set up environment
cp .env.example .env
# Edit .env — add JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
# Generate with: openssl rand -hex 64

# Start the stack
docker compose up --build -d

# Load realistic demo data
docker compose exec backend npm run demo
```

Open **http://localhost:5173** in **two browser windows**:
- Window 1 → `admin@apex.demo`
- Window 2 → `admin@nexus.demo`

Watch alerts and incidents update in real time across both windows.

> **Full demo walkthrough:** See [DEMO.md](./DEMO.md) for step-by-step feature walkthroughs.

---

## ⚡ Quick Start

### Option A — Docker (Recommended)

```bash
# 1. Clone
git clone https://github.com/ezhilraghavan20/Security-bridge.git
cd Security-bridge

# 2. Configure
cp .env.example .env
# Edit .env with your JWT secrets:
# JWT_ACCESS_SECRET=<openssl rand -hex 64>
# JWT_REFRESH_SECRET=<openssl rand -hex 64>

# 3. Build and start
docker compose up --build -d

# 4. Seed demo data
docker compose exec backend npm run demo

# 5. Open the app
# http://localhost:5173
```

### Option B — Run Locally

**Terminal 1 — Backend:**
```bash
cd backend
cp .env.example .env        # fill in JWT secrets
npm install
npm run demo                # seed + demo data
npm run dev                 # http://localhost:4000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

### Windows Setup

```powershell
# Install Node.js 20 LTS
winget install OpenJS.NodeJS.LTS

# Install build tools (run as Administrator — needed for better-sqlite3)
npm install --global windows-build-tools

# Move project out of OneDrive (prevents EPERM errors)
mkdir C:\dev
xcopy "C:\path\to\Security-bridge" "C:\dev\Security-bridge" /E /I /H
cd C:\dev\Security-bridge
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Security Bridge                         │
│                                                              │
│  ┌─────────────────┐         ┌─────────────────────────┐   │
│  │  Org Alpha       │         │  Org Bravo              │   │
│  │  (e.g. Apex FS) │◄───────►│  (e.g. Nexus Tech)      │   │
│  │                 │  Bridge │                         │   │
│  │  Private alerts │  Channel│  Private alerts         │   │
│  │  Private users  │         │  Private users          │   │
│  │  Private audit  │         │  Private audit          │   │
│  └─────────────────┘         └─────────────────────────┘   │
│                                                              │
│  Shared: ✅ Marked alerts  ✅ Joint incidents  ✅ Chat       │
│  Never shared: 🔒 Private alerts  🔒 Users  🔒 Audit logs   │
└─────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Layer | Technology |
|---|---|
| Backend Runtime | Node.js 20, Express |
| Real-Time | Socket.IO 4.x |
| Database | SQLite (better-sqlite3, WAL mode) |
| Authentication | JWT (HS256), bcryptjs |
| Validation | express-validator |
| Security Headers | Helmet.js |
| Frontend | React 18, Vite, Tailwind CSS |
| HTTP Client | Axios (auto token refresh) |
| Testing | Jest, Supertest (in-memory SQLite) |
| Containerization | Docker, docker-compose, nginx |
| CI | GitHub Actions |

---

## 🔐 Security Model

### Tenant Isolation

Every piece of data carries an org owner. Nothing crosses the boundary unless explicitly opted in:

| Data | Default | Cross-Org Rule |
|---|---|---|
| Alerts | Private | Owner org sets `shared = true` |
| Incidents | Joint by design | Always both orgs, never a third party |
| Chat | Per-incident | Only incident's two orgs |
| Audit logs | Private | Never shared |

### Authentication Flow

```
Login → Access Token (15min JWT HS256) + Refresh Token (7 days, hashed)
     → Refresh rotates the token (reuse = theft signal → all sessions revoked)
     → Logout revokes all refresh tokens
```

### Security Controls

| Control | Implementation |
|---|---|
| Password hashing | bcrypt, cost factor 12 |
| JWT algorithm | Pinned to HS256 (no algorithm confusion) |
| Token rotation | Refresh tokens are single-use; reuse triggers full session revocation |
| Forced password change | Admin-issued temp passwords must be changed before any access |
| Password policy | 10+ chars, 3 of 4 character classes |
| SQL injection | Parameterized queries throughout (never string-built SQL) |
| Rate limiting | Global API + login-specific (10 attempts/15min) + chat (15msg/10s) |
| Input validation | express-validator on every mutating route |
| Secret validation | App refuses to start with missing/weak/placeholder secrets |
| Container security | Non-root user in backend Docker image |
| Graceful shutdown | SIGTERM → drain connections → exit (15s grace period) |

---

## 📡 API Reference

All routes except `/health`, `/api/auth/login`, and `/api/auth/refresh` require:
```
Authorization: Bearer <accessToken>
```

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Email + password → tokens |
| POST | `/api/auth/refresh` | Rotate refresh token → new access token |
| POST | `/api/auth/logout` | Revoke all refresh tokens |
| GET | `/api/auth/me` | Current user profile |

### Alerts
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/alerts` | Own + partner's shared alerts (paginated) |
| POST | `/api/alerts` | Create an alert |
| PATCH | `/api/alerts/:id/status` | Update alert status |
| PATCH | `/api/alerts/:id/share` | Toggle sharing (owner org only) |

### Incidents
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/incidents` | Joint incidents for this org (paginated) |
| GET | `/api/incidents/:id` | Single incident |
| POST | `/api/incidents` | Open a joint incident with partner org |
| PATCH | `/api/incidents/:id/status` | Update status |

### Messages
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/messages/:incidentId` | Message history (REST backfill) |

> Live messages are sent/received via Socket.IO (`message:send` / `message:new`)

### Users (Admin only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users` | List org users |
| POST | `/api/users` | Invite a new user |
| PATCH | `/api/users/:id/deactivate` | Deactivate account |
| PATCH | `/api/users/:id/reactivate` | Reactivate account |
| POST | `/api/users/:id/reset-password` | Admin password reset |
| PATCH | `/api/users/me/password` | Self-service password change |

### Organizations
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/organizations` | List both tenant organizations |
| GET | `/api/organizations/audit-log` | Audit trail (admin only) |

### Socket.IO Events

**Client → Server:**
| Event | Payload | Description |
|---|---|---|
| `incident:join` | `incidentId` | Join an incident's chat channel |
| `incident:leave` | `incidentId` | Leave a channel |
| `message:send` | `{ incidentId, content }` | Send a message |

**Server → Client:**
| Event | Payload | Description |
|---|---|---|
| `alert:event` | `{ type, alert }` | Alert created/updated/shared |
| `incident:event` | `{ type, incident }` | Incident created/updated |
| `message:new` | `message` | New chat message |

---

## 🐳 Deployment

### Environment Variables

```env
# Required — generate with: openssl rand -hex 64
JWT_ACCESS_SECRET=<64-char-hex>
JWT_REFRESH_SECRET=<different-64-char-hex>

# Server
PORT=4000
NODE_ENV=production
CORS_ORIGINS=https://your-frontend-domain.com

# Reverse proxy hops in front of the API (0 = none)
TRUST_PROXY=0

# Database
DB_PATH=/app/data/security_bridge.db
```

### Production Checklist

- [ ] Generate unique JWT secrets (`openssl rand -hex 64`)
- [ ] Set `CORS_ORIGINS` to your actual frontend domain
- [ ] Enable TLS at your reverse proxy (nginx/Caddy/LB)
- [ ] Set `TRUST_PROXY=1` if behind a proxy
- [ ] Set up daily database backups (`node scripts/backup.js`)
- [ ] Configure log shipping to a SIEM
- [ ] Enable MFA via your identity provider
- [ ] Set up `npm audit` / Dependabot for dependency scanning

> See [RUNBOOK.md](./RUNBOOK.md) for full production operations guide.

---

## 🧪 Testing

```bash
cd backend
npm test
```

Test coverage includes:
- ✅ Full authentication lifecycle (login, refresh rotation, reuse detection, logout)
- ✅ Cross-org alert visibility (private stays private, shared becomes visible)
- ✅ Alert ownership enforcement (only owner can share/unshare)
- ✅ Incident cross-org visibility and 404 for non-parties
- ✅ User management tenant isolation (admin cannot touch partner org's users)
- ✅ Forced password change enforcement (blocks all routes until resolved)
- ✅ Password strength policy
- ✅ SQL injection safety
- ✅ Oversized payload rejection
- ✅ Audit log org scoping
- ✅ Health endpoint

---

## 📁 Project Structure

```
security-bridge/
├── backend/
│   ├── config/          # Database schema + migrations
│   ├── middleware/       # Auth, role checks, forced password change
│   ├── models/          # Alert, Incident, Message, Organization, User
│   ├── routes/          # REST API endpoints
│   ├── scripts/         # seed.js, demo.js, backup.js
│   ├── sockets/         # Socket.IO server + event handlers
│   ├── tests/           # Jest + Supertest test suite
│   ├── utils/           # JWT, audit, pagination, password policy, env validation
│   ├── Dockerfile
│   ├── SECURITY.md      # Security model + production hardening checklist
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/         # Axios client (auto token refresh) + Socket.IO client
│   │   ├── components/  # BridgeHeader, AlertFeed, IncidentBoard, ChatPanel, DemoBanner...
│   │   ├── context/     # AuthContext
│   │   └── pages/       # Login, Dashboard
│   ├── nginx.conf       # Production nginx with security headers
│   └── Dockerfile
├── .github/workflows/   # CI — test + build on every push
├── docker-compose.yml
├── DEMO.md              # Feature walkthroughs for evaluators
├── RUNBOOK.md           # Production operations guide
└── CHANGELOG.md         # Version history
```

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built with security-first principles for real-world SOC collaboration.**

[Report a Bug](https://github.com/ezhilraghavan20/Security-bridge/issues) · [Request a Feature](https://github.com/ezhilraghavan20/Security-bridge/issues)

</div>
