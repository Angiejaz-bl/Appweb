import { randomBytes } from "node:crypto";
import { pool } from "../database/connection.js";
import { AuthService } from "../../domain/Services/AuthService.js";
import type { PublicUser } from "../../domain/entities/User.js";

const DEMO_USER = {
  nombre: "AnFaceVerify",
  apellido: "Demostración",
  usuario: "anfaceverify_demo",
  correo: "anfaceverify.demo@localhost.invalid",
};

export class DemoIdentityConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DemoIdentityConfigurationError";
  }
}

export class DemoIdentityRepository {
  async getOrCreate(): Promise<PublicUser> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(74192032)");

      const existing = await client.query<PublicUser>(
        `SELECT u.id::text AS id, u.nombre, u.apellido, u.usuario, u.correo, u.rol,
                u.foto, u.telefono, u.fecha_nacimiento AS "fechaNacimiento",
                u.genero, u.estado, u.ultimo_acceso AS "ultimoAcceso"
         FROM demo_access_identity d
         JOIN users u ON u.id = d.user_id
         WHERE d.singleton_key = 1
         FOR UPDATE OF d, u`,
      );

      if (existing.rows[0]) {
        const user = existing.rows[0];
        if (user.rol !== "CENSISTA" || user.estado !== "ACTIVA") {
          throw new DemoIdentityConfigurationError("La identidad de demostración debe estar activa y tener rol CENSISTA");
        }
        await client.query("COMMIT");
        return user;
      }

      const collision = await client.query(
        "SELECT 1 FROM users WHERE usuario = $1 OR correo = $2 LIMIT 1",
        [DEMO_USER.usuario, DEMO_USER.correo],
      );
      if (collision.rowCount) {
        throw new DemoIdentityConfigurationError("Los identificadores reservados de demostración ya están ocupados");
      }

      const randomPassword = randomBytes(48).toString("base64url");
      const passwordHash = await new AuthService().hashPassword(randomPassword);
      const created = await client.query<PublicUser>(
        `INSERT INTO users (nombre, apellido, usuario, correo, password, rol)
         VALUES ($1, $2, $3, $4, $5, 'CENSISTA')
         RETURNING id::text AS id, nombre, apellido, usuario, correo, rol, foto,
                   telefono, fecha_nacimiento AS "fechaNacimiento", genero, estado,
                   ultimo_acceso AS "ultimoAcceso"`,
        [DEMO_USER.nombre, DEMO_USER.apellido, DEMO_USER.usuario, DEMO_USER.correo, passwordHash],
      );
      const user = created.rows[0];
      if (user.estado !== "ACTIVA" || user.rol !== "CENSISTA") {
        throw new DemoIdentityConfigurationError("La base de datos no creó una identidad activa con rol CENSISTA");
      }
      await client.query(
        "INSERT INTO demo_access_identity (singleton_key, user_id) VALUES (1, $1)",
        [user.id],
      );
      await client.query("COMMIT");
      return user;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Preserve the original database or configuration error.
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
