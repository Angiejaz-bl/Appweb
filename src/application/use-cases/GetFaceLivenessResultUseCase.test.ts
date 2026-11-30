import test from "node:test";
import assert from "node:assert/strict";
import { GetFaceLivenessResultUseCase } from "./GetFaceLivenessResultUseCase.js";
import type { FaceLivenessVerification } from "../../domain/entities/FaceLivenessVerification.js";
import type { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import type { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";
import type { FaceLivenessLambdaService } from "../../infrastructure/services/FaceLivenessLambdaService.js";
import type { FaceComparisonService } from "../../infrastructure/services/FaceComparisonService.js";

const sessionId = "d3b07384-d9a0-4f3f-8a5c-2d71c4ec1191";
const userId = "12";
const personId = "40";
type ResultOutcome = Awaited<ReturnType<GetFaceLivenessResultUseCase["execute"]>>;
const requireResult = (outcome: ResultOutcome) => {
  if (outcome.notFound) throw new Error("Expected an owned verification session");
  return outcome.result;
};

const createFixture = (status: FaceLivenessVerification["status"], referenceImageBase64?: string) => {
  const verification: FaceLivenessVerification = {
    id: "1", userId, sessionId, personId, status: "IN_PROGRESS", confidence: null,
    comparisonStatus: "NOT_STARTED", matched: null, similarity: null, threshold: null,
    createdAt: new Date(), completedAt: null,
  };
  const state = { verification };
  let compareCalls = 0;
  let photoOwner: string | null = null;
  const repository = {
    findBySessionAndUser: async () => ({ ...state.verification }),
    updateResult: async (_session: string, _user: string, nextStatus: FaceLivenessVerification["status"], confidence: number | null) => {
      state.verification.status = nextStatus;
      state.verification.confidence = confidence;
    },
    claimComparison: async (_session: string, _user: string, threshold: number) => {
      if (state.verification.comparisonStatus !== "NOT_STARTED") return false;
      state.verification.comparisonStatus = "IN_PROGRESS";
      state.verification.threshold = threshold;
      return true;
    },
    updateComparison: async (_session: string, _user: string, status: FaceLivenessVerification["comparisonStatus"], matched: boolean | null, similarity: number | null) => {
      state.verification.comparisonStatus = status;
      state.verification.matched = matched;
      state.verification.similarity = similarity;
    },
  };
  const lambda = { getResult: async () => ({ status, confidence: 98.1, ...(referenceImageBase64 ? { referenceImageBase64 } : {}) }) };
  const people = {
    findPhotoByOwner: async (_id: string, owner: string) => {
      photoOwner = owner;
      return { foto: Buffer.from("registered-photo"), fotoMimeType: "image/jpeg" };
    },
  };
  const comparison = {
    compare: async (_reference: Buffer, _liveness: Buffer, threshold: number) => {
      compareCalls += 1;
      return { matched: true, similarity: 96.7, threshold };
    },
  };
  const useCase = new GetFaceLivenessResultUseCase(
    repository as unknown as FaceLivenessRepository,
    lambda as unknown as FaceLivenessLambdaService,
    people as unknown as PersonRepository,
    comparison as unknown as FaceComparisonService,
  );
  return { useCase, state, get compareCalls() { return compareCalls; }, get photoOwner() { return photoOwner; } };
};

test("does not run CompareFaces for a failed liveness check", async () => {
  const fixture = createFixture("FAILED");
  const outcome = requireResult(await fixture.useCase.execute(userId, sessionId));
  assert.equal(outcome.livenessVerified, false);
  assert.equal(outcome.verified, false);
  assert.equal(outcome.comparison.status, "NOT_STARTED");
  assert.equal(fixture.compareCalls, 0);
});

test("an expired session never counts as verified and skips comparison", async () => {
  const fixture = createFixture("EXPIRED");
  const outcome = requireResult(await fixture.useCase.execute(userId, sessionId));
  assert.equal(outcome.status, "EXPIRED");
  assert.equal(outcome.verified, false);
  assert.equal(fixture.compareCalls, 0);
});

test("compares only after successful liveness and reads the photo under the owner id", async () => {
  const fixture = createFixture("SUCCEEDED", Buffer.from("liveness-reference").toString("base64"));
  const outcome = requireResult(await fixture.useCase.execute(userId, sessionId));
  assert.equal(fixture.photoOwner, userId);
  assert.equal(fixture.compareCalls, 1);
  assert.equal(outcome.livenessVerified, true);
  assert.equal(outcome.comparison.matched, true);
  assert.equal(outcome.comparison.similarity, 96.7);
  assert.equal(outcome.verified, true);
});

test("does not claim a match when liveness did not return a valid reference image", async () => {
  const fixture = createFixture("SUCCEEDED");
  const outcome = requireResult(await fixture.useCase.execute(userId, sessionId));
  assert.equal(outcome.livenessVerified, true);
  assert.equal(outcome.comparison.status, "FAILED");
  assert.equal(outcome.comparison.matched, null);
  assert.equal(outcome.verified, false);
  assert.equal(fixture.compareCalls, 0);
});
