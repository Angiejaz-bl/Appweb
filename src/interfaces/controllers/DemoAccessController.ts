import { Request, Response } from "express";
import { DemoIdentityConfigurationError } from "../../infrastructure/repositories/DemoIdentityRepository.js";
import { ExchangeDemoCodeUseCase } from "../../application/use-cases/ExchangeDemoCodeUseCase.js";
import {
  clearDemoAttempts,
  demoClientIp,
} from "../middlewares/demoAccessRateLimit.middleware.js";
import { errorResponse } from "../responses/ApiResponse.js";

export class DemoAccessController {
  async exchangeCode(req: Request, res: Response) {
    try {
      const result = await new ExchangeDemoCodeUseCase().execute(req.body?.code);
      if (result.statusCode === 200) await clearDemoAttempts(demoClientIp(req));
      return res.status(result.statusCode).json(result.body);
    } catch (error) {
      const statusCode = 503;
      const message = error instanceof DemoIdentityConfigurationError
        ? "El acceso de demostración no está disponible. Verifique la identidad técnica."
        : "El acceso de demostración no está disponible. Verifique la configuración del servidor.";
      const response = errorResponse(
        message,
        statusCode,
      );
      return res.status(response.statusCode).json(response.body);
    }
  }
}
