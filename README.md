# Choultry Management

A booking, billing, and staff-access system for a business running several
marriage halls (choultries) — built for a group with one super admin and
a manager per hall, not just a single venue.

## What it does

- **Multi-hall bookings** — a per-hall calendar and list view, with
  double-booking prevented at the database level (one function per hall
  per day).
- **Billing** — advance payments, running balances, and a printable-style
  bill per booking. Every payment is a separate transaction record, not a
  single editable number.
- **Role-based access** — a super admin sees and manages everything; each
  hall manager only ever sees the hall(s) they're assigned to, enforced on
  the server, not just hidden in the UI.
- **Team management** — the super admin adds users, maps them to specific
  halls, and can reset anyone's password. Every user can change their own
  password.
- **Reports** — bookings and collections for any date range, broken down
  by month and by hall.
- **Audit log** — every create, edit, delete, and payment is recorded with
  who did it and when.

## Tech stack

- **Backend:** Node.js + Express, SQLite via Node's built-in `node:sqlite`
  module — no native compilation step, so `npm install` works the same on
  Windows, Mac, and Linux with no extra build tools.
- **Frontend:** React + Vite, talking to the backend over a plain REST API.
- **Auth:** JWT-based login, passwords hashed with bcrypt.

Two npm workspaces (`backend/`, `frontend/`) tied together with one root
`package.json`, so `npm install` at the root sets up both.

## Running the demo

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run seed
npm start
```

Then open **http://localhost:4000** — the backend serves the built
frontend directly, so it's one process, one port. (Use `npm run dev`
instead during development, for hot reload on two ports — see
`backend/README.md` for details on both modes.)

### Demo accounts

All seeded accounts use the password `password123`.

| Role | Name | Phone | Access |
|---|---|---|---|
| Super admin | Ramesh Iyengar | `9448010001` | Every hall |
| Hall manager | Sujatha K. | `9845020002` | Ganapathi Mantapa only |
| Hall manager | Vinay Kumar | `9964030003` | Sharada Kalyana Mandira only |
| Hall manager | Farida Begum | `9740040004` | Rajarajeshwari Hall only |

A good demo flow: sign in as the super admin, show the dashboard, add a
hall manager and assign them to a hall, then sign out and sign back in as
that manager to show they only see their own hall — that contrast is the
core of the product.

To reset to a clean demo state at any point (e.g. before a customer call),
delete the database and reseed:

```bash
rm backend/choultry.db
npm run seed
```

## Project layout

```
backend/    Express API + SQLite database (source of truth for all data)
frontend/   React app — no local state, everything comes from the API
```

See `backend/README.md` for the full API reference and data model.

## Where this stands today

This is a working prototype, good for demos and early customer feedback,
not yet hardened for production. Before a real deployment:

- Set a strong, unique `JWT_SECRET` in `backend/.env` (the example value
  is a placeholder).
- No refresh tokens, rate limiting, or password-reset-via-email flow yet.
- SQLite is fine for one business's scale; a move to Postgres is a
  straightforward schema port if that becomes necessary (the schema is
  plain SQL — see `backend/src/schema.sql`).

## License

No license file is included, so all rights are reserved by default — this
repository is not currently intended for public/open-source distribution.
If you do want to open-source it, add a `LICENSE` file (MIT is a common
choice for a project like this) before making the repo public.
