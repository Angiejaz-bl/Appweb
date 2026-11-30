import type { UserId } from "../../domain/entities/User.js";
import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { FaceLivenessStsService, type TemporaryLivenessCredentials } from "../../infrastructure/services/FaceLivenessStsService.js";
export class FaceLivenessSessionNotFoundError extends Error {}
export class FaceLivenessSessionNotReadyError extends Error {}
export class GetFaceLivenessCredentialsUseCase {
  constructor(private readonly repo = new FaceLivenessRepository(), private readonly sts = new FaceLivenessStsService()) {}
  async execute(userId: UserId, sessionId: string): Promise<TemporaryLivenessCredentials> {
    const session = await this.repo.findBySessionAndUser(sessionId, userId);
    if (!session) throw new FaceLivenessSessionNotFoundError();
    if (session.status !== "IN_PROGRESS" || session.completedAt !== null) throw new FaceLivenessSessionNotReadyError();
    return this.sts.assumeRole();
  }
}