ALTER TABLE face_liveness_verifications
  ADD COLUMN IF NOT EXISTS person_id BIGINT REFERENCES verified_persons(id) ON DELETE CASCADE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'face_liveness_verifications_status_check'
      AND conrelid = 'face_liveness_verifications'::regclass
  ) THEN
    ALTER TABLE face_liveness_verifications
      DROP CONSTRAINT face_liveness_verifications_status_check;
  END IF;
END $$;

ALTER TABLE face_liveness_verifications
  ADD CONSTRAINT face_liveness_verifications_status_check
  CHECK (status IN ('CREATED', 'IN_PROGRESS', 'SUCCEEDED', 'FAILED', 'EXPIRED'));

CREATE INDEX IF NOT EXISTS face_liveness_person_created_idx
  ON face_liveness_verifications (person_id, created_at DESC);

CREATE TABLE IF NOT EXISTS face_comparison_results (
  verification_id BIGINT PRIMARY KEY REFERENCES face_liveness_verifications(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (status IN ('IN_PROGRESS', 'SUCCEEDED', 'FAILED')),
  matched BOOLEAN,
  similarity DOUBLE PRECISION CHECK (similarity IS NULL OR (similarity >= 0 AND similarity <= 100)),
  similarity_threshold DOUBLE PRECISION NOT NULL CHECK (similarity_threshold >= 0 AND similarity_threshold <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMPTZ,
  CHECK (status <> 'SUCCEEDED' OR (matched IS NOT NULL AND similarity IS NOT NULL))
);
