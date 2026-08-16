require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const logger = require('./utils/logger');
const { validateEnv } = require('./utils/validateEnv');
const initSockets = require('./sockets');

// Fail fast on missing/weak/placeholder secrets rather than booting into a
// silently insecure state. Skipped under test — tests set their own
// known-safe fixture secrets in tests/setup.js.
if (process.env.NODE_ENV !== 'test') {
  validateEnv();
}

const authRoutes = require('./routes/auth');
const alertRoutes = require('./routes/alerts');
const incidentRoutes = require('./routes/incidents');
const messageRoutes = require('./routes/messages');
const organizationRoutes = require('./routes/organizations');
const userRoutes = require('./routes/users');

const app = express();
const server = http.createServer(app);

// When deployed behind a reverse proxy (nginx, a cloud load balancer, etc.
// — the default deployment shape documented in SECURITY.md), Express must
// be told to trust the proxy's X-Forwarded-For header, or req.ip resolves
// to the proxy itself. That breaks rate limiting (everyone shares one
// bucket) and falsifies every IP address recorded in the audit log.
// TRUST_PROXY=1 means "trust exactly one hop" (the typical single
// reverse-proxy setup) — set it to the actual hop count in more complex
// topologies. Leave unset (0) for direct/local exposure.
const trustProxyHops = Number(process.env.TRUST_PROXY) || 0;
if (trustProxyHops > 0) {
  app.set('trust proxy', trustProxyHops);
}

const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim());

// --- Security middleware ---------------------------------------------------
app.use(helmet());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const globalLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  max: Number(process.env.RATE_LIMIT_MAX) || 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// --- Realtime layer, exposed to routes via app.get('io') -------------------
const io = initSockets(server, corsOrigins);
app.set('io', io);

// --- Routes ------------------------------------------------------------
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/users', userRoutes);

// --- 404 + error handling ---------------------------------------------------
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;

// Only bind a port when this file is executed directly (`node server.js` /
// `npm run dev`). When required by the test suite via supertest, the app is
// exercised in-memory and never needs to listen on a real socket.
if (require.main === module) {
  server.listen(PORT, () => {
    logger.info(`Security Bridge API listening on port ${PORT}`);
  });

  // Graceful shutdown: stop accepting new connections, let in-flight
  // requests complete, then exit. Docker sends SIGTERM before SIGKILL, so
  // this gives active requests up to the Docker stop_grace_period to finish
  // cleanly rather than being cut off mid-response.
  function shutdown(signal) {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
    // Hard-stop fallback: if connections haven't drained after 10s, exit
    // anyway rather than hanging indefinitely.
    setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, 10_000).unref();
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { app, server };
