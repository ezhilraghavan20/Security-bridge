const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, param } = require('express-validator');

const Alert = require('../models/Alert');
const validate = require('../middleware/validate');
const { requireAuth, enforcePasswordChange } = require('../middleware/auth');
const { recordAudit } = require('../utils/audit');
const { parsePagination } = require('../utils/pagination');

const router = express.Router();
router.use(requireAuth);
router.use(enforcePasswordChange);

// GET /api/alerts?limit=&offset= - own org's alerts + partner's alerts marked shared
router.get('/', (req, res) => {
  const { limit, offset } = parsePagination(req.query);
  res.json({
    alerts: Alert.visibleTo(req.user.orgId, { limit, offset }),
    total: Alert.countVisibleTo(req.user.orgId),
    limit,
    offset,
  });
});

router.post(
  '/',
  [
    body('title').isString().trim().isLength({ min: 3, max: 200 }),
    body('description').isString().trim().isLength({ min: 1, max: 5000 }),
    body('severity').isIn(['low', 'medium', 'high', 'critical']),
    body('iocType').optional().isString().trim().isLength({ max: 50 }),
    body('iocValue').optional().isString().trim().isLength({ max: 500 }),
    body('shared').optional().isBoolean(),
  ],
  validate,
  (req, res) => {
    const { title, description, severity, iocType, iocValue, shared } = req.body;
    const alert = Alert.create({
      id: uuidv4(),
      orgId: req.user.orgId,
      createdBy: req.user.sub,
      title,
      description,
      severity,
      iocType,
      iocValue,
      shared: !!shared,
    });

    recordAudit({
      userId: req.user.sub,
      orgId: req.user.orgId,
      action: 'alert_created',
      targetType: 'alert',
      targetId: alert.id,
      metadata: { shared: !!shared, severity },
      ip: req.ip,
    });

    req.app.get('io').emitAlertEvent(alert, 'created');
    res.status(201).json({ alert });
  }
);

router.patch(
  '/:id/status',
  [param('id').isUUID(), body('status').isIn(['open', 'investigating', 'resolved', 'false_positive'])],
  validate,
  (req, res) => {
    const alert = Alert.findById(req.params.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    if (alert.org_id !== req.user.orgId && !alert.shared) {
      return res.status(403).json({ error: 'Not authorized to modify this alert' });
    }

    const updated = Alert.updateStatus(req.params.id, req.body.status);
    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: 'alert_status_changed', targetType: 'alert', targetId: alert.id, metadata: { status: req.body.status }, ip: req.ip });
    req.app.get('io').emitAlertEvent(updated, 'updated');
    res.json({ alert: updated });
  }
);

// Only the owning org can decide to share an alert across the bridge.
router.patch(
  '/:id/share',
  [param('id').isUUID(), body('shared').isBoolean()],
  validate,
  (req, res) => {
    const alert = Alert.findById(req.params.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    if (alert.org_id !== req.user.orgId) {
      return res.status(403).json({ error: 'Only the owning organization can change sharing status' });
    }

    const updated = Alert.setShared(req.params.id, req.body.shared);
    recordAudit({ userId: req.user.sub, orgId: req.user.orgId, action: req.body.shared ? 'alert_shared' : 'alert_unshared', targetType: 'alert', targetId: alert.id, ip: req.ip });
    req.app.get('io').emitAlertEvent(updated, req.body.shared ? 'shared' : 'unshared');
    res.json({ alert: updated });
  }
);

module.exports = router;
