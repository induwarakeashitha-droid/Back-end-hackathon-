// src/controllers/land.controller.js
const { query } = require('../config/database');
const { success, created, notFound, forbidden, paginate } = require('../utils/response');

// ─── Get all lands for logged-in user ───────────────────────────────────────
exports.getMyLands = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const countRes = await query(`SELECT COUNT(*) FROM land WHERE user_id = $1`, [req.user.id]);
    const total = parseInt(countRes.rows[0].count);

    const result = await query(
      `SELECT l.*,
              st.name AS soil_type_name,
              aer.name AS aer_name
       FROM land l
       LEFT JOIN soil_type st ON st.id = l.soil_type_id
       LEFT JOIN agro_ecological_region aer ON aer.id = l.aer_id
       WHERE l.user_id = $1
       ORDER BY l.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

    return paginate(res, result.rows, total, page, limit, 'Lands fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get single land ─────────────────────────────────────────────────────────
exports.getLand = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT l.*,
              st.name AS soil_type_name, st.default_ph_min, st.default_ph_max,
              st.drainage_capacity, st.nutrient_level,
              aer.name AS aer_name, aer.description AS aer_description
       FROM land l
       LEFT JOIN soil_type st ON st.id = l.soil_type_id
       LEFT JOIN agro_ecological_region aer ON aer.id = l.aer_id
       WHERE l.id = $1`,
      [id]
    );

    if (!result.rows[0]) return notFound(res, 'Land');
    if (result.rows[0].user_id !== req.user.id) return forbidden(res);

    // Get active cultivation plans for this land
    const plans = await query(
      `SELECT cp.id, cp.planted_date, cp.status, c.name AS crop_name, c.image_url
       FROM cultivation_plan cp
       JOIN crop c ON c.id = cp.crop_id
       WHERE cp.land_id = $1 AND cp.status = 'active'`,
      [id]
    );

    return success(res, { ...result.rows[0], active_plans: plans.rows }, 'Land fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Add new land ────────────────────────────────────────────────────────────
exports.createLand = async (req, res, next) => {
  try {
    const {
      nickname, latitude, longitude, total_area_acres,
      district, gn_division, asc_division, aer_id, soil_type_id,
      ph, water_source, terrain_type, cultivation_type,
    } = req.body;

    const result = await query(
      `INSERT INTO land
        (user_id, nickname, latitude, longitude, total_area_acres,
         district, gn_division, asc_division, aer_id, soil_type_id,
         ph, water_source, terrain_type, cultivation_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        req.user.id, nickname, latitude, longitude, total_area_acres,
        district, gn_division, asc_division, aer_id, soil_type_id,
        ph, water_source, terrain_type, cultivation_type,
      ]
    );

    return created(res, result.rows[0], 'Land added successfully');
  } catch (err) {
    next(err);
  }
};

// ─── Update land ─────────────────────────────────────────────────────────────
exports.updateLand = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT user_id FROM land WHERE id = $1`, [id]);
    if (!existing.rows[0]) return notFound(res, 'Land');
    if (existing.rows[0].user_id !== req.user.id) return forbidden(res);

    const {
      nickname, latitude, longitude, total_area_acres,
      district, gn_division, asc_division, aer_id, soil_type_id,
      ph, water_source, terrain_type, cultivation_type,
    } = req.body;

    const result = await query(
      `UPDATE land SET
        nickname = COALESCE($1, nickname),
        latitude = COALESCE($2, latitude),
        longitude = COALESCE($3, longitude),
        total_area_acres = COALESCE($4, total_area_acres),
        district = COALESCE($5, district),
        gn_division = COALESCE($6, gn_division),
        asc_division = COALESCE($7, asc_division),
        aer_id = COALESCE($8, aer_id),
        soil_type_id = COALESCE($9, soil_type_id),
        ph = COALESCE($10, ph),
        water_source = COALESCE($11, water_source),
        terrain_type = COALESCE($12, terrain_type),
        cultivation_type = COALESCE($13, cultivation_type),
        updated_at = NOW()
       WHERE id = $14
       RETURNING *`,
      [nickname, latitude, longitude, total_area_acres, district, gn_division,
       asc_division, aer_id, soil_type_id, ph, water_source, terrain_type, cultivation_type, id]
    );

    return success(res, result.rows[0], 'Land updated');
  } catch (err) {
    next(err);
  }
};

// ─── Delete land ─────────────────────────────────────────────────────────────
exports.deleteLand = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT user_id FROM land WHERE id = $1`, [id]);
    if (!existing.rows[0]) return notFound(res, 'Land');
    if (existing.rows[0].user_id !== req.user.id) return forbidden(res);

    await query(`DELETE FROM land WHERE id = $1`, [id]);
    return success(res, {}, 'Land deleted');
  } catch (err) {
    next(err);
  }
};

// ─── Get soil types ──────────────────────────────────────────────────────────
exports.getSoilTypes = async (req, res, next) => {
  try {
    const result = await query(`SELECT * FROM soil_type ORDER BY name`);
    return success(res, result.rows, 'Soil types fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get AER regions ─────────────────────────────────────────────────────────
exports.getAERRegions = async (req, res, next) => {
  try {
    const result = await query(`SELECT * FROM agro_ecological_region ORDER BY name`);
    return success(res, result.rows, 'AER regions fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Update soil report for land ─────────────────────────────────────────────
exports.updateSoilReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { ph, soil_type_id } = req.body;

    const existing = await query(`SELECT user_id FROM land WHERE id = $1`, [id]);
    if (!existing.rows[0]) return notFound(res, 'Land');
    if (existing.rows[0].user_id !== req.user.id) return forbidden(res);

    const result = await query(
      `UPDATE land SET ph = COALESCE($1, ph), soil_type_id = COALESCE($2, soil_type_id), updated_at = NOW()
       WHERE id = $3 RETURNING id, ph, soil_type_id, updated_at`,
      [ph, soil_type_id, id]
    );

    return success(res, result.rows[0], 'Soil data updated');
  } catch (err) {
    next(err);
  }
};
