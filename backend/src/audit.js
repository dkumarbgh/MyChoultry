const db = require("./db");

// action: 'create' | 'update' | 'delete' | 'payment'
// entityType: 'hall' | 'booking' | 'user'
// details: any JSON-serializable object (kept free-form on purpose)
function logAudit(userId, action, entityType, entityId, details) {
  db.prepare(
    "INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?,?,?,?,?)"
  ).run(userId, action, entityType, entityId, details !== undefined ? JSON.stringify(details) : null);
}

module.exports = { logAudit };
