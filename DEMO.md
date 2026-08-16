# Security Bridge — Demo Guide

This guide walks you through everything a first-time evaluator or presenter
needs to know: how to load realistic demo data, which accounts to use, and
a step-by-step walkthrough of every feature.

---

## Quick Start

```bash
# 1. Start the stack
cd security-bridge
cp .env.example .env   # fill in JWT secrets (see README)
docker compose up --build -d

# 2. Load realistic demo data (orgs + users + alerts + incidents + chat history)
docker compose exec backend npm run demo

# 3. Open the app
# http://localhost:5173
```

---

## Demo Accounts

All accounts use the same password: **`ChangeMe123!`**

| Email | Organization | Role | Best for |
|---|---|---|---|
| `admin@apex.demo` | Apex Financial Services | Admin | Managing users, viewing audit log, full access |
| `analyst@apex.demo` | Apex Financial Services | Analyst | Day-to-day alert/incident work |
| `admin@nexus.demo` | Nexus Technology Group | Admin | Second org perspective, admin features |
| `analyst@nexus.demo` | Nexus Technology Group | Analyst | Second org analyst view |

**For the best demo:** open two browser windows side by side —
`admin@apex.demo` in one, `admin@nexus.demo` in the other. You can see
real-time updates appearing on both sides simultaneously.

---

## What's Pre-Loaded

The demo script seeds a realistic scenario: two organizations — a financial
services firm and a technology company — with an active joint security
investigation underway.

### 8 Alerts across all severity levels

| Title | Severity | Shared | Status | Org |
|---|---|---|---|---|
| Active C2 beacon — Cobalt Strike | Critical | ✅ | Investigating | Apex |
| Ransomware precursor — credential harvester | Critical | ✅ | Open | Nexus |
| Targeted spear-phishing campaign | High | ✅ | Investigating | Apex |
| Anomalous outbound transfer — 22GB | High | ✅ | Open | Nexus |
| SSH brute-force from TOR exit node | Medium | ✅ | Resolved | Apex |
| [INTERNAL] Misconfigured S3 bucket | Medium | ❌ | Investigating | Apex |
| Cryptominer on cloud instance | Low | ✅ | Resolved | Nexus |
| [INTERNAL] Port scan — false positive | Low | ❌ | False positive | Nexus |

Notice: the two `[INTERNAL]` alerts are private — log in as Nexus and you
won't see the Apex internal ones, and vice versa. This demonstrates the
core sharing model.

### 3 Joint Incidents at different lifecycle stages

| Title | Severity | Status |
|---|---|---|
| Coordinated intrusion campaign targeting both orgs | Critical | Investigating 🔴 |
| Shared supply chain compromise — third-party SDK | High | Contained 🟡 |
| DDoS mitigation — shared upstream provider | Medium | Resolved ✅ |

### 17 pre-populated chat messages

The active incident and the supply chain incident both have realistic back-and-forth conversations already loaded, so you can immediately show what the collaboration channel looks like in use — not just an empty box.

---

## Feature Walkthroughs

### 1. Real-Time Alert Sharing (2 minutes)

**Goal:** Show that an alert shared by one org appears instantly on the other side.

1. In the **Nexus** window, watch the alert feed.
2. In the **Apex** window, click **+ New alert**.
3. Fill in: Title `New IOC detected`, Severity `High`, check **Share with partner org**.
4. Click **Publish**.
5. Watch the alert appear in the Nexus window **instantly** — no refresh.

**What to highlight:** The "LIVE" pulse in the header — both sides are connected to the same real-time bridge.

---

### 2. Sharing Control (1 minute)

**Goal:** Show that only the owning org controls sharing.

1. In the **Apex** window, find any Apex-owned alert.
2. Click **Share** — it appears in the Nexus window immediately.
3. In the **Nexus** window, try to find the Share button on that same alert — it won't be there. Nexus can see it but can't unshare it.

---

### 3. Joint Incident + Live Chat (3 minutes)

**Goal:** Show two orgs coordinating on an incident in real time.

1. Click the **Coordinated intrusion campaign** incident in both windows.
2. The chat panel opens — both sides see the same history.
3. Type a message in the **Apex** window and send.
4. Watch it appear in the **Nexus** window instantly, attributed to `admin@apex.demo (Apex Financial Services)`.
5. Reply from the **Nexus** window — watch it appear on the Apex side.

**What to highlight:** Messages are attributed to both the user and their organization, so there's never ambiguity about who said what.

---

### 4. Open a New Joint Incident (1 minute)

1. In the **Apex** window, click **+ Open incident**.
2. Fill in title, description, and severity.
3. Click **Open with partner org**.
4. Watch it appear in the **Nexus** incident board immediately.
5. Change the status from the **Nexus** side — both windows update.

---

### 5. User Management (Admin) (2 minutes)

1. In the **Apex admin** window, click the **Team** link in the header.
2. Click **Invite user** — enter `new.analyst@apex.demo`, role `Analyst`.
3. A one-time temp password is shown — copy it.
4. Open a third browser window (private), go to `http://localhost:5173`.
5. Log in as `new.analyst@apex.demo` with the temp password.
6. The app shows a **forced password-change screen** — the new user must set a password before accessing anything.
7. Set a new password and log in. Full access granted.
8. Back in the Apex admin window, **Deactivate** the user. Their session is killed immediately.

---

### 6. Audit Log (Admin only) (1 minute)

1. In either admin window, click **Audit log** (accessible from the Team page or header).
2. Every action — logins, alert creates, sharing toggles, incident updates, messages, user management — is recorded with actor, org, timestamp, and source IP.
3. Log in as an **analyst** and confirm the audit log link is not available (403 if accessed directly).

---

### 7. Private vs. Shared Data Isolation (1 minute)

1. Log in as `analyst@apex.demo`.
2. Note the `[INTERNAL] Misconfigured S3 bucket` alert is visible.
3. Log in as `analyst@nexus.demo` in another window.
4. Confirm that internal alert is **not visible** — only Apex's shared alerts appear in the Nexus feed.

This is the core security property of the platform: nothing crosses the boundary unless explicitly shared by the owner.

---

## Resetting Demo Data

If you want a clean slate:

```bash
# Stop the stack
docker compose down

# Remove the database volume (all data)
docker volume rm security-bridge_backend_data

# Restart and re-seed
docker compose up -d
docker compose exec backend npm run demo
```

---

## Key Points for a Presentation

- **No shared credentials.** Each org has its own users and its own sessions. The bridge is narrow and explicit.
- **Real-time, not polling.** Updates appear instantly across both orgs — alerts, incidents, status changes, messages.
- **Sharing is opt-in and reversible.** The owning org controls what crosses the boundary. The partner can never force a share or unshare.
- **Everything is logged.** Every action by every user in every org is recorded in an append-only audit trail, scoped to each org's own records.
- **Account lifecycle.** Admin creates users, users are forced to change temp passwords, admins can deactivate access instantly.
- **Production-ready foundation.** Docker deployment, automated tests, graceful shutdown, non-root containers, security hardening — not a prototype.
