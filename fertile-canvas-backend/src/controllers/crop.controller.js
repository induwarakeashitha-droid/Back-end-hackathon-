// src/controllers/crop.controller.js
const { query, withTransaction } = require('../config/database');
const { success, created, notFound, forbidden, paginate } = require('../utils/response');

// ─── Get all crops (with optional filter) ────────────────────────────────────
exports.getCrops = async (req, res, next) => {
  try {
    const { page = 1, limit = 30, search } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '';
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE c.name ILIKE $${params.length} OR c.scientific_name ILIKE $${params.length}`;
    }

    const countRes = await query(`SELECT COUNT(*) FROM crop c ${whereClause}`, params);
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
    const result = await query(
      `SELECT c.*, 
              ARRAY_AGG(DISTINCT aer.name) FILTER (WHERE aer.name IS NOT NULL) AS suitable_aer_zones
       FROM crop c
       LEFT JOIN crop_aer_suitability cas ON cas.crop_id = c.id
       LEFT JOIN agro_ecological_region aer ON aer.id = cas.aer_id
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return paginate(res, result.rows, total, page, limit, 'Crops fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get single crop details ─────────────────────────────────────────────────
exports.getCrop = async (req, res, next) => {
  try {
    const { id } = req.params;

    const cropRes = await query(`SELECT * FROM crop WHERE id = $1`, [id]);
    if (!cropRes.rows[0]) return notFound(res, 'Crop');

    const fertPlan = await query(
      `SELECT cfp.*, fc.name AS fertilizer_name, fc.type AS fertilizer_type,
              fc.nitrogen_content, fc.phosphorus_content, fc.potassium_content
       FROM crop_fertilizers_plan cfp
       JOIN fertilizers_catalog fc ON fc.id = cfp.fertilizer_id
       WHERE cfp.crop_id = $1
       ORDER BY cfp.application_stage`,
      [id]
    );

    const pests = await query(
      `SELECT * FROM pest_disease_catalog WHERE crop_id = $1`,
      [id]
    );

    const aerZones = await query(
      `SELECT aer.* FROM crop_aer_suitability cas
       JOIN agro_ecological_region aer ON aer.id = cas.aer_id
       WHERE cas.crop_id = $1`,
      [id]
    );

    const marketTrend = await query(
      `SELECT market_location, AVG(price_per_kg) AS avg_price,
              MAX(price_per_kg) AS max_price, MIN(price_per_kg) AS min_price,
              MAX(recorded_date) AS latest_date
       FROM market_price
       WHERE crop_id = $1 AND recorded_date >= NOW() - INTERVAL '30 days'
       GROUP BY market_location`,
      [id]
    );

    return success(res, {
      ...cropRes.rows[0],
      fertilizer_plan: fertPlan.rows,
      pests_and_diseases: pests.rows,
      suitable_aer_zones: aerZones.rows,
      market_trend_30d: marketTrend.rows,
    }, 'Crop details fetched');
  } catch (err) {
    next(err);
  }
};

// ─── AI Crop Recommendation Engine ───────────────────────────────────────────
// Scores crops based on: soil pH match, AER zone match, water source, market price
exports.getRecommendations = async (req, res, next) => {
  try {
    const { land_id } = req.params;

    // Verify land ownership
    const landRes = await query(
      `SELECT l.*, st.default_ph_min, st.default_ph_max, aer.name AS aer_name
       FROM land l
       LEFT JOIN soil_type st ON st.id = l.soil_type_id
       LEFT JOIN agro_ecological_region aer ON aer.id = l.aer_id
       WHERE l.id = $1`,
      [land_id]
    );

    if (!landRes.rows[0]) return notFound(res, 'Land');
    if (landRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const land = landRes.rows[0];
    const landPH = parseFloat(land.ph) || parseFloat(land.default_ph_min) || 6.0;

    // Fetch all crops with market data
    const cropsRes = await query(
      `SELECT c.*,
              ARRAY_AGG(DISTINCT cas.aer_id) FILTER (WHERE cas.aer_id IS NOT NULL) AS suitable_aer_ids,
              AVG(mp.price_per_kg) AS avg_market_price,
              COUNT(mp.id) AS market_data_points
       FROM crop c
       LEFT JOIN crop_aer_suitability cas ON cas.crop_id = c.id
       LEFT JOIN market_price mp ON mp.crop_id = c.id
         AND mp.recorded_date >= NOW() - INTERVAL '30 days'
       GROUP BY c.id`
    );

    const crops = cropsRes.rows;

    // Score each crop
    const scored = crops.map(crop => {
      let score = 0;
      const reasons = [];
      const warnings = [];

      // 1. pH compatibility (0-30 points)
      const phMin = parseFloat(crop.ideal_ph_min);
      const phMax = parseFloat(crop.ideal_ph_max);
      if (landPH >= phMin && landPH <= phMax) {
        score += 30;
        reasons.push('Soil pH is optimal for this crop');
      } else {
        const phDiff = Math.min(Math.abs(landPH - phMin), Math.abs(landPH - phMax));
        if (phDiff <= 0.5) {
          score += 15;
          warnings.push(`Soil pH (${landPH}) is slightly outside optimal range (${phMin}-${phMax})`);
        } else {
          warnings.push(`Soil pH mismatch: Land pH ${landPH}, crop needs ${phMin}-${phMax}`);
        }
      }

      // 2. AER zone suitability (0-25 points)
      if (land.aer_id && crop.suitable_aer_ids?.includes(land.aer_id)) {
        score += 25;
        reasons.push(`Suitable for ${land.aer_name} agro-ecological zone`);
      } else if (!crop.suitable_aer_ids?.length) {
        score += 10; // No zone restriction = can grow anywhere
        reasons.push('No zone restriction — adaptable crop');
      }

      // 3. Water source match (0-20 points)
      if (land.water_source === 'irrigation_tank' || land.water_source === 'river' || land.water_source === 'canal') {
        score += 20;
        reasons.push('Reliable water source available');
      } else if (land.water_source === 'rain_fed') {
        const weeklyRain = 30; // Assumption: average LK weekly rainfall
        if (parseFloat(crop.water_req_mm_per_week) <= weeklyRain) {
          score += 15;
          reasons.push('Water requirement matches rain-fed conditions');
        } else {
          score += 5;
          warnings.push('High water requirement — may struggle in rain-fed conditions');
        }
      } else {
        score += 10;
      }

      // 4. Market profitability (0-25 points)
      const avgPrice = parseFloat(crop.avg_market_price) || 0;
      const expectedRevenue = avgPrice * parseFloat(crop.expected_yield_per_acre_kg);
      if (avgPrice > 0) {
        if (expectedRevenue > 100000) { score += 25; reasons.push('High profit potential based on market data'); }
        else if (expectedRevenue > 50000) { score += 15; reasons.push('Good profit potential'); }
        else { score += 5; }
      } else {
        warnings.push('Insufficient market price data available');
      }

      // Profitability score (LKR per acre)
      const profitability_score = Math.round(avgPrice * parseFloat(crop.expected_yield_per_acre_kg));

      return {
        crop_id: crop.id,
        name: crop.name,
        scientific_name: crop.scientific_name,
        score: Math.min(100, score),
        profitability_score,
        avg_market_price: avgPrice > 0 ? Math.round(avgPrice * 100) / 100 : null,
        expected_yield_per_acre_kg: crop.expected_yield_per_acre_kg,
        growing_duration_days: crop.growing_duration_days,
        water_req_mm_per_week: crop.water_req_mm_per_week,
        image_url: crop.image_url,
        reasons,
        warnings,
      };
    });

    // Sort by score descending, take top 6
    const recommendations = scored
      .filter(c => c.score > 20)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    return success(res, {
      land: {
        id: land.id,
        nickname: land.nickname,
        ph: landPH,
        aer_name: land.aer_name,
        water_source: land.water_source,
        cultivation_type: land.cultivation_type,
      },
      recommendations,
      total_analyzed: crops.length,
    }, 'Crop recommendations generated');
  } catch (err) {
    next(err);
  }
};

// ─── Create cultivation plan ──────────────────────────────────────────────────
exports.createCultivationPlan = async (req, res, next) => {
  try {
    const { land_id, crop_id, planted_date } = req.body;

    // Verify land ownership
    const landRes = await query(`SELECT user_id FROM land WHERE id = $1`, [land_id]);
    if (!landRes.rows[0]) return notFound(res, 'Land');
    if (landRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const result = await withTransaction(async (client) => {
      // Create cultivation plan
      const plan = await client.query(
        `INSERT INTO cultivation_plan (land_id, crop_id, planted_date, status)
         VALUES ($1, $2, $3, 'active')
         RETURNING *`,
        [land_id, crop_id, planted_date]
      );

      // Auto-generate task schedule from crop's growing duration
      const cropRes = await client.query(
        `SELECT growing_duration_days FROM crop WHERE id = $1`, [crop_id]
      );
      const crop = cropRes.rows[0];
      const start = new Date(planted_date);
      const tasks = [];

      if (crop) {
        const duration = crop.growing_duration_days;
        const taskDefs = [
          { type: 'soil_prep', dayOffset: -7, notes: 'Prepare and till the soil before planting' },
          { type: 'sowing', dayOffset: 0, notes: 'Sow seeds or transplant seedlings' },
          { type: 'irrigation', dayOffset: 3, notes: 'First irrigation after planting' },
          { type: 'fertilize', dayOffset: 14, notes: 'Apply basal fertilizer' },
          { type: 'monitoring', dayOffset: 21, notes: 'Inspect for pests and diseases' },
          { type: 'irrigation', dayOffset: 30, notes: 'Regular irrigation check' },
          { type: 'fertilize', dayOffset: 45, notes: 'Apply top-dress fertilizer' },
          { type: 'monitoring', dayOffset: 60, notes: 'Mid-season pest monitoring' },
          { type: 'harvest', dayOffset: duration, notes: 'Expected harvest date' },
        ];

        for (const t of taskDefs) {
          const schedDate = new Date(start);
          schedDate.setDate(schedDate.getDate() + t.dayOffset);
          const task = await client.query(
            `INSERT INTO task_schedule (cultivation_id, task_type, scheduled_date, notes)
             VALUES ($1, $2, $3, $4) RETURNING *`,
            [plan.rows[0].id, t.type, schedDate.toISOString().split('T')[0], t.notes]
          );
          tasks.push(task.rows[0]);
        }
      }

      return { plan: plan.rows[0], tasks };
    });

    return created(res, result, 'Cultivation plan created with task schedule');
  } catch (err) {
    next(err);
  }
};

// ─── Get cultivation plans for a land ────────────────────────────────────────
exports.getCultivationPlans = async (req, res, next) => {
  try {
    const { land_id } = req.params;

    const landRes = await query(`SELECT user_id FROM land WHERE id = $1`, [land_id]);
    if (!landRes.rows[0]) return notFound(res, 'Land');
    if (landRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const result = await query(
      `SELECT cp.*, c.name AS crop_name, c.image_url AS crop_image,
              c.growing_duration_days,
              (SELECT COUNT(*) FROM task_schedule ts WHERE ts.cultivation_id = cp.id AND ts.status = 'done') AS tasks_done,
              (SELECT COUNT(*) FROM task_schedule ts WHERE ts.cultivation_id = cp.id) AS tasks_total
       FROM cultivation_plan cp
       JOIN crop c ON c.id = cp.crop_id
       WHERE cp.land_id = $1
       ORDER BY cp.created_at DESC`,
      [land_id]
    );

    return success(res, result.rows, 'Cultivation plans fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get task schedule for a cultivation plan ────────────────────────────────
exports.getTaskSchedule = async (req, res, next) => {
  try {
    const { plan_id } = req.params;

    const planRes = await query(
      `SELECT cp.*, l.user_id FROM cultivation_plan cp JOIN land l ON l.id = cp.land_id WHERE cp.id = $1`,
      [plan_id]
    );
    if (!planRes.rows[0]) return notFound(res, 'Cultivation plan');
    if (planRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const tasks = await query(
      `SELECT ts.*,
              pd.hazzard_name AS pest_name,
              fc.name AS fertilizer_name
       FROM task_schedule ts
       LEFT JOIN pest_disease_catalog pd ON pd.id = ts.pest_disease_catalog_id
       LEFT JOIN fertilizers_catalog fc ON fc.id = ts.fertilizer_catalog_id
       WHERE ts.cultivation_id = $1
       ORDER BY ts.scheduled_date`,
      [plan_id]
    );

    return success(res, tasks.rows, 'Task schedule fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Update task status ──────────────────────────────────────────────────────
exports.updateTaskStatus = async (req, res, next) => {
  try {
    const { task_id } = req.params;
    const { status, notes } = req.body;

    const taskRes = await query(
      `SELECT ts.*, l.user_id FROM task_schedule ts
       JOIN cultivation_plan cp ON cp.id = ts.cultivation_id
       JOIN land l ON l.id = cp.land_id
       WHERE ts.id = $1`,
      [task_id]
    );
    if (!taskRes.rows[0]) return notFound(res, 'Task');
    if (taskRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const result = await query(
      `UPDATE task_schedule SET status = $1, notes = COALESCE($2, notes) WHERE id = $3 RETURNING *`,
      [status, notes, task_id]
    );

    return success(res, result.rows[0], 'Task updated');
  } catch (err) {
    next(err);
  }
};

// ─── Record harvest ──────────────────────────────────────────────────────────
exports.recordHarvest = async (req, res, next) => {
  try {
    const { plan_id } = req.params;
    const { harvest_date, yield_kg, sold_price_per_kg, notes } = req.body;

    const planRes = await query(
      `SELECT cp.*, l.user_id FROM cultivation_plan cp JOIN land l ON l.id = cp.land_id WHERE cp.id = $1`,
      [plan_id]
    );
    if (!planRes.rows[0]) return notFound(res, 'Cultivation plan');
    if (planRes.rows[0].user_id !== req.user.id) return forbidden(res);

    const result = await withTransaction(async (client) => {
      const harvest = await client.query(
        `INSERT INTO harvest_record (cultivation_id, harvest_date, yield_kg, sold_price_per_kg, notes)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [plan_id, harvest_date, yield_kg, sold_price_per_kg, notes]
      );
      await client.query(
        `UPDATE cultivation_plan SET status = 'completed' WHERE id = $1`,
        [plan_id]
      );
      return harvest.rows[0];
    });

    return created(res, result, 'Harvest recorded');
  } catch (err) {
    next(err);
  }
};
