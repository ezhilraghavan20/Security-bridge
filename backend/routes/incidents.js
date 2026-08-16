const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, param } = require('express-validator');

const Incident = require('../models/Incident');
const Organization = require('../models/Organization');
const validate = require('../middleware/validate');
const { requireAuth, enforcePasswordChange } = require('../middleware/auth');
const { recordAudit } = require('../utils/audit');
const { parsePagination } = require('../utils/pagination');

const router = express.Router();
router.use(requireAuth);
router.use(enforcePasswordChange);

router.get('/', (req, res) => {
  const { limit, offset } = parsePagination(req.query);
  res.json({
    incidents: Incident.visibleTo(req.user.orgId, { limit, offset }),
    total: Incident.countVisibleTo(req.user.orgId),
    limit,
    offset,
  });
});

router.get('/:id', [param('id').isUUID()], validate, (req, res) => {
  const incident = Incident.findById(req.params.id);
  if (!incident || !Incident.involvesOrg(incident, req.user.orgId)) {
    return res.status(404).json({ error: 'Incident not found' });
  }
  res.json({ incident });
});

router.post(
  '/',
  [
    body('title').isString().trim().isLength({ min: 3, max: 200 }),
    body('description').isString().trim().isLength({ min: 1, max: 5000 }),
    body('severity').isIn(['low', 'medium', 'high', 'critical']),
  ],
  validate,
  (req, res) => {
    const partner = Organization.partnerOf(req.user.orgId);
    if (!partner) return res.status(500).json({ error: 'No partner organization configured' });

    const incident = Incident.create({
      id: uuidv4(),
      title: req.body.title,
      description: req.body.description,
      severity: req.body.severity,
      originOrgId: req.user.orgId,
      partnerOrgId: partner.id,
      createdBy: req.user.sub,
    });

    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'incident_created', targetType: 'incident', targetId: incident.id, metadata: { severity: incident.severity }, ip: req.ip });
    req.app.get('io').emitIncidentEvent(incident, 'created');
    res.status(201).json({ incident });
  }
);

router.patch(
  '/:id/status',
  [param('id').isUUID(), body('status').isIn(['open', 'investigating', 'contained', 'resolved'])],
  validate,
  (req, res) => {
    const incident = Incident.findById(req.params.id);
    if (!incident || !Incident.involvesOrg(incident, req.user.orgId)) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = Incident.updateStatus(req.params.id, req.body.status);
    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'incident_status_changed', targetType: 'incident', targetId: incident.id, metadata: { status: req.body.status }, ip: req.ip });
    req.app.get('io').emitIncidentEvent(updated, 'updated');
    res.json({ incident: updated });
  }
);

module.exports = router;
