// src/routes/land.routes.js
const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const landController = require('../controllers/land.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

// All land routes require authentication
router.use(protect);

// ─── Reference data (no ID needed) ───────────────────────────────────────────

// @GET /api/lands/soil-types
router.get('/soil-types', landController.getSoilTypes);

// @GET /api/lands/aer-regions
router.get('/aer-regions', landController.getAERRegions);

// ─── Land CRUD ────────────────────────────────────────────────────────────────

// @GET /api/lands
router.get('/', landController.getMyLands);

// @POST /api/lands
router.post('/',
  [
    body('nickname').trim().notEmpty().withMessage('Land nickname is required').isLength({ max: 100 }),
    body('latitude').optional().isFloat({ min: 5.9, max: 9.9 }).withMessage('Invalid latitude for Sri Lanka'),
    body('longitude').optional().isFloat({ min: 79.5, max: 82.0 }).withMessage('Invalid longitude for Sri Lanka'),
    body('total_area_acres').optional().isFloat({ min: 0.01 }).withMessage('Area must be positive'),
    body('ph').optional().isFloat({ min: 3.0, max: 10.0 }).withMessage('pH must be between 3 and 10'),
    body('water_source').optional().isIn(['rain_fed', 'irrigation_tank', 'river', 'well', 'canal']),
    body('terrain_type').optional().isIn(['flat_plain', 'undulating', 'sloping', 'highland']),
    body('cultivation_type').optional().isIn(['lowland', 'highland']),
  ],
  validate,
  landController.createLand
);

// @GET /api/lands/:id
router.get('/:id',
  param('id').isUUID().withMessage('Invalid land ID'),
  validate,
  landController.getLand
);

// @PATCH /api/lands/:id
router.patch('/:id',
  [
    param('id').isUUID().withMessage('Invalid land ID'),
    body('ph').optional().isFloat({ min: 3.0, max: 10.0 }),
    body('water_source').optional().isIn(['rain_fed', 'irrigation_tank', 'river', 'well', 'canal']),
    body('terrain_type').optional().isIn(['flat_plain', 'undulating', 'sloping', 'highland']),
    body('cultivation_type').optional().isIn(['lowland', 'highland']),
  ],
  validate,
  landController.updateLand
);

// @DELETE /api/lands/:id
router.delete('/:id',
  param('id').isUUID().withMessage('Invalid land ID'),
  validate,
  landController.deleteLand
);

// @PATCH /api/lands/:id/soil
router.patch('/:id/soil',
  [
    param('id').isUUID().withMessage('Invalid land ID'),
    body('ph').optional().isFloat({ min: 3.0, max: 10.0 }).withMessage('pH must be between 3 and 10'),
    body('soil_type_id').optional().isUUID().withMessage('Invalid soil type ID'),
  ],
  validate,
  landController.updateSoilReport
);

module.exports = router;
