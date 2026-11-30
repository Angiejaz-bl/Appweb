import { config } from "../../infrastructure/config/config.js";
import { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";
import {
  FaceLivenessLambdaService,
  FaceLivenessSessionNotFoundError,
} from "../../infrastructure/services/FaceLivenessLambdaService.js";
import { decodeReferenceImage, FaceComparisonService } from "../../infrastructure/services/FaceComparisonService.js";
import type { UserId } from "../../domain/entities/User.js";

export class GetFaceLivenessResultUseCase {
  constructor(
    private readonly repository = new FaceLivenessRepository(),
    private readonly lambda = new FaceLivenessLambdaService(),
    private readonly people = new PersonRepository(),
    private readonly comparison = new FaceComparisonService(),
  ) {}

  async execute(userId: UserId, sessionId: string) {
    let verification = await this.repository.findBySessionAndUser(sessionId, userId);
    if (!verification) return { notFound: true as const };

    let result;
    let retries = 0;
    while (true) {
      try {
        result = await this.lambda.getResult(sessionId);
        break;
      } catch (error) {
        if (!(error instanceof FaceLivenessSessionNotFoundError) || retries >= 3) throw error;
        retries += 1;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    if (["SUCCEEDED", "FAILED", "EXPIRED"].includes(result.status)) {
      await this.repository.updateResult(sessionId, userId, result.status, result.confidence);
    }

    if (result.status === "SUCCEEDED" && verification.personId && verification.comparisonStatus === "NOT_STARTED") {
      const threshold = verification.threshold ?? config.faceComparison.threshold;
      const claimed = await this.repository.claimComparison(sessionId, userId, threshold);
      if (claimed) {
        try {
          if (!result.referenceImageBase64) throw new Error("Liveness reference image is missing");
          const [personPhoto, referencePhoto] = await Promise.all([
            this.people.findPhotoByOwner(verification.personId, userId),
            Promise.resolve(decodeReferenceImage(result.referenceImageBase64)),
          ]);
          if (!personPhoto?.foto?.length) throw new Error("Registered reference photo is missing");
          const compared = await this.comparison.compare(
            personPhoto.foto,
            referencePhoto,
            threshold,
          );
          await this.repository.updateComparison(sessionId, userId, "SUCCEEDED", compared.matched, compared.similarity);
        } catch {
          await this.repository.updateComparison(sessionId, userId, "FAILED", null, null);
        }
      }
      verification = (await this.repository.findBySessionAndUser(sessionId, userId)) ?? verification;
    } else {
      verification = (await this.repository.findBySessionAndUser(sessionId, userId)) ?? verification;
    }

    const referenceImageReceived = typeof result.referenceImageBase64 === "string";
    const livenessVerified = result.status === "SUCCEEDED";
    const comparisonSucceeded = verification.comparisonStatus === "SUCCEEDED";
    return {
      notFound: false as const,
      result: {
        status: result.status,
        confidence: result.confidence,
        referenceImageReceived,
        livenessVerified,
        comparison: {
          status: verification.comparisonStatus,
          matched: verification.matched,
          similarity: verification.similarity,
          threshold: verification.threshold ?? config.faceComparison.threshold,
        },
        verified: livenessVerified && comparisonSucceeded && verification.matched === true,
      },
      region: config.faceLiveness.region,
    };
  }
}
