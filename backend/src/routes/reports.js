const router = require("express").Router();
const db = require("../db");
const { authenticate, accessibleHallIds } = require("../middleware/auth");

router.use(authenticate);

function withBalance(row) {
  const paid = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE booking_id = ?")
    .get(row.id).s;
  return { ...row, advance: paid, balance: Math.max(row.total - paid, 0) };
}

// GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&hallId=
// Aggregates by function date (event_date), scoped to the halls this user can access.
router.get("/", (req, res) => {
  const ids = accessibleHallIds(req);
  if (ids.length === 0) {
    return res.json({ totalBookings: 0, totalCollected: 0, totalPending: 0, byHall: [], byMonth: [], bookings: [] });
  }

  const { from, to, hallId } = req.query;
  const scopedIds = hallId ? ids.filter((id) => id === Number(hallId)) : ids;
  if (scopedIds.length === 0) {
    return res.json({ totalBookings: 0, totalCollected: 0, totalPending: 0, byHall: [], byMonth: [], bookings: [] });
  }

  const placeholders = scopedIds.map(() => "?").join(",");
  let query = `SELECT * FROM bookings WHERE hall_id IN (${placeholders})`;
  const params = [...scopedIds];
  if (from) {
    query += " AND event_date >= ?";
    params.push(from);
  }
  if (to) {
    query += " AND event_date <= ?";
    params.push(to);
  }
  query += " ORDER BY event_date";

  const rows = db.prepare(query).all(...params).map(withBalance);

  const totalBookings = rows.length;
  const totalCollected = rows.reduce((s, b) => s + b.advance, 0);
  const totalPending = rows.reduce((s, b) => s + b.balance, 0);

  const halls = db
    .prepare(`SELECT id, name FROM halls WHERE id IN (${scopedIds.map(() => "?").join(",")})`)
    .all(...scopedIds);
  const hallNameById = Object.fromEntries(halls.map((h) => [h.id, h.name]));

  const byHallMap = {};
  rows.forEach((b) => {
    if (!byHallMap[b.hall_id]) byHallMap[b.hall_id] = { hallId: b.hall_id, hallName: hallNameById[b.hall_id], bookings: 0, collected: 0 };
    byHallMap[b.hall_id].bookings += 1;
    byHallMap[b.hall_id].collected += b.advance;
  });

  const byMonthMap = {};
  rows.forEach((b) => {
    const key = b.event_date.slice(0, 7);
    if (!byMonthMap[key]) byMonthMap[key] = { month: key, bookings: 0, collected: 0 };
    byMonthMap[key].bookings += 1;
    byMonthMap[key].collected += b.advance;
  });

  res.json({
    totalBookings,
    totalCollected,
    totalPending,
    byHall: Object.values(byHallMap),
    byMonth: Object.keys(byMonthMap).sort().map((k) => byMonthMap[k]),
    bookings: rows,
  });
});

module.exports = router;
