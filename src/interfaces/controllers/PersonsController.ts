import type { Request, Response } from "express";
import { RegisterPersonUseCase } from "../../application/use-cases/RegisterPersonUseCase.js";
import { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";

export class PersonsController {
  async list(req: Request, res: Response) {
    try {
      const people = await new PersonRepository().listByOwner(req.authUser!.id);
      return res.status(200).json({ success: true, data: people });
    } catch {
      return res.status(500).json({ success: false, message: "No fue posible consultar las personas", data: null });
    }
  }

  async create(req: Request, res: Response) {
    try {
      const result = await new RegisterPersonUseCase().execute({
        nombre: req.body?.nombre,
        apellido: req.body?.apellido,
        foto: req.file,
        createdBy: req.authUser!.id,
      });
      return res.status(result.statusCode).json(result.body);
    } catch {
      return res.status(500).json({ success: false, message: "No fue posible registrar la persona", data: null });
    }
  }
}
