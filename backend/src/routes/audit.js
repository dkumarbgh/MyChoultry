const router = require("express").Router();
const db = require("../db");
const { authenticate, requireSuperAdmin } = require("../middleware/auth");

router.use(authenticate, requireSuperAdmin);

// GET /api/audit-log?entityType=&limit=
router.get("/", (req, res) => {
  const { entityType, limit } = req.query;
  let query = `
    SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, a.created_at,
           u.name AS user_name
    FROM audit_log a
    LEFT JOIN users u ON u.id = a.user_id
  `;
  const params = [];
  if (entityType) {
    query += " WHERE a.entity_type = ?";
    params.push(entityType);
  }
  query += " ORDER BY a.created_at DESC, a.id DESC LIMIT ?";
  params.push(Math.min(Number(limit) || 200, 500));

  const rows = db.prepare(query).all(...params);
  res.json(
    rows.map((r) => ({ ...r, details: r.details ? JSON.parse(r.details) : null }))
  );
});

module.exports = router;
