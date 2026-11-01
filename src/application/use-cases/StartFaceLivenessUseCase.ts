import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { FaceLivenessLambdaService } from "../../infrastructure/services/FaceLivenessLambdaService.js";
import { config } from "../../infrastructure/config/config.js";
import type { UserId } from "../../domain/entities/User.js";

export class StartFaceLivenessUseCase {
  constructor(
    private readonly repository = new FaceLivenessRepository(),
    private readonly lambda = new FaceLivenessLambdaService(),
  ) {}

  async execute(userId: UserId): Promise<{ sessionId: string; region: string }> {
    const sessionId = await this.lambda.createSession();
    await this.repository.create(userId, sessionId);
    return { sessionId, region: config.faceLiveness.region };
  }
}
