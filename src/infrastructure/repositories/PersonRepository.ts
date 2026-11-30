import { pool } from "../database/connection.js";
import type { UserId } from "../../domain/entities/User.js";

export interface CreatePersonInput {
  nombre: string;
  apellido: string;
  foto: Buffer;
  fotoMimeType: string;
  createdBy: UserId;
}

export interface CreatedPerson {
  id: string;
  nombre: string;
  apellido: string;
  createdAt: Date;
}

export interface OwnedPersonSummary extends CreatedPerson {}

export interface OwnedPersonPhoto {
  foto: Buffer;
  fotoMimeType: string;
}

export class PersonRepository {
  async listByOwner(ownerId: UserId): Promise<OwnedPersonSummary[]> {
    const result = await pool.query<OwnedPersonSummary>(
      `SELECT id::text AS id, nombre, apellido, created_at AS "createdAt"
       FROM verified_persons
       WHERE created_by = $1
       ORDER BY created_at DESC, id DESC`,
      [ownerId],
    );
    return result.rows;
  }

  async findPhotoByOwner(personId: string, ownerId: UserId): Promise<OwnedPersonPhoto | undefined> {
    const result = await pool.query<OwnedPersonPhoto>(
      `SELECT foto, foto_mime_type AS "fotoMimeType"
       FROM verified_persons
       WHERE id = $1 AND created_by = $2`,
      [personId, ownerId],
    );
    return result.rows[0];
  }

  async existsByOwner(personId: string, ownerId: UserId): Promise<boolean> {
    const result = await pool.query<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM verified_persons WHERE id = $1 AND created_by = $2) AS exists",
      [personId, ownerId],
    );
    return result.rows[0]?.exists === true;
  }

  async create(input: CreatePersonInput): Promise<CreatedPerson> {
    const result = await pool.query<CreatedPerson>(
      `INSERT INTO verified_persons (nombre, apellido, foto, foto_mime_type, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id::text AS id, nombre, apellido, created_at AS "createdAt"`,
      [input.nombre, input.apellido, input.foto, input.fotoMimeType, input.createdBy],
    );
    return result.rows[0];
  }
}
