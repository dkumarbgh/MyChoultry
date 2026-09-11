const jwt = require("jsonwebtoken");
const db = require("../db");

const SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing bearer token" });

  try {
    const payload = jwt.verify(token, SECRET);
    const user = db
      .prepare("SELECT id, name, phone, role FROM users WHERE id = ?")
      .get(payload.sub);
    if (!user) return res.status(401).json({ error: "Invalid token" });

    const hallIds = db
      .prepare("SELECT hall_id FROM user_halls WHERE user_id = ?")
      .all(user.id)
      .map((r) => r.hall_id);

    req.user = { ...user, hallIds };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function requireSuperAdmin(req, res, next) {
  if (req.user.role !== "super_admin") {
    return res.status(403).json({ error: "Super admin only" });
  }
  next();
}

// Halls the current user is allowed to see: all of them for a super admin,
// only the assigned ones for a hall manager.
function accessibleHallIds(req) {
  if (req.user.role === "super_admin") {
    return db.prepare("SELECT id FROM halls").all().map((r) => r.id);
  }
  return req.user.hallIds;
}

module.exports = { authenticate, requireSuperAdmin, accessibleHallIds, SECRET };
