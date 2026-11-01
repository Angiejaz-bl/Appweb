import { pool } from "../database/connection.js";
import type { UserId } from "../../domain/entities/User.js";
import type { FaceLivenessStatus, FaceLivenessVerification } from "../../domain/entities/FaceLivenessVerification.js";

export class FaceLivenessRepository {
  async create(userId: UserId, sessionId: string): Promise<void> {
    await pool.query(
      `INSERT INTO face_liveness_verifications (user_id, session_id, status)
       VALUES ($1, $2, 'IN_PROGRESS')`,
      [userId, sessionId],
    );
  }

  async findBySessionAndUser(
    sessionId: string,
    userId: UserId,
  ): Promise<FaceLivenessVerification | undefined> {
    const result = await pool.query<FaceLivenessVerification>(
      `SELECT id::text AS id, user_id::text AS "userId", session_id AS "sessionId",
              status, confidence, created_at AS "createdAt", completed_at AS "completedAt"
       FROM face_liveness_verifications
       WHERE session_id = $1 AND user_id = $2`,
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
           completed_at = CASE WHEN $1 IN ('SUCCEEDED', 'FAILED') THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE session_id = $3 AND user_id = $4`,
      [status, confidence, sessionId, userId],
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
