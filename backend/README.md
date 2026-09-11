# Choultry Management — API

Node.js + Express + SQL (SQLite via Node's built-in `node:sqlite` module)
backend for the Marriage Choultry Management system: multiple halls,
bookings, billing, and users mapped hall-wise with a super admin role.

SQLite is used so the whole thing runs with zero external setup — and
`node:sqlite` specifically (rather than a package like `better-sqlite3`)
means there's no native C++ module to compile, so no Visual Studio Build
Tools on Windows or Xcode Command Line Tools on Mac are needed. Requires
**Node.js 22.5 or newer**. You'll see one `ExperimentalWarning: SQLite is
an experimental feature` line on startup — that's expected and harmless.

The schema in `src/schema.sql` is plain SQL and ports to Postgres/MySQL
with minor syntax changes (noted in the file).

## Setup

```bash
npm install
cp .env.example .env          # edit JWT_SECRET before any real deployment
npm run seed                  # creates choultry.db with demo data
npm start                     # or: npm run dev (auto-restarts on change)
```

The API listens on `http://localhost:4000` by default.

## Demo accounts

All seeded users share the password `password123`.

| Role         | Name            | Phone      | Hall access              |
|--------------|-----------------|------------|---------------------------|
| Super admin  | Ramesh Iyengar  | 9448010001 | All halls                 |
| Hall manager | Sujatha K.      | 9845020002 | Ganapathi Mantapa         |
| Hall manager | Vinay Kumar     | 9964030003 | Sharada Kalyana Mandira   |
| Hall manager | Farida Begum    | 9740040004 | Rajarajeshwari Hall       |

## Data model

- **halls** — name, location, capacity, rate per function.
- **users** — name, phone, hashed password, role (`super_admin` or `hall_manager`).
- **user_halls** — many-to-many mapping of hall managers to halls. Super admins
  aren't listed here; they implicitly see every hall.
- **bookings** — one row per function. `UNIQUE(hall_id, event_date)` enforces
  one function per hall per day.
- **payments** — individual payment entries against a booking. A booking's
  "advance received" is always `SUM(payments.amount)`, so there's a real
  transaction history rather than one mutable number.
- **audit_log** — one row per create/update/delete/payment performed through
  the API, who did it, and a JSON snapshot of what changed. Powers the
  audit log report (super admin only).

## Auth

`POST /api/auth/login` with `{ phone, password }` returns a JWT. Send it as
`Authorization: Bearer <token>` on every other request. Every route below
requires this header unless noted.

## Endpoints

| Method | Path                      | Access                | Notes |
|--------|---------------------------|------------------------|-------|
| POST   | `/api/auth/login`         | Public                 | `{ phone, password }` → `{ token, user }` |
| GET    | `/api/auth/me`            | Any logged-in user     | Current user + `hallIds` |
| PUT    | `/api/auth/password`      | Any logged-in user     | `{ currentPassword, newPassword }` — change your own password |
| GET    | `/api/halls`              | Any logged-in user     | Scoped: super admin gets all, hall manager gets only assigned halls |
| POST   | `/api/halls`              | Super admin            | `{ name, location, capacity, rate }` |
| DELETE | `/api/halls/:id`          | Super admin            | |
| GET    | `/api/bookings?month=YYYY-MM` | Any logged-in user | Scoped to accessible halls |
| GET    | `/api/bookings/:id`       | Any logged-in user      | Includes payment history; 403 if the hall isn't accessible |
| POST   | `/api/bookings`           | Any logged-in user      | `{ hallId, customerName, phone, eventType, date, total, advance }`; 403 if the hall isn't accessible, 409 if the date is already booked |
| PUT    | `/api/bookings/:id`       | Any logged-in user      | `{ customerName, phone, eventType, date, total }` — edits a booking's details (not its payments); 409 if moved to an already-booked date |
| POST   | `/api/bookings/:id/payments` | Any logged-in user   | `{ amount }` — records a payment, returns the updated balance |
| GET    | `/api/users`              | Super admin             | Lists every user with their `hallIds` |
| POST   | `/api/users`              | Super admin             | `{ name, phone, password, role, hallIds }` |
| PUT    | `/api/users/:id/halls`    | Super admin             | `{ hallIds }` — replaces a hall manager's hall assignments |
| DELETE | `/api/users/:id`          | Super admin             | Can't delete your own account |
| PUT    | `/api/users/:id/password` | Super admin             | `{ newPassword }` — reset any user's password directly (no current-password check) |
| GET    | `/api/audit-log?entityType=&limit=` | Super admin   | Every create/update/delete/payment performed through the API, newest first |
| GET    | `/api/reports?from=&to=&hallId=` | Any logged-in user | Bookings and collections in a date range, scoped to accessible halls; grouped by month and by hall |

## Example

```bash
# Log in as the super admin
curl -X POST localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"9448010001","password":"password123"}'

# Use the returned token
curl localhost:4000/api/halls -H "Authorization: Bearer <token>"
```

## What's deliberately out of scope here

This is a backend to build on, not a finished production system:
- No refresh tokens / logout / password reset flow.
- No rate limiting or request validation library (checks are hand-written).
- SQLite is great for getting started; for concurrent multi-hall traffic
  in production, moving to Postgres is a straightforward schema port.
- No frontend wiring yet — the React demo built earlier still runs on
  in-memory state. Next step would be replacing its `useState` data with
  `fetch` calls to these endpoints.
