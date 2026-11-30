import { createHash, timingSafeEqual } from "node:crypto";
import { AuthService } from "../../domain/Services/AuthService.js";
import { config } from "../../infrastructure/config/config.js";
import { DemoIdentityRepository } from "../../infrastructure/repositories/DemoIdentityRepository.js";
import { errorResponse, successResponse } from "../../interfaces/responses/ApiResponse.js";

const constantTimeMatches = (provided: unknown, configured: string): boolean => {
  const isValidInput = typeof provided === "string" && provided.length > 0 && provided.length <= 256;
  const candidate = isValidInput ? provided : "";
  const candidateDigest = createHash("sha256").update(candidate, "utf8").digest();
  const configuredDigest = createHash("sha256").update(configured, "utf8").digest();
  return timingSafeEqual(candidateDigest, configuredDigest) && isValidInput;
};

export class ExchangeDemoCodeUseCase {
  constructor(
    private readonly demoIdentityRepository = new DemoIdentityRepository(),
    private readonly authService = new AuthService(),
  ) {}

  async execute(code: unknown) {
    const configuredCode = config.demoAccess.code;
    const codeLength = configuredCode ? Buffer.byteLength(configuredCode, "utf8") : 0;
    if (!configuredCode || codeLength < 32 || codeLength > 256) {
      return errorResponse("El acceso de demostración no está habilitado", 503);
    }
    if (!constantTimeMatches(code, configuredCode)) {
      return errorResponse("El código de demostración no es válido", 401);
    }

    const user = await this.demoIdentityRepository.getOrCreate();
    return successResponse("Sesión de demostración iniciada", {
      token: this.authService.generateToken(user, "2h"),
    });
  }
}
