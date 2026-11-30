import test from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { FaceLivenessController } from "./FaceLivenessController.js";
import { FaceLivenessSessionNotFoundError, FaceLivenessSessionNotReadyError } from "../../application/use-cases/GetFaceLivenessCredentialsUseCase.js";
import { FaceLivenessStsConfigurationError } from "../../infrastructure/services/FaceLivenessStsService.js";
async function invoke(body: unknown, execute: (u: string, s: string) => Promise<unknown>) {
 const c = new FaceLivenessController({ execute } as never); const result: { status?: number; body?: unknown } = {};
 const res = { status(n: number) { result.status = n; return this; }, json(b: unknown) { result.body = b; return this; } } as unknown as Response;
 await c.credentials({ body, authUser: { id: "2" } } as unknown as Request, res); return result;
}
test("returns exact response envelope", async () => { const data = { accessKeyId: "a", secretAccessKey: "s", sessionToken: "t", expiration: "date", region: "us-east-1" }; assert.deepEqual(await invoke({ sessionId: "s" }, async () => data), { status: 200, body: { success: true, data } }); });
test("maps input, ownership, state and AWS failures", async () => { assert.equal((await invoke({}, async () => ({}))).status, 400); assert.equal((await invoke({ sessionId: "s" }, async () => { throw new FaceLivenessSessionNotFoundError(); })).status, 404); assert.equal((await invoke({ sessionId: "s" }, async () => { throw new FaceLivenessSessionNotReadyError(); })).status, 409); assert.equal((await invoke({ sessionId: "s" }, async () => { throw new FaceLivenessStsConfigurationError(); })).status, 503); assert.equal((await invoke({ sessionId: "s" }, async () => { throw Error(); })).status, 502); });