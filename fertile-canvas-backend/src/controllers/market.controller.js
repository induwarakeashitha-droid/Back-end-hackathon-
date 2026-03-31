// src/controllers/market.controller.js
const { query } = require('../config/database');
const { success, created, paginate } = require('../utils/response');

const MARKET_LOCATIONS = ['Dambulla', 'Piliyandala', 'Narahenpita', 'Meegoda', 'Keppetipola', 'Nuwara Eliya', 'Jaffna', 'Trincomalee'];

// ─── Get market prices (with filters) ────────────────────────────────────────
exports.getMarketPrices = async (req, res, next) => {
  try {
    const { crop_id, location, days = 30, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    const params = [`${days} days`];
    let filters = `WHERE mp.recorded_date >= NOW() - INTERVAL $1`;

    if (crop_id) { params.push(crop_id); filters += ` AND mp.crop_id = $${params.length}`; }
    if (location) { params.push(location); filters += ` AND mp.market_location ILIKE $${params.length}`; }

    const countRes = await query(`SELECT COUNT(*) FROM market_price mp ${filters}`, params);
    const total = parseInt(countRes.rows[0].count);

    params.push(limit, offset);
    const result = await query(
      `SELECT mp.*, c.name AS crop_name, c.image_url
       FROM market_price mp
       JOIN crop c ON c.id = mp.crop_id
       ${filters}
       ORDER BY mp.recorded_date DESC, c.name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return paginate(res, result.rows, total, page, limit, 'Market prices fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get market summary (latest price per crop per location) ──────────────────
exports.getMarketSummary = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT DISTINCT ON (mp.crop_id, mp.market_location)
              mp.crop_id, c.name AS crop_name, c.image_url,
              mp.market_location, mp.price_per_kg, mp.recorded_date,
              -- 7-day trend
              LAG(mp.price_per_kg) OVER (
                PARTITION BY mp.crop_id, mp.market_location
                ORDER BY mp.recorded_date
              ) AS previous_price
       FROM market_price mp
       JOIN crop c ON c.id = mp.crop_id
       WHERE mp.recorded_date >= NOW() - INTERVAL '7 days'
       ORDER BY mp.crop_id, mp.market_location, mp.recorded_date DESC`
    );

    // Add trend percentage
    const enriched = result.rows.map(row => ({
      ...row,
      trend_pct: row.previous_price
        ? parseFloat(((row.price_per_kg - row.previous_price) / row.previous_price * 100).toFixed(2))
        : null,
    }));

    return success(res, enriched, 'Market summary fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Get price history for a specific crop ────────────────────────────────────
exports.getPriceHistory = async (req, res, next) => {
  try {
    const { crop_id } = req.params;
    const { location, days = 90 } = req.query;

    const params = [crop_id, `${days} days`];
    let filter = '';
    if (location) { params.push(location); filter = `AND mp.market_location ILIKE $${params.length}`; }

    const result = await query(
      `SELECT mp.recorded_date, mp.market_location, mp.price_per_kg
       FROM market_price mp
       WHERE mp.crop_id = $1
         AND mp.recorded_date >= NOW() - INTERVAL $2
         ${filter}
       ORDER BY mp.recorded_date ASC`,
      params
    );

    // Aggregate weekly averages
    const weekly = {};
    result.rows.forEach(row => {
      const week = getWeekLabel(new Date(row.recorded_date));
      if (!weekly[week]) weekly[week] = { prices: [], label: week };
      weekly[week].prices.push(parseFloat(row.price_per_kg));
    });

    const weeklyAverages = Object.values(weekly).map(w => ({
      week: w.label,
      avg_price: Math.round(w.prices.reduce((a, b) => a + b, 0) / w.prices.length * 100) / 100,
      data_points: w.prices.length,
    }));

    return success(res, {
      daily: result.rows,
      weekly_averages: weeklyAverages,
      market_locations: MARKET_LOCATIONS,
    }, 'Price history fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Profit projector ────────────────────────────────────────────────────────
exports.profitProjection = async (req, res, next) => {
  try {
    const { crop_id, hectarage, location } = req.query;

    if (!crop_id || !hectarage) {
      return res.status(400).json({ status: 'error', message: 'crop_id and hectarage are required' });
    }

    const cropRes = await query(`SELECT * FROM crop WHERE id = $1`, [crop_id]);
    if (!cropRes.rows[0]) return res.status(404).json({ status: 'error', message: 'Crop not found' });

    const crop = cropRes.rows[0];
    const acres = parseFloat(hectarage) * 2.471; // convert hectares to acres

    // Get latest market price
    const priceParams = [crop_id];
    let priceFilter = '';
    if (location) { priceParams.push(`%${location}%`); priceFilter = `AND market_location ILIKE $2`; }

    const priceRes = await query(
      `SELECT AVG(price_per_kg) AS avg_price FROM market_price
       WHERE crop_id = $1 ${priceFilter}
         AND recorded_date >= NOW() - INTERVAL '30 days'`,
      priceParams
    );

    const avgPrice = parseFloat(priceRes.rows[0]?.avg_price) || 0;
    const estimatedYieldKg = parseFloat(crop.expected_yield_per_acre_kg) * acres;
    const estimatedGross = estimatedYieldKg * avgPrice;

    // Rough cost estimates (LKR per acre)
    const seedCostPerAcre = 5000;
    const fertCostPerAcre = 15000;
    const laborCostPerAcre = 20000;
    const otherCostPerAcre = 5000;
    const totalCostPerAcre = seedCostPerAcre + fertCostPerAcre + laborCostPerAcre + otherCostPerAcre;
    const estimatedCost = totalCostPerAcre * acres;
    const estimatedProfit = estimatedGross - estimatedCost;

    return success(res, {
      crop: { id: crop.id, name: crop.name },
      input: { hectarage: parseFloat(hectarage), acres },
      market: { avg_price_per_kg: avgPrice, location: location || 'All markets' },
      projection: {
        estimated_yield_kg: Math.round(estimatedYieldKg),
        estimated_gross_lkr: Math.round(estimatedGross),
        estimated_cost_lkr: Math.round(estimatedCost),
        estimated_profit_lkr: Math.round(estimatedProfit),
        roi_pct: estimatedCost > 0 ? Math.round(estimatedProfit / estimatedCost * 100) : null,
      },
    }, 'Profit projection calculated');
  } catch (err) {
    next(err);
  }
};

// ─── Add market price (admin/data entry) ─────────────────────────────────────
exports.addMarketPrice = async (req, res, next) => {
  try {
    const { crop_id, market_location, recorded_date, price_per_kg } = req.body;

    const result = await query(
      `INSERT INTO market_price (crop_id, market_location, recorded_date, price_per_kg)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [crop_id, market_location, recorded_date, price_per_kg]
    );

    return created(res, result.rows[0], 'Market price added');
  } catch (err) {
    next(err);
  }
};

// ─── Helper: get ISO week label ──────────────────────────────────────────────
function getWeekLabel(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
}
