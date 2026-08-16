# Security Bridge — Frontend

React (Vite) + Tailwind console for the Security Bridge platform: a live
alert feed, a joint incident board, and a secure per-incident chat channel
shared between exactly two organizations.

## Setup

```bash
cp .env.example .env    # point VITE_API_URL at your backend if not localhost:4000
npm install
npm run dev               # http://localhost:5173
```

Log in with one of the seeded demo accounts (see the root `README.md`) —
run `npm run seed` in `backend/` first if you haven't.

## Structure

```
src/
├── api/            axios client (with silent access-token refresh) + socket.io client
├── context/         AuthContext — login/logout, current user, session bootstrap
├── components/       BridgeHeader, AlertFeed, IncidentBoard, ChatPanel, SeverityBadge
├── pages/            Login, Dashboard
```

## Design notes

The header's "bridge seam" — two org-colored nodes joined by a line that
pulses when the realtime socket is connected — is the one signature visual:
it makes the core idea of the product (a live, explicit channel between two
otherwise separate organizations) visible at a glance, and doubles as a
connection-status indicator. Everything else in the console (dark
monospace-accented SOC palette, severity badges, org-colored dots on every
shared item) stays quiet and functional around it.
