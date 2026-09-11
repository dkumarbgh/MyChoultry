const router = require("express").Router();
const db = require("../db");
const { authenticate, requireSuperAdmin, accessibleHallIds } = require("../middleware/auth");
const { logAudit } = require("../audit");

router.use(authenticate);

// GET /api/halls — only halls this user can access
router.get("/", (req, res) => {
  const ids = accessibleHallIds(req);
  if (ids.length === 0) return res.json([]);
  const placeholders = ids.map(() => "?").join(",");
  const halls = db
    .prepare(`SELECT * FROM halls WHERE id IN (${placeholders}) ORDER BY name`)
    .all(...ids);
  res.json(halls);
});

// POST /api/halls — super admin only
router.post("/", requireSuperAdmin, (req, res) => {
  const { name, location, capacity, rate } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required" });

  const info = db
    .prepare("INSERT INTO halls (name, location, capacity, rate) VALUES (?,?,?,?)")
    .run(name, location || "", Number(capacity) || 0, Number(rate) || 0);

  const hall = db.prepare("SELECT * FROM halls WHERE id = ?").get(info.lastInsertRowid);
  logAudit(req.user.id, "create", "hall", hall.id, { name: hall.name, location: hall.location, capacity: hall.capacity, rate: hall.rate });

  res.status(201).json(hall);
});

// DELETE /api/halls/:id — super admin only
router.delete("/:id", requireSuperAdmin, (req, res) => {
  const hall = db.prepare("SELECT * FROM halls WHERE id = ?").get(req.params.id);
  if (!hall) return res.status(404).json({ error: "Hall not found" });

  db.prepare("DELETE FROM halls WHERE id = ?").run(req.params.id);
  logAudit(req.user.id, "delete", "hall", hall.id, { name: hall.name });

  res.status(204).end();
});

module.exports = router;
