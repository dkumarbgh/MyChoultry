const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { authenticate, SECRET } = require("../middleware/auth");
const { logAudit } = require("../audit");

// POST /api/auth/login  { phone, password }
router.post("/login", (req, res) => {
  const { phone, password } = req.body || {};
  if (!phone || !password) {
    return res.status(400).json({ error: "phone and password are required" });
  }

  const user = db.prepare("SELECT * FROM users WHERE phone = ?").get(phone);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid phone or password" });
  }

  const token = jwt.sign({ sub: user.id }, SECRET, { expiresIn: "12h" });
  const hallIds = db
    .prepare("SELECT hall_id FROM user_halls WHERE user_id = ?")
    .all(user.id)
    .map((r) => r.hall_id);

  res.json({
    token,
    user: { id: user.id, name: user.name, phone: user.phone, role: user.role, hallIds },
  });
});

// GET /api/auth/me
router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

// PUT /api/auth/password  { currentPassword, newPassword } — any logged-in
// user can change their own password. Requires the current password.
router.put("/password", authenticate, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "currentPassword and newPassword are required" });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: "New password must be at least 8 characters" });
  }

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, user.id);
  logAudit(user.id, "update", "user", user.id, { note: "Changed own password" });

  res.json({ ok: true });
});

module.exports = router;
