import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { FaceLivenessLambdaService } from "../../infrastructure/services/FaceLivenessLambdaService.js";
import { config } from "../../infrastructure/config/config.js";
import type { UserId } from "../../domain/entities/User.js";
import { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";

export class StartFaceLivenessUseCase {
  constructor(
    private readonly repository = new FaceLivenessRepository(),
    private readonly lambda = new FaceLivenessLambdaService(),
    private readonly people = new PersonRepository(),
  ) {}

  async execute(userId: UserId, personId: string | null = null): Promise<{ sessionId: string; region: string } | null> {
    if (personId && !(await this.people.existsByOwner(personId, userId))) return null;
    const sessionId = await this.lambda.createSession();
    await this.repository.create(userId, sessionId, personId);
    return { sessionId, region: config.faceLiveness.region };
  }
}
