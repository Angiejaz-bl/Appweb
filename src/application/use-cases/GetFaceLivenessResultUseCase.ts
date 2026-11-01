import { config } from "../../infrastructure/config/config.js";
import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import {
  FaceLivenessLambdaService,
  FaceLivenessSessionNotFoundError,
} from "../../infrastructure/services/FaceLivenessLambdaService.js";
import type { UserId } from "../../domain/entities/User.js";

export class GetFaceLivenessResultUseCase {
  constructor(
    private readonly repository = new FaceLivenessRepository(),
    private readonly lambda = new FaceLivenessLambdaService(),
  ) {}

  async execute(userId: UserId, sessionId: string) {
    const verification = await this.repository.findBySessionAndUser(sessionId, userId);
    if (!verification) return { notFound: true as const };

    let result;
    let retries = 0;
    while (true) {
      try {
        result = await this.lambda.getResult(sessionId);
        break;
      } catch (error) {
        if (!(error instanceof FaceLivenessSessionNotFoundError) || retries >= 3) {
          throw error;
        }
        retries += 1;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    if (result.status === "SUCCEEDED" || result.status === "FAILED") {
      await this.repository.updateResult(sessionId, userId, result.status, result.confidence);
    }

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
