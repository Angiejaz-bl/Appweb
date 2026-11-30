import { pool } from "../database/connection.js";

export interface DemoAttemptWindow {
  attempts: number;
  windowStartedAt: Date;
}

export class DemoAccessAttemptRepository {
  async reserve(ip: string): Promise<DemoAttemptWindow> {
    await pool.query(
      `DELETE FROM demo_access_attempts
       WHERE window_started_at <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'`,
    );
    const result = await pool.query<DemoAttemptWindow>(
      `INSERT INTO demo_access_attempts (client_ip, window_started_at, attempts)
       VALUES ($1, CURRENT_TIMESTAMP, 1)
       ON CONFLICT (client_ip) DO UPDATE SET
         window_started_at = CASE
           WHEN demo_access_attempts.window_started_at <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
             THEN CURRENT_TIMESTAMP
           ELSE demo_access_attempts.window_started_at
         END,
         attempts = CASE
           WHEN demo_access_attempts.window_started_at <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
             THEN 1
           ELSE demo_access_attempts.attempts + 1
         END
       RETURNING attempts, window_started_at AS "windowStartedAt"`,
      [ip],
    );
    return result.rows[0];
  }

  async clear(ip: string): Promise<void> {
    await pool.query("DELETE FROM demo_access_attempts WHERE client_ip = $1", [ip]);
  }
}
