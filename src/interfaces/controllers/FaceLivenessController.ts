import type { Request, Response } from "express";
import { StartFaceLivenessUseCase } from "../../application/use-cases/StartFaceLivenessUseCase.js";
import { GetFaceLivenessResultUseCase } from "../../application/use-cases/GetFaceLivenessResultUseCase.js";

export class FaceLivenessController {
  async start(req: Request, res: Response) {
    try {
      const result = await new StartFaceLivenessUseCase().execute(req.authUser!.id);
      return res.status(201).json({ success: true, ...result });
    } catch {
      return res.status(502).json({ success: false, message: "No fue posible iniciar la verificación" });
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
