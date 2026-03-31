// src/routes/pest.routes.js
const express = require('express');
const router = express.Router();
const { body, param } = require('express-validator');
const pestController = require('../controllers/pest.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

// ─── Pest catalog ─────────────────────────────────────────────────────────────

// @GET /api/pests
router.get('/', pestController.getPestCatalog);

// @GET /api/pests/:id
router.get('/:id',
  param('id').isUUID().withMessage('Invalid pest ID'),
  validate,
  pestController.getPest
);

// @POST /api/pests/diagnose
// Symptom-based AI diagnosis
router.post('/diagnose',
  [
    body('symptoms').trim().notEmpty().withMessage('Describe the symptoms observed'),
    body('crop_id').optional().isUUID().withMessage('Invalid crop ID'),
  ],
  validate,
  pestController.diagnosePest
);

// ─── Alerts ───────────────────────────────────────────────────────────────────

// @GET /api/pests/alerts
router.get('/alerts/all', pestController.getAlerts);

// @PATCH /api/pests/alerts/:id/read
router.patch('/alerts/:id/read',
  param('id').isUUID().withMessage('Invalid alert ID'),
  validate,
  pestController.markAlertRead
);

// @POST /api/pests/alerts/read-all
router.post('/alerts/read-all', pestController.markAllAlertsRead);

// @POST /api/pests/alerts
// Create alert (internal / admin)
router.post('/alerts',
  [
    body('alert_type').isIn(['weather', 'pest', 'market', 'task', 'system']),
    body('message').trim().notEmpty().withMessage('Alert message is required'),
    body('severity').optional().isIn(['info', 'warning', 'critical']),
  ],
  validate,
  pestController.createAlert
);

// @POST /api/pests/alerts/weather
// Trigger a weather-based alert (from weather API cron)
router.post('/alerts/weather',
  [
    body('land_id').isUUID().withMessage('Valid land ID required'),
    body('hazard_type').isIn(['drought', 'flood', 'heavy_rain', 'heat_wave', 'cold_wave', 'strong_wind']),
    body('message').trim().notEmpty(),
    body('severity').optional().isIn(['info', 'warning', 'critical']),
  ],
  validate,
  pestController.triggerWeatherAlert
);

// ─── Hazard guidelines ────────────────────────────────────────────────────────

// @GET /api/pests/hazards
router.get('/hazards/guidelines', pestController.getHazardGuidelines);

module.exports = router;
