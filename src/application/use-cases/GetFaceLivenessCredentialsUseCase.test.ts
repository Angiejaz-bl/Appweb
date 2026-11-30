import test from "node:test";
import assert from "node:assert/strict";
import { GetFaceLivenessCredentialsUseCase, FaceLivenessSessionNotFoundError, FaceLivenessSessionNotReadyError } from "./GetFaceLivenessCredentialsUseCase.js";
const fixture = (row: unknown) => {
  let calls = 0;
  return { uc: new GetFaceLivenessCredentialsUseCase({ findBySessionAndUser: async () => row } as never, { assumeRole: async () => { calls++; return {} as never; } } as never), get calls() { return calls; } };
};
test("missing or foreign session returns not found without STS", async () => { const f = fixture(undefined); await assert.rejects(f.uc.execute("2", "s"), FaceLivenessSessionNotFoundError); assert.equal(f.calls, 0); });
test("final or invalid state is rejected", async () => { for (const row of [{ status: "SUCCEEDED", completedAt: new Date() }, { status: "CREATED", completedAt: null }]) { const f = fixture(row); await assert.rejects(f.uc.execute("2", "s"), FaceLivenessSessionNotReadyError); assert.equal(f.calls, 0); } });
test("only IN_PROGRESS with completedAt null reaches STS", async () => { const f = fixture({ status: "IN_PROGRESS", completedAt: null }); await f.uc.execute("2", "s"); assert.equal(f.calls, 1); });