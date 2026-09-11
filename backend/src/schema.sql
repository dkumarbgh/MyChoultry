-- Choultry Management schema (SQLite dialect).
-- Porting to Postgres/MySQL: swap INTEGER PRIMARY KEY AUTOINCREMENT for
-- SERIAL PRIMARY KEY (Postgres) or INT AUTO_INCREMENT PRIMARY KEY (MySQL),
-- and datetime('now') for now() / CURRENT_TIMESTAMP.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS halls (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  location   TEXT,
  capacity   INTEGER DEFAULT 0,
  rate       INTEGER DEFAULT 0,        -- standard charge per function, in rupees
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('super_admin', 'hall_manager')),
  created_at    TEXT DEFAULT (datetime('now'))
);

-- Many-to-many: which halls a hall_manager may access.
-- Super admins are not listed here; they implicitly see every hall.
CREATE TABLE IF NOT EXISTS user_halls (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, hall_id)
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  hall_id       INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  phone         TEXT,
  event_type    TEXT NOT NULL,
  event_date    TEXT NOT NULL,          -- ISO date, YYYY-MM-DD
  total         INTEGER NOT NULL DEFAULT 0,
  created_by    INTEGER REFERENCES users(id),
  created_at    TEXT DEFAULT (datetime('now')),
  UNIQUE (hall_id, event_date)          -- one function per hall per day
);

-- Payments are stored as individual entries so a booking's "advance
-- received" is always SUM(payments.amount) rather than a single mutable field.
CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  paid_at     TEXT DEFAULT (datetime('now')),
  recorded_by INTEGER REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_bookings_hall_date ON bookings(hall_id, event_date);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);

-- Records every create/update/delete performed through the API, for the
-- audit log report. "details" holds a JSON blob (e.g. before/after values)
-- and is intentionally free-form so new actions don't need a schema change.
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id),
  action      TEXT NOT NULL,      -- e.g. 'create', 'update', 'delete', 'payment'
  entity_type TEXT NOT NULL,      -- e.g. 'hall', 'booking', 'user'
  entity_id   INTEGER,
  details     TEXT,               -- JSON
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);
