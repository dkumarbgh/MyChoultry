# Choultry Management

A full-stack app for a business running several marriage halls (choultries):
bookings, a per-hall calendar, billing, and users mapped hall-wise under one
super admin.

- **`backend/`** — Node.js (Express) + SQLite (`better-sqlite3`). Owns all
  the data and business rules (auth, hall-scoping, double-booking checks).
- **`frontend/`** — React (Vite) app that talks to the backend over `fetch`.
  Nothing is held only in memory — everything you see is read from and
  written to the SQLite database through the API.

The two are joined with **npm workspaces**, so one `npm install` at the root
sets up both.

## Setup (once)

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run seed
```

`npm run seed` creates `backend/choultry.db` with demo accounts (all use
password `password123`):

- Super admin: phone `9448010001`
- Hall manager: phone `9845020002` (scoped to one hall only — good for
  seeing the access control in action)
- Two more hall managers, one per remaining hall — see `backend/README.md`
  for the full list.

## Running it

**Option A — development, with hot reload (two servers, one command):**

```bash
npm run dev
```

Starts the backend on `http://localhost:4000` and the frontend on
`http://localhost:5173` together. Open the frontend URL. This is what you
want while making changes — edits to either side reload instantly.

**Option B — single server, single port:**

```bash
npm start
```

Builds the frontend and has the backend serve it directly, so the whole app
is just `http://localhost:4000` — one process, one port, nothing else
running. Closer to how you'd actually deploy it. Rebuild (`npm start` again)
after any frontend change.

(Windows PowerShell users: each command above is a single line with no
`&&` chaining, so this works regardless of PowerShell version.)

## What actually persists

Every action in the UI — adding a hall, creating a booking, recording a
payment, adding a user, assigning a manager to a hall — goes through the API
and is written to `backend/choultry.db`. This was verified directly: create
a booking, kill the server process, restart it, and the booking is still
there.

## Where to look for each piece

| Concern | File |
|---|---|
| Database schema | `backend/src/schema.sql` |
| API routes | `backend/src/routes/*.js` |
| Auth / hall-scoping logic | `backend/src/middleware/auth.js` |
| Combined static serving (Option B) | `backend/src/server.js` |
| Frontend API client | `frontend/src/api.js` |
| Frontend screens | `frontend/src/App.jsx` |

## Still worth doing before real use

- `backend/README.md` lists what's intentionally out of scope (no refresh
  tokens, no rate limiting, etc.) — worth a read before deploying this
  anywhere beyond your own machine.
- For a real deployment, set `backend/.env`'s `JWT_SECRET` to a long random
  value, and set `frontend/.env`'s `VITE_API_URL` to wherever the backend
  actually lives before running `npm start`.
- SQLite is fine for a single small business; if this grows to many halls
  with concurrent staff hammering it at once, Postgres is a straightforward
  swap given the schema is plain SQL.
