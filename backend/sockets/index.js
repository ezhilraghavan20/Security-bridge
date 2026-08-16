const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');

const { verifyAccessToken } = require('../utils/tokens');
const Incident = require('../models/Incident');
const Message = require('../models/Message');
const { recordAudit } = require('../utils/audit');
const logger = require('../utils/logger');

/**
 * Room naming:
 *  - `org:<orgId>`        every user of an org, for org-wide broadcasts
 *  - `incident:<incidentId>` the two orgs collaborating on one incident
 *
 * A socket only ever joins rooms it's entitled to — membership is derived
 * server-side from the JWT and DB state, never from client-supplied claims.
 */
function initSockets(server, corsOrigins) {
  const io = new Server(server, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  });

  // Authenticate every socket connection via the same JWT used for HTTP.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      socket.user = verifyAccessToken(token);
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  // Simple in-memory sliding-window limiter for chat messages: 15 messages
  // per 10-second window per connected socket. This is process-local, which
  // is consistent with the rest of this single-process reference deployment
  // (see SECURITY.md — a Redis-backed limiter would be needed alongside the
  // Redis Socket.IO adapter if this is scaled to multiple instances).
  const MESSAGE_WINDOW_MS = 10_000;
  const MESSAGE_LIMIT = 15;

  io.on('connection', (socket) => {
    const { sub: userId, orgId, email } = socket.user;
    socket.join(`org:${orgId}`);
    logger.info('Socket connected', { userId, orgId });
    const messageTimestamps = [];

    // Join a specific incident's shared room, after verifying this user's
    // org is actually a party to that incident.
    socket.on('incident:join', (incidentId) => {
      const incident = Incident.findById(incidentId);
      if (!incident || !Incident.involvesOrg(incident, orgId)) {
        socket.emit('error', { message: 'Not authorized to join this incident channel' });
        return;
      }
      socket.join(`incident:${incidentId}`);
    });

    socket.on('incident:leave', (incidentId) => {
      socket.leave(`incident:${incidentId}`);
    });

    socket.on('message:send', (payload, ack) => {
      try {
        const now = Date.now();
        while (messageTimestamps.length && now - messageTimestamps[0] > MESSAGE_WINDOW_MS) {
          messageTimestamps.shift();
        }
        if (messageTimestamps.length >= MESSAGE_LIMIT) {
          return ack?.({ error: 'You are sending messages too quickly. Please slow down.' });
        }

        const { incidentId, content } = payload || {};
        if (!incidentId || !content || typeof content !== 'string' || content.trim().length === 0) {
          return ack?.({ error: 'incidentId and non-empty content are required' });
        }
        if (content.length > 5000) {
          return ack?.({ error: 'Message too long' });
        }

        const incident = Incident.findById(incidentId);
        if (!incident || !Incident.involvesOrg(incident, orgId)) {
          return ack?.({ error: 'Not authorized to message on this incident' });
        }

        messageTimestamps.push(now);

        const message = Message.create({
          id: uuidv4(),
          incidentId,
          senderId: userId,
          orgId,
          content: content.trim(),
        });

        recordAudit({ userId, orgId, action: 'message_sent', targetType: 'incident', targetId: incidentId, ip: socket.handshake.address });

        const enriched = { ...message, sender_email: email };
        io.to(`incident:${incidentId}`).emit('message:new', enriched);
        return ack?.({ success: true, message: enriched });
      } catch (err) {
        logger.error('message:send failed', { error: err.message });
        return ack?.({ error: 'Failed to send message' });
      }
    });

    socket.on('disconnect', () => {
      logger.info('Socket disconnected', { userId, orgId });
    });
  });

  // Helpers used by REST routes to push realtime updates without
  // duplicating room-targeting logic everywhere.
  io.emitAlertEvent = (alert, eventType) => {
    // Owning org always sees it.
    io.to(`org:${alert.org_id}`).emit('alert:event', { type: eventType, alert });

    // Partner org only sees it once explicitly marked shared.
    if (alert.shared) {
      io.sockets.adapter.rooms.forEach((_members, room) => {
        if (room.startsWith('org:') && room !== `org:${alert.org_id}`) {
          io.to(room).emit('alert:event', { type: eventType, alert });
        }
      });
    }
  };

  io.emitIncidentEvent = (incident, eventType) => {
    io.to(`org:${incident.origin_org_id}`).emit('incident:event', { type: eventType, incident });
    io.to(`org:${incident.partner_org_id}`).emit('incident:event', { type: eventType, incident });
    io.to(`incident:${incident.id}`).emit('incident:event', { type: eventType, incident });
  };

  return io;
}

module.exports = initSockets;
