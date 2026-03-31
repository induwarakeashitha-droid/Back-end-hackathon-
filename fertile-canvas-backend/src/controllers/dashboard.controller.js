// src/controllers/dashboard.controller.js
const { query } = require('../config/database');
const { success } = require('../utils/response');

// ─── Main dashboard summary ──────────────────────────────────────────────────
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // 1. Land summary
    const landsRes = await query(
      `SELECT COUNT(*) AS total_lands,
              SUM(total_area_acres) AS total_acres
       FROM land WHERE user_id = $1`,
      [userId]
    );

    // 2. Active cultivation plans
    const activePlansRes = await query(
      `SELECT cp.id, cp.planted_date, cp.status,
              c.name AS crop_name, c.image_url, c.growing_duration_days,
              l.nickname AS land_name, l.district,
              -- Progress percentage
              ROUND(
                EXTRACT(EPOCH FROM (NOW() - cp.planted_date::timestamp)) /
                EXTRACT(EPOCH FROM (c.growing_duration_days || ' days')::interval) * 100
              ) AS progress_pct
       FROM cultivation_plan cp
       JOIN crop c ON c.id = cp.crop_id
       JOIN land l ON l.id = cp.land_id
       WHERE l.user_id = $1 AND cp.status = 'active'
       ORDER BY cp.planted_date DESC
       LIMIT 5`,
      [userId]
    );

    // 3. Upcoming tasks (next 7 days)
    const upcomingTasksRes = await query(
      `SELECT ts.id, ts.task_type, ts.scheduled_date, ts.status, ts.notes,
              c.name AS crop_name,
              l.nickname AS land_name
       FROM task_schedule ts
       JOIN cultivation_plan cp ON cp.id = ts.cultivation_id
       JOIN crop c ON c.id = cp.crop_id
       JOIN land l ON l.id = cp.land_id
       WHERE l.user_id = $1
         AND ts.scheduled_date BETWEEN NOW() AND NOW() + INTERVAL '7 days'
         AND ts.status = 'pending'
       ORDER BY ts.scheduled_date ASC
       LIMIT 10`,
      [userId]
    );

    // 4. Unread alert count
    const alertRes = await query(
      `SELECT COUNT(*) AS unread_count,
              COUNT(*) FILTER (WHERE a.severity = 'critical') AS critical_count
       FROM alert a
       JOIN land l ON l.id = a.land_id
       WHERE l.user_id = $1 AND a.is_read = FALSE`,
      [userId]
    );

    // 5. Recent alerts
    const recentAlertsRes = await query(
      `SELECT a.id, a.alert_type, a.message, a.severity, a.created_at, a.is_read,
              l.nickname AS land_name
       FROM alert a
       JOIN land l ON l.id = a.land_id
       WHERE l.user_id = $1
       ORDER BY a.created_at DESC
       LIMIT 5`,
      [userId]
    );

    // 6. Market snapshot (top 5 crops by latest price)
    const marketRes = await query(
      `SELECT DISTINCT ON (mp.crop_id)
              c.name AS crop_name, c.image_url,
              mp.price_per_kg, mp.market_location, mp.recorded_date
       FROM market_price mp
       JOIN crop c ON c.id = mp.crop_id
       WHERE mp.recorded_date >= NOW() - INTERVAL '7 days'
       ORDER BY mp.crop_id, mp.recorded_date DESC
       LIMIT 5`
    );

    // 7. Harvest history (last 3)
    const harvestRes = await query(
      `SELECT hr.*, c.name AS crop_name, l.nickname AS land_name,
              (hr.yield_kg * hr.sold_price_per_kg) AS total_revenue
       FROM harvest_record hr
       JOIN cultivation_plan cp ON cp.id = hr.cultivation_id
       JOIN crop c ON c.id = cp.crop_id
       JOIN land l ON l.id = cp.land_id
       WHERE l.user_id = $1
       ORDER BY hr.harvest_date DESC
       LIMIT 3`,
      [userId]
    );

    // 8. Total revenue this season
    const revenueRes = await query(
      `SELECT COALESCE(SUM(hr.yield_kg * hr.sold_price_per_kg), 0) AS total_revenue_lkr
       FROM harvest_record hr
       JOIN cultivation_plan cp ON cp.id = hr.cultivation_id
       JOIN land l ON l.id = cp.land_id
       WHERE l.user_id = $1
         AND hr.harvest_date >= DATE_TRUNC('year', NOW())`,
      [userId]
    );

    return success(res, {
      summary: {
        total_lands: parseInt(landsRes.rows[0]?.total_lands) || 0,
        total_acres: parseFloat(landsRes.rows[0]?.total_acres) || 0,
        active_plans: activePlansRes.rows.length,
        unread_alerts: parseInt(alertRes.rows[0]?.unread_count) || 0,
        critical_alerts: parseInt(alertRes.rows[0]?.critical_count) || 0,
        total_revenue_this_year_lkr: parseFloat(revenueRes.rows[0]?.total_revenue_lkr) || 0,
      },
      active_cultivation_plans: activePlansRes.rows.map(p => ({
        ...p,
        progress_pct: Math.min(100, Math.max(0, parseInt(p.progress_pct) || 0)),
      })),
      upcoming_tasks: upcomingTasksRes.rows,
      recent_alerts: recentAlertsRes.rows,
      market_snapshot: marketRes.rows,
      recent_harvests: harvestRes.rows,
    }, 'Dashboard loaded');
  } catch (err) {
    next(err);
  }
};
