import type { Request, Response } from "express";
import { StartFaceLivenessUseCase } from "../../application/use-cases/StartFaceLivenessUseCase.js";
import { GetFaceLivenessResultUseCase } from "../../application/use-cases/GetFaceLivenessResultUseCase.js";
import { parseUserId } from "../../domain/entities/User.js";
import { GetFaceLivenessCredentialsUseCase, FaceLivenessSessionNotFoundError, FaceLivenessSessionNotReadyError } from "../../application/use-cases/GetFaceLivenessCredentialsUseCase.js";
import { FaceLivenessStsConfigurationError } from "../../infrastructure/services/FaceLivenessStsService.js";

export class FaceLivenessController {
  constructor(private readonly credentialsUseCase = new GetFaceLivenessCredentialsUseCase()) {}
  async start(req: Request, res: Response) {
    try {
      const rawPersonId = req.body?.personId;
      const personId = rawPersonId === undefined ? null : parseUserId(rawPersonId);
      if (rawPersonId !== undefined && !personId) {
        return res.status(400).json({ success: false, message: "personId no es válido" });
      }
      const result = await new StartFaceLivenessUseCase().execute(req.authUser!.id, personId);
      if (!result) return res.status(404).json({ success: false, message: "Persona no encontrada" });
      return res.status(201).json({ success: true, ...result });
    } catch {
      return res.status(502).json({ success: false, message: "No fue posible iniciar la verificación" });
    }
  }

  async credentials(req: Request, res: Response) {
    const sessionId = req.body?.sessionId;
    if (typeof sessionId !== "string" || !sessionId.trim() || sessionId.length > 512) {
      return res.status(400).json({ success: false, message: "sessionId no es vÃ¡lido" });
    }
    try {
      const data = await this.credentialsUseCase.execute(req.authUser!.id, sessionId.trim());
      return res.status(200).json({ success: true, data });
    } catch (error) {
      if (error instanceof FaceLivenessSessionNotFoundError) return res.status(404).json({ success: false, message: "SesiÃ³n no encontrada" });
      if (error instanceof FaceLivenessSessionNotReadyError) return res.status(409).json({ success: false, message: "SesiÃ³n no disponible" });
      if (error instanceof FaceLivenessStsConfigurationError) return res.status(503).json({ success: false, message: "STS no configurado" });
      return res.status(502).json({ success: false, message: "No fue posible obtener credenciales temporales" });
    }
  }
  async result(req: Request, res: Response) {
    const sessionId = req.body?.sessionId;
    if (typeof sessionId !== "string" || !sessionId.trim() || sessionId.length > 512) {
      return res.status(400).json({ success: false, message: "sessionId no es válido" });
    }

    try {
      const outcome = await new GetFaceLivenessResultUseCase().execute(
        req.authUser!.id,
        sessionId.trim(),
      );
      if (outcome.notFound) {
        return res.status(404).json({ success: false, message: "Sesión no encontrada" });
      }
      return res.status(200).json({ success: true, ...outcome.result, region: outcome.region });
    } catch {
      return res.status(502).json({ success: false, message: "No fue posible consultar el resultado" });
    }
  }
}
