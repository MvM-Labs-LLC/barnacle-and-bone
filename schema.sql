-- Barnacle & Bone — Cloudflare D1 schema
-- Apply:  npx wrangler d1 execute barnacle-bone-db --remote --file=./schema.sql
-- Local:  npx wrangler d1 execute barnacle-bone-db --local  --file=./schema.sql
-- All statements are idempotent (IF NOT EXISTS), so re-running is safe.

-- ---------------------------------------------------------------- Booking
CREATE TABLE IF NOT EXISTS slot_inventory (
  slot_date     TEXT    NOT NULL,                       -- YYYY-MM-DD (restaurant local date)
  slot_time     TEXT    NOT NULL,                       -- e.g. '6:00 PM'
  seats_left    INTEGER NOT NULL DEFAULT 6 CHECK (seats_left >= 0),  -- tables left
  is_double_day INTEGER NOT NULL DEFAULT 0 CHECK (is_double_day IN (0, 1)),
  PRIMARY KEY (slot_date, slot_time)
);

CREATE TABLE IF NOT EXISTS reservations (
  id                TEXT    PRIMARY KEY,

  confirmation_code TEXT    NOT NULL UNIQUE,
  slot_date         TEXT    NOT NULL,
  slot_time         TEXT    NOT NULL,
  guest_name        TEXT    NOT NULL,
  guest_email       TEXT    NOT NULL,
  guest_phone       TEXT    NOT NULL,
  party_size        INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 20),
  seating_area      TEXT    NOT NULL,
  notes             TEXT,
  status            TEXT    NOT NULL DEFAULT 'confirmed',
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (slot_date, slot_time) REFERENCES slot_inventory (slot_date, slot_time)
);

CREATE INDEX IF NOT EXISTS idx_reservations_date_status ON reservations (slot_date, status);


-- ------------------------------------------------------- Email/password auth
CREATE TABLE IF NOT EXISTS users (
  id              TEXT    PRIMARY KEY,                  -- crypto.randomUUID()
  email           TEXT    NOT NULL,                     -- lowercased
  role            TEXT    NOT NULL CHECK (role IN ('owner', 'customer')),
  name            TEXT    NOT NULL,
  password_hash   TEXT    NOT NULL,                     -- 'pbkdf2_sha256$100000$<base64>'
  password_salt   TEXT    NOT NULL,                     -- base64, 16 random bytes
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until    INTEGER,                              -- epoch ms, NULL when unlocked
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (email, role)
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT    PRIMARY KEY,                       -- SHA-256 hex of the cookie token

  user_id    TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,                          -- epoch ms
  expires_at INTEGER NOT NULL                           -- epoch ms
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions (user_id, expires_at);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT    PRIMARY KEY,                       -- SHA-256 hex of the emailed token
  user_id    TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,                          -- epoch ms (30 min)
  used       INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0, 1)),
  created_at INTEGER NOT NULL                           -- epoch ms
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id, created_at);
