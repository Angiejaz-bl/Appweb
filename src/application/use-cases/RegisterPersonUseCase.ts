import { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";
import type { UserId } from "../../domain/entities/User.js";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export class RegisterPersonUseCase {
  constructor(private readonly repository = new PersonRepository()) {}

  async execute(input: {
    nombre: unknown;
    apellido: unknown;
    foto?: Express.Multer.File;
    createdBy: UserId;
  }) {
    if (typeof input.nombre !== "string" || !input.nombre.trim() || input.nombre.trim().length > 100) {
      return { statusCode: 400, body: { success: false, message: "Nombre es obligatorio y debe tener hasta 100 caracteres", data: null } };
    }
    if (typeof input.apellido !== "string" || !input.apellido.trim() || input.apellido.trim().length > 100) {
      return { statusCode: 400, body: { success: false, message: "Apellido es obligatorio y debe tener hasta 100 caracteres", data: null } };
    }
    if (!input.foto || input.foto.size === 0) {
      return { statusCode: 400, body: { success: false, message: "La fotografía es obligatoria", data: null } };
    }
    if (!ALLOWED_MIME_TYPES.has(input.foto.mimetype)) {
      return { statusCode: 400, body: { success: false, message: "Formato de fotografía no permitido", data: null } };
    }
    if (input.foto.size > MAX_PHOTO_BYTES) {
      return { statusCode: 413, body: { success: false, message: "La fotografía supera el límite de 5 MB", data: null } };
    }

    const person = await this.repository.create({
      nombre: input.nombre.trim(),
      apellido: input.apellido.trim(),
      foto: input.foto.buffer,
      fotoMimeType: input.foto.mimetype,
      createdBy: input.createdBy,
    });
    return {
      statusCode: 201,
      body: { success: true, message: "Persona registrada exitosamente", data: person },
    };
  }
}
