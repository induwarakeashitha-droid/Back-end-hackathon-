// src/routes/crop.routes.js
const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const cropController = require('../controllers/crop.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

// ─── Crop catalog ─────────────────────────────────────────────────────────────

// @GET /api/crops
router.get('/', cropController.getCrops);

// @GET /api/crops/:id
router.get('/:id',
  param('id').isUUID().withMessage('Invalid crop ID'),
  validate,
  cropController.getCrop
);

// ─── Recommendations ──────────────────────────────────────────────────────────

// @GET /api/crops/recommend/:land_id
// AI-powered crop recommendations for a specific land
router.get('/recommend/:land_id',
  param('land_id').isUUID().withMessage('Invalid land ID'),
  validate,
  cropController.getRecommendations
);

// ─── Cultivation plans ────────────────────────────────────────────────────────

// @POST /api/crops/cultivation
// Create a cultivation plan + auto-generate task schedule
router.post('/cultivation',
  [
    body('land_id').isUUID().withMessage('Invalid land ID'),
    body('crop_id').isUUID().withMessage('Invalid crop ID'),
    body('planted_date').isDate().withMessage('Valid planted date required (YYYY-MM-DD)'),
  ],
  validate,
  cropController.createCultivationPlan
);

// @GET /api/crops/cultivation/:land_id
router.get('/cultivation/:land_id',
  param('land_id').isUUID().withMessage('Invalid land ID'),
  validate,
  cropController.getCultivationPlans
);

// ─── Task schedule ────────────────────────────────────────────────────────────

// @GET /api/crops/tasks/:plan_id
router.get('/tasks/:plan_id',
  param('plan_id').isUUID().withMessage('Invalid plan ID'),
  validate,
  cropController.getTaskSchedule
);

// @PATCH /api/crops/tasks/:task_id/status
router.patch('/tasks/:task_id/status',
  [
    param('task_id').isUUID().withMessage('Invalid task ID'),
    body('status').isIn(['pending', 'done', 'skipped']).withMessage('Status must be pending, done, or skipped'),
  ],
  validate,
  cropController.updateTaskStatus
);

// ─── Harvest ──────────────────────────────────────────────────────────────────

// @POST /api/crops/harvest/:plan_id
router.post('/harvest/:plan_id',
  [
    param('plan_id').isUUID().withMessage('Invalid plan ID'),
    body('harvest_date').isDate().withMessage('Valid harvest date required'),
    body('yield_kg').isFloat({ min: 0 }).withMessage('Yield must be a positive number'),
    body('sold_price_per_kg').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  ],
  validate,
  cropController.recordHarvest
);

module.exports = router;
