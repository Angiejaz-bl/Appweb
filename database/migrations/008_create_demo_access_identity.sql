CREATE TABLE IF NOT EXISTS demo_access_identity (
  singleton_key SMALLINT PRIMARY KEY CHECK (singleton_key = 1),
  user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS demo_access_attempts (
  client_ip VARCHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attempts INTEGER NOT NULL CHECK (attempts >= 1)
);

CREATE INDEX IF NOT EXISTS demo_access_attempts_window_started_at_idx
  ON demo_access_attempts (window_started_at);
