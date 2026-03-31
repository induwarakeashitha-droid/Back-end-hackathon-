// src/controllers/pest.controller.js
const { query } = require('../config/database');
const { success, created, notFound, forbidden, paginate } = require('../utils/response');

// ─── Get all pest/disease catalog ────────────────────────────────────────────
exports.getPestCatalog = async (req, res, next) => {
  try {
    const { search, crop_id, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const params = [];
    let filters = 'WHERE 1=1';

    if (search) { params.push(`%${search}%`); filters += ` AND pd.hazzard_name ILIKE $${params.length}`; }
    if (crop_id) { params.push(crop_id); filters += ` AND pd.crop_id = $${params.length}`; }

    const countRes = await query(`SELECT COUNT(*) FROM pest_disease_catalog pd ${filters}`, params);
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
    const result = await query(
      `SELECT pd.*, c.name AS crop_name
       FROM pest_disease_catalog pd
       LEFT JOIN crop c ON c.id = pd.crop_id
       ${filters}
       ORDER BY pd.hazzard_name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return paginate(res, result.rows, total, page, limit, 'Pest catalog fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get single pest/disease ──────────────────────────────────────────────────
exports.getPest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT pd.*, c.name AS crop_name FROM pest_disease_catalog pd
       LEFT JOIN crop c ON c.id = pd.crop_id WHERE pd.id = $1`,
      [id]
    );
    if (!result.rows[0]) return notFound(res, 'Pest/Disease');
    return success(res, result.rows[0], 'Pest details fetched');
  } catch (err) {
    next(err);
  }
};

// ─── AI Pest Diagnosis (text-based symptom matching) ────────────────────────
exports.diagnosePest = async (req, res, next) => {
  try {
    const { symptoms, crop_id } = req.body;

    if (!symptoms) {
      return res.status(400).json({ status: 'error', message: 'symptoms field is required' });
    }

    // Keyword-based matching from DB (simple NLP)
    const keywords = symptoms.toLowerCase().split(/[\s,]+/).filter(w => w.length > 3);
    const params = [];
    let cropFilter = '';

    if (crop_id) { params.push(crop_id); cropFilter = `AND (pd.crop_id = $${params.length} OR pd.crop_id IS NULL)`; }

    // Build OR conditions for symptom keywords
    const symptomConditions = keywords.map((kw, i) => {
      params.push(`%${kw}%`);
      return `pd.symptoms ILIKE $${params.length}`;
    });

    const whereClause = symptomConditions.length > 0
      ? `WHERE (${symptomConditions.join(' OR ')}) ${cropFilter}`
      : `WHERE 1=1 ${cropFilter}`;

    const result = await query(
      `SELECT pd.*, c.name AS crop_name,
              (${symptomConditions.map((_, i) => `CASE WHEN pd.symptoms ILIKE $${params.length - symptomConditions.length + i + 1} THEN 1 ELSE 0 END`).join(' + ')}) AS match_count
       FROM pest_disease_catalog pd
       LEFT JOIN crop c ON c.id = pd.crop_id
       ${whereClause}
       ORDER BY match_count DESC
       LIMIT 5`,
      params
    );

    // Also get natural hazard guidelines
    const hazards = await query(
      `SELECT * FROM natural_hazard_guideline
       WHERE description ILIKE ANY($1)
       LIMIT 3`,
      [keywords.map(k => `%${k}%`)]
    );

    return success(res, {
      matched_pests: result.rows,
      related_hazards: hazards.rows,
      searched_keywords: keywords,
      disclaimer: 'AI diagnosis is advisory only. Consult a local agriculture officer for confirmation.',
    }, 'Diagnosis complete');
  } catch (err) {
    next(err);
  }
};

// ─── Get alerts for user's lands ─────────────────────────────────────────────
exports.getAlerts = async (req, res, next) => {
  try {
    const { unread_only = false, page = 1, limit = 30 } = req.query;
    const offset = (page - 1) * limit;

    // Get all land IDs for this user
    const landsRes = await query(`SELECT id FROM land WHERE user_id = $1`, [req.user.id]);
    const landIds = landsRes.rows.map(r => r.id);

    if (!landIds.length) return success(res, [], 'No alerts — no lands registered');

    const params = [landIds];
    let filter = '';
    if (unread_only === 'true') { filter = 'AND a.is_read = FALSE'; }

    const countRes = await query(
      `SELECT COUNT(*) FROM alert a WHERE a.land_id = ANY($1) ${filter}`, params
    );
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
    const result = await query(
      `SELECT a.*, l.nickname AS land_name
       FROM alert a
       LEFT JOIN land l ON l.id = a.land_id
       WHERE a.land_id = ANY($1) ${filter}
       ORDER BY a.created_at DESC
       LIMIT $2 OFFSET $3`,
      params
    );

    return paginate(res, result.rows, total, page, limit, 'Alerts fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Mark alert as read ───────────────────────────────────────────────────────
exports.markAlertRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify ownership via land
    const alertRes = await query(
      `SELECT a.*, l.user_id FROM alert a LEFT JOIN land l ON l.id = a.land_id WHERE a.id = $1`, [id]
    );
    if (!alertRes.rows[0]) return notFound(res, 'Alert');
    if (alertRes.rows[0].user_id !== req.user.id) return forbidden(res);

    await query(`UPDATE alert SET is_read = TRUE WHERE id = $1`, [id]);
    return success(res, {}, 'Alert marked as read');
  } catch (err) {
    next(err);
  }
};

// ─── Mark all alerts as read ─────────────────────────────────────────────────
exports.markAllAlertsRead = async (req, res, next) => {
  try {
    const landsRes = await query(`SELECT id FROM land WHERE user_id = $1`, [req.user.id]);
    const landIds = landsRes.rows.map(r => r.id);
    if (!landIds.length) return success(res, {}, 'No alerts to mark');

    const result = await query(
      `UPDATE alert SET is_read = TRUE WHERE land_id = ANY($1) AND is_read = FALSE`,
      [landIds]
    );

    return success(res, { updated: result.rowCount }, `${result.rowCount} alerts marked as read`);
  } catch (err) {
    next(err);
  }
};

// ─── Create alert (system/internal use) ──────────────────────────────────────
exports.createAlert = async (req, res, next) => {
  try {
    const { land_id, cultivation_id, alert_type, message, severity = 'info' } = req.body;

    const result = await query(
      `INSERT INTO alert (land_id, cultivation_id, alert_type, message, severity)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [land_id, cultivation_id, alert_type, message, severity]
    );

    return created(res, result.rows[0], 'Alert created');
  } catch (err) {
    next(err);
  }
};

// ─── Get natural hazard guidelines ───────────────────────────────────────────
exports.getHazardGuidelines = async (req, res, next) => {
  try {
    const { type } = req.query;
    const params = [];
    let filter = '';
    if (type) { params.push(type); filter = `WHERE hazard_type = $1`; }

    const result = await query(`SELECT * FROM natural_hazard_guideline ${filter} ORDER BY hazard_type`, params);
    return success(res, result.rows, 'Hazard guidelines fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Weather-based alert trigger (called by cron/webhook) ───────────────────
exports.triggerWeatherAlert = async (req, res, next) => {
  try {
    const { land_id, hazard_type, message, severity = 'warning' } = req.body;

    // Get hazard guideline
    const guideRes = await query(
      `SELECT * FROM natural_hazard_guideline WHERE hazard_type = $1 LIMIT 1`, [hazard_type]
    );

    const fullMessage = guideRes.rows[0]
      ? `${message} — ${guideRes.rows[0].prevention_measures}`
      : message;

    const alert = await query(
      `INSERT INTO alert (land_id, alert_type, message, severity)
       VALUES ($1, 'weather', $2, $3) RETURNING *`,
      [land_id, fullMessage, severity]
    );

    return created(res, alert.rows[0], 'Weather alert triggered');
  } catch (err) {
    next(err);
  }
};
