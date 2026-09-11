const router = require("express").Router();
const db = require("../db");
const { authenticate, accessibleHallIds } = require("../middleware/auth");
const { logAudit } = require("../audit");

router.use(authenticate);

function withBalance(row) {
  const paid = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE booking_id = ?")
    .get(row.id).s;
  return { ...row, advance: paid, balance: Math.max(row.total - paid, 0) };
}

// Returns false (and writes the 403) if the caller may not touch this hall.
function checkHallAccess(req, res, hallId) {
  const ids = accessibleHallIds(req);
  if (!ids.includes(Number(hallId))) {
    res.status(403).json({ error: "No access to this hall" });
    return false;
  }
  return true;
}

// GET /api/bookings?month=YYYY-MM — scoped to accessible halls
router.get("/", (req, res) => {
  const ids = accessibleHallIds(req);
  if (ids.length === 0) return res.json([]);

  const placeholders = ids.map(() => "?").join(",");
  let query = `SELECT * FROM bookings WHERE hall_id IN (${placeholders})`;
  const params = [...ids];

  if (req.query.month) {
    query += " AND strftime('%Y-%m', event_date) = ?";
    params.push(req.query.month);
  }
  query += " ORDER BY event_date";

  const rows = db.prepare(query).all(...params);
  res.json(rows.map(withBalance));
});

// GET /api/bookings/:id — includes payment history
router.get("/:id", (req, res) => {
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(req.params.id);
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  if (!checkHallAccess(req, res, booking.hall_id)) return;

  const payments = db
    .prepare("SELECT * FROM payments WHERE booking_id = ? ORDER BY paid_at")
    .all(booking.id);
  res.json({ ...withBalance(booking), payments });
});

// POST /api/bookings
router.post("/", (req, res) => {
  const { hallId, customerName, phone, eventType, date, total, advance } = req.body || {};
  if (!hallId || !customerName || !eventType || !date) {
    return res.status(400).json({ error: "hallId, customerName, eventType and date are required" });
  }
  if (!checkHallAccess(req, res, hallId)) return;

  const clash = db
    .prepare("SELECT id FROM bookings WHERE hall_id = ? AND event_date = ?")
    .get(hallId, date);
  if (clash) return res.status(409).json({ error: "This hall is already booked on that date" });

  const info = db
    .prepare(`
      INSERT INTO bookings (hall_id, customer_name, phone, event_type, event_date, total, created_by)
      VALUES (?,?,?,?,?,?,?)
    `)
    .run(hallId, customerName, phone || "", eventType, date, Number(total) || 0, req.user.id);

  if (advance && Number(advance) > 0) {
    db.prepare("INSERT INTO payments (booking_id, amount, recorded_by) VALUES (?,?,?)").run(
      info.lastInsertRowid,
      Number(advance),
      req.user.id
    );
  }

  const created = withBalance(db.prepare("SELECT * FROM bookings WHERE id = ?").get(info.lastInsertRowid));
  logAudit(req.user.id, "create", "booking", created.id, {
    hallId: created.hall_id,
    customerName: created.customer_name,
    eventType: created.event_type,
    date: created.event_date,
    total: created.total,
    advance: created.advance,
  });

  res.status(201).json(created);
});

// PUT /api/bookings/:id — edit an existing booking's details (not its payments)
router.put("/:id", (req, res) => {
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(req.params.id);
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  if (!checkHallAccess(req, res, booking.hall_id)) return;

  const { customerName, phone, eventType, date, total } = req.body || {};
  if (!customerName || !eventType || !date) {
    return res.status(400).json({ error: "customerName, eventType and date are required" });
  }

  const clash = db
    .prepare("SELECT id FROM bookings WHERE hall_id = ? AND event_date = ? AND id != ?")
    .get(booking.hall_id, date, booking.id);
  if (clash) return res.status(409).json({ error: "This hall is already booked on that date" });

  db.prepare(
    "UPDATE bookings SET customer_name = ?, phone = ?, event_type = ?, event_date = ?, total = ? WHERE id = ?"
  ).run(customerName, phone || "", eventType, date, Number(total) || 0, booking.id);

  const updated = withBalance(db.prepare("SELECT * FROM bookings WHERE id = ?").get(booking.id));
  logAudit(req.user.id, "update", "booking", booking.id, {
    before: {
      customerName: booking.customer_name,
      phone: booking.phone,
      eventType: booking.event_type,
      date: booking.event_date,
      total: booking.total,
    },
    after: {
      customerName: updated.customer_name,
      phone: updated.phone,
      eventType: updated.event_type,
      date: updated.event_date,
      total: updated.total,
    },
  });

  res.json(updated);
});

// POST /api/bookings/:id/payments — record a payment against a booking
router.post("/:id/payments", (req, res) => {
  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(req.params.id);
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  if (!checkHallAccess(req, res, booking.hall_id)) return;

  const amount = Number((req.body || {}).amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: "amount must be greater than 0" });

  db.prepare("INSERT INTO payments (booking_id, amount, recorded_by) VALUES (?,?,?)").run(
    booking.id,
    amount,
    req.user.id
  );

  logAudit(req.user.id, "payment", "booking", booking.id, { amount, customerName: booking.customer_name });

  res.status(201).json(withBalance(db.prepare("SELECT * FROM bookings WHERE id = ?").get(booking.id)));
});

module.exports = router;
