# NTM PostgreSQL Login Migration

## Chosen database

Use PostgreSQL for the VPS migration. The Node.js application connects through the `pg` package; `psql` is the command-line client used for administration and SQL inspection.

This branch starts a single-admin authentication backend. It does not yet replace the existing Supabase data API or switch the live frontend to the new login.

## Authentication design

- One administrator row in `ntm_admin` (database constraint enforces a single row).
- Argon2id password hashes; plaintext passwords are never stored.
- Express sessions stored in PostgreSQL through `connect-pg-simple`.
- HTTP-only session cookie named `ntm.sid`, SameSite strict, Secure in production.
- Login rate limit: eight attempts per 15 minutes per client IP.
- `require-admin` middleware for protected API routes.
- No public registration endpoint.

## Environment

Set these values in the server environment (never commit the real values):

- `DATABASE_URL`: connection string for the dedicated `nook_task_manager` database.
- `SESSION_SECRET`: long, random secret (at least 32 random bytes).
- `NODE_ENV=production` on the VPS.
- Optional `PGSSL=true` only when the PostgreSQL connection requires verified TLS.
- `NTM_ADMIN_EMAIL` and `NTM_ADMIN_PASSWORD` only when running the one-time admin bootstrap script.

## Initial database setup

Create a dedicated database and least-privilege PostgreSQL role for NTM. Do not reuse Dante Auto Spares' database role or database.

Install dependencies, then run:

```sh
npm install
npm run db:migrate
```

Create/update the one admin account without placing its password in shell history:

```sh
read -r -p "Admin email: " NTM_ADMIN_EMAIL
read -r -s -p "Admin password: " NTM_ADMIN_PASSWORD
printf '\\n'
export NTM_ADMIN_EMAIL NTM_ADMIN_PASSWORD
npm run admin:create
unset NTM_ADMIN_EMAIL NTM_ADMIN_PASSWORD
```

## Important migration boundary

The current application still contains Supabase-powered browser authentication and data access. Existing SQLite Express routes are also present and are not yet PostgreSQL-backed. Do not remove Supabase scripts, change production traffic, or claim the app has migrated until the task/category/settings/focus-session API has been ported and tested against PostgreSQL, and the login page plus auth guard use the new Express session.

The next implementation stage is to port the existing `Api.*` contract to Express/PostgreSQL, protect every data route with `require-admin`, then switch the login page and app guard together. Keep the current Supabase version available until the VPS version passes end-to-end tests.
