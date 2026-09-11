const router = require("express").Router();
const bcrypt = require("bcryptjs");
const db = require("../db");
const { authenticate, requireSuperAdmin } = require("../middleware/auth");
const { logAudit } = require("../audit");

// Every route below is super-admin only — only a super admin manages the team.
router.use(authenticate, requireSuperAdmin);

function withHalls(user) {
  const hallIds = db
    .prepare("SELECT hall_id FROM user_halls WHERE user_id = ?")
    .all(user.id)
    .map((r) => r.hall_id);
  return { ...user, hallIds };
}

// GET /api/users
router.get("/", (req, res) => {
  const rows = db.prepare("SELECT id, name, phone, role FROM users ORDER BY name").all();
  res.json(rows.map(withHalls));
});

// POST /api/users  { name, phone, password, role, hallIds }
router.post("/", (req, res) => {
  const { name, phone, password, role, hallIds } = req.body || {};
  if (!name || !phone || !password || !role) {
    return res.status(400).json({ error: "name, phone, password and role are required" });
  }
  if (!["super_admin", "hall_manager"].includes(role)) {
    return res.status(400).json({ error: "role must be super_admin or hall_manager" });
  }

  const hash = bcrypt.hashSync(password, 10);

  try {
    const id = db.withTransaction(() => {
      const info = db
        .prepare("INSERT INTO users (name, phone, password_hash, role) VALUES (?,?,?,?)")
        .run(name, phone, hash, role);

      if (role === "hall_manager" && Array.isArray(hallIds)) {
        const stmt = db.prepare("INSERT INTO user_halls (user_id, hall_id) VALUES (?,?)");
        hallIds.forEach((hid) => stmt.run(info.lastInsertRowid, hid));
      }
      return info.lastInsertRowid;
    });

    const user = db.prepare("SELECT id, name, phone, role FROM users WHERE id = ?").get(id);
    logAudit(req.user.id, "create", "user", user.id, { name: user.name, phone: user.phone, role: user.role, hallIds: hallIds || [] });
    res.status(201).json(withHalls(user));
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return res.status(409).json({ error: "Phone number already in use" });
    }
    throw err;
  }
});

// PUT /api/users/:id/halls  { hallIds }
router.put("/:id/halls", (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.role === "super_admin") {
    return res.status(400).json({ error: "Super admins already have access to every hall" });
  }

  const beforeHallIds = db.prepare("SELECT hall_id FROM user_halls WHERE user_id = ?").all(user.id).map((r) => r.hall_id);
  const hallIds = Array.isArray((req.body || {}).hallIds) ? req.body.hallIds : [];
  db.withTransaction(() => {
    db.prepare("DELETE FROM user_halls WHERE user_id = ?").run(user.id);
    const stmt = db.prepare("INSERT INTO user_halls (user_id, hall_id) VALUES (?,?)");
    hallIds.forEach((hid) => stmt.run(user.id, hid));
  });

  logAudit(req.user.id, "update", "user", user.id, { name: user.name, hallIdsBefore: beforeHallIds, hallIdsAfter: hallIds });

  res.json(withHalls({ id: user.id, name: user.name, phone: user.phone, role: user.role }));
});

// PUT /api/users/:id/password  { newPassword } — super admin resets anyone's
// password directly (no current-password check, since they're the admin).
router.put("/:id/password", (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });

  const { newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: "New password must be at least 8 characters" });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, user.id);
  logAudit(req.user.id, "update", "user", user.id, { note: `Reset password for ${user.name}` });

  res.json({ ok: true });
});

// DELETE /api/users/:id
router.delete("/:id", (req, res) => {
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: "You can't remove your own account" });
  }
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });

  db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
  logAudit(req.user.id, "delete", "user", user.id, { name: user.name, phone: user.phone, role: user.role });

  res.status(204).end();
});

module.exports = router;
