// src/routes/market.routes.js
const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const marketController = require('../controllers/market.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.use(protect);

// @GET /api/market/prices
// Get all market prices (filtered)
router.get('/prices', marketController.getMarketPrices);

// @GET /api/market/summary
// Latest price per crop with trend indicator
router.get('/summary', marketController.getMarketSummary);

// @GET /api/market/history/:crop_id
// Price history chart data for a crop
router.get('/history/:crop_id', marketController.getPriceHistory);

// @GET /api/market/profit-projection
// Profit projector: ?crop_id=&hectarage=&location=
router.get('/profit-projection',
  [
    query('crop_id').isUUID().withMessage('Valid crop ID required'),
    query('hectarage').isFloat({ min: 0.01 }).withMessage('Hectarage must be a positive number'),
  ],
  validate,
  marketController.profitProjection
);

// @POST /api/market/prices
// Add market price entry (data admin route — can be secured further)
router.post('/prices',
  [
    body('crop_id').isUUID().withMessage('Valid crop ID required'),
    body('market_location').trim().notEmpty().withMessage('Market location required'),
    body('recorded_date').isDate().withMessage('Valid date required (YYYY-MM-DD)'),
    body('price_per_kg').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  ],
  validate,
  marketController.addMarketPrice
);

module.exports = router;
