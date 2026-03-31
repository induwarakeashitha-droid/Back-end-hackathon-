// src/routes/dashboard.routes.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const { protect } = require('../middleware/auth');

router.use(protect);

// @GET /api/dashboard
router.get('/', dashboardController.getDashboard);

module.exports = router;
