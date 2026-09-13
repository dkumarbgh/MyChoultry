// Uses Node's built-in SQLite module (node:sqlite) instead of a native
// addon like better-sqlite3. This is deliberate: better-sqlite3 needs a
// C++ toolchain (Visual Studio Build Tools on Windows, Xcode CLT on Mac)
// to compile if no prebuilt binary matches your Node version/OS/arch —
// a common source of install failures. node:sqlite ships inside Node
// itself, so there's nothing to compile, on any platform.
//
// Requires Node.js 22.5+ (stable without a flag from Node 23.4+). You'll
// see an "ExperimentalWarning: SQLite is an experimental feature" printed
// once on startup — that's expected and harmless.
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const dbPath = process.env.DB_PATH || path.join(__dirname, "..", "choultry.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON");

const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
db.exec(schema);

// node:sqlite has no built-in db.transaction() helper (unlike
// better-sqlite3), so this wraps a block of statements in BEGIN/COMMIT
// with ROLLBACK on failure.
function withTransaction(fn) {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

module.exports = db;
module.exports.withTransaction = withTransaction;
