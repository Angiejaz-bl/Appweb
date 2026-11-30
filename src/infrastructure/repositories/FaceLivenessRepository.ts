import { pool } from "../database/connection.js";
import type { UserId } from "../../domain/entities/User.js";
import type { FaceLivenessStatus, FaceLivenessVerification } from "../../domain/entities/FaceLivenessVerification.js";
import type { FaceComparisonStatus } from "../../domain/entities/FaceLivenessVerification.js";

export class FaceLivenessRepository {
  async create(userId: UserId, sessionId: string, personId: string | null): Promise<void> {
    await pool.query(
      `INSERT INTO face_liveness_verifications (user_id, session_id, person_id, status)
       VALUES ($1, $2, $3, 'IN_PROGRESS')`,
      [userId, sessionId, personId],
    );
  }

  async findBySessionAndUser(
    sessionId: string,
    userId: UserId,
  ): Promise<FaceLivenessVerification | undefined> {
    const result = await pool.query<FaceLivenessVerification>(
      `SELECT verification.id::text AS id, verification.user_id::text AS "userId",
              verification.session_id AS "sessionId", verification.person_id::text AS "personId",
              verification.status, verification.confidence,
              COALESCE(comparison.status, 'NOT_STARTED') AS "comparisonStatus",
              comparison.matched, comparison.similarity,
              comparison.similarity_threshold AS threshold,
              verification.created_at AS "createdAt", verification.completed_at AS "completedAt"
       FROM face_liveness_verifications verification
       LEFT JOIN face_comparison_results comparison ON comparison.verification_id = verification.id
       WHERE verification.session_id = $1 AND verification.user_id = $2`,
      [sessionId, userId],
    );
    return result.rows[0];
  }

  async updateResult(
    sessionId: string,
    userId: UserId,
    status: FaceLivenessStatus,
    confidence: number | null,
  ): Promise<void> {
    await pool.query(
      `UPDATE face_liveness_verifications
      SET status = $1, confidence = $2,
           completed_at = CASE WHEN $1 IN ('SUCCEEDED', 'FAILED', 'EXPIRED') THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE session_id = $3 AND user_id = $4`,
      [status, confidence, sessionId, userId],
    );
  }

  async claimComparison(sessionId: string, userId: UserId, threshold: number): Promise<boolean> {
    const result = await pool.query(
      `INSERT INTO face_comparison_results (verification_id, similarity_threshold)
       SELECT id, $3 FROM face_liveness_verifications
       WHERE session_id = $1 AND user_id = $2 AND person_id IS NOT NULL AND status = 'SUCCEEDED'
       ON CONFLICT (verification_id) DO NOTHING
       RETURNING verification_id`,
      [sessionId, userId, threshold],
    );
    return result.rowCount === 1;
  }

  async updateComparison(
    sessionId: string,
    userId: UserId,
    status: FaceComparisonStatus,
    matched: boolean | null,
    similarity: number | null,
  ): Promise<void> {
    await pool.query(
      `UPDATE face_comparison_results AS comparison
       SET status = $1, matched = $2, similarity = $3,
           completed_at = CASE WHEN $1 IN ('SUCCEEDED', 'FAILED') THEN CURRENT_TIMESTAMP ELSE NULL END
       FROM face_liveness_verifications verification
       WHERE verification.id = comparison.verification_id
         AND verification.session_id = $4 AND verification.user_id = $5`,
      [status, matched, similarity, sessionId, userId],
    );
  }

  async hasSucceededVerification(userId: UserId): Promise<boolean> {
    const result = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM face_liveness_verifications
         WHERE user_id = $1 AND status = 'SUCCEEDED'
       ) AS exists`,
      [userId],
    );
    return result.rows[0]?.exists === true;
  }
}
