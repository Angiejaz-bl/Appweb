import test from "node:test";
import assert from "node:assert/strict";
import { AssumeRoleCommand, type STSClient } from "@aws-sdk/client-sts";
import { config } from "../config/config.js";
import { FaceLivenessStsService, FaceLivenessStsConfigurationError } from "./FaceLivenessStsService.js";
const arn = "arn:aws:iam::955094290048:role/AnFaceVerify-MobileLivenessRole";
const setup = () => Object.assign(config.faceLiveness, { stsRoleArn: arn, region: "us-east-1", stsDurationSeconds: 900 });
test("uses fixed role, restrictive policy, and returns only mocked temporary credentials", async () => {
 const old = { ...config.faceLiveness }; setup();
 try { let command: AssumeRoleCommand | undefined; const exp = new Date("2026-11-29T12:00:00Z");
  const mock = { send: async (c: AssumeRoleCommand) => { command = c; return { Credentials: { AccessKeyId: "a", SecretAccessKey: "s", SessionToken: "t", Expiration: exp } }; } } as unknown as STSClient;
  const oldLog = console.log; let logs = 0; console.log = () => { logs++; };
  try { const result = await new FaceLivenessStsService(mock).assumeRole(); assert.equal(command?.input.RoleArn, arn); assert.equal(command?.input.DurationSeconds, 900);
   const policy = JSON.parse(command?.input.Policy ?? "{}"); assert.equal(policy.Statement[0].Action, "rekognition:StartFaceLivenessSession"); assert.equal(policy.Statement[0].Condition.StringEquals["aws:RequestedRegion"], "us-east-1");
   assert.deepEqual(result, { accessKeyId: "a", secretAccessKey: "s", sessionToken: "t", expiration: exp.toISOString(), region: "us-east-1" }); assert.equal(logs, 0);
  } finally { console.log = oldLog; }
 } finally { Object.assign(config.faceLiveness, old); }
});
test("fails closed on changed role and propagates STS errors", async () => { const old = { ...config.faceLiveness }; setup(); try { config.faceLiveness.stsRoleArn = "wrong"; await assert.rejects(new FaceLivenessStsService({ send: async () => { throw Error(); } } as never).assumeRole(), FaceLivenessStsConfigurationError); setup(); const e = Error("STS"); await assert.rejects(new FaceLivenessStsService({ send: async () => { throw e; } } as never).assumeRole(), e); } finally { Object.assign(config.faceLiveness, old); } });