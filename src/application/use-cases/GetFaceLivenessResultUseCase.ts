import { config } from "../../infrastructure/config/config.js";
import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { FaceLivenessLambdaService } from "../../infrastructure/services/FaceLivenessLambdaService.js";
import type { UserId } from "../../domain/entities/User.js";

export class GetFaceLivenessResultUseCase {
  constructor(
    private readonly repository = new FaceLivenessRepository(),
    private readonly lambda = new FaceLivenessLambdaService(),
  ) {}

  async execute(userId: UserId, sessionId: string) {
    const verification = await this.repository.findBySessionAndUser(sessionId, userId);
    if (!verification) return { notFound: true as const };

    const result = await this.lambda.getResult(sessionId);
    await this.repository.updateResult(sessionId, userId, result.status, result.confidence);

    // The reference image is received but deliberately neither persisted nor returned until
    // its secure storage and retention policy have been defined. Never log this value.
    const referenceImageReceived = typeof result.referenceImageBase64 === "string";
    return {
      notFound: false as const,
      result: {
        status: result.status,
        confidence: result.confidence,
        verified: result.status === "SUCCEEDED",
        referenceImageReceived,
      },
      region: config.faceLiveness.region,
    };
  }
}
