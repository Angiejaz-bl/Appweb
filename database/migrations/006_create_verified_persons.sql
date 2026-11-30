CREATE TABLE IF NOT EXISTS verified_persons (
  id BIGSERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  apellido VARCHAR(100) NOT NULL,
  foto BYTEA NOT NULL,
  foto_mime_type VARCHAR(50) NOT NULL,
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS verified_persons_created_by_created_at_idx
  ON verified_persons (created_by, created_at DESC);
