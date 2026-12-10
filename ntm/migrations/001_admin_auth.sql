-- NTM single-admin authentication.
-- Run against the dedicated nook_task_manager database.
CREATE TABLE IF NOT EXISTS ntm_admin (
  id          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  email       TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- connect-pg-simple creates and manages its own session table.
