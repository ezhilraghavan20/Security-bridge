const express = require('express');
const { param } = require('express-validator');

const Incident = require('../models/Incident');
const Message = require('../models/Message');
const validate = require('../middleware/validate');
const { requireAuth, enforcePasswordChange } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);
router.use(enforcePasswordChange);

// GET /api/messages/:incidentId - message history for a joint incident.
// New messages are sent/received live over the socket; this endpoint just
// backfills history when a client opens the incident.
router.get('/:incidentId', [param('incidentId').isUUID()], validate, (req, res) => {
  const incident = Incident.findById(req.params.incidentId);
  if (!incident || !Incident.involvesOrg(incident, req.user.orgId)) {
    return res.status(404).json({ error: 'Incident not found' });
  }
  res.json({ messages: Message.forIncident(req.params.incidentId) });
});

module.exports = router;
