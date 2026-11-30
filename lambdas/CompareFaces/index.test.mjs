import test from "node:test";
import assert from "node:assert/strict";
import { handleCompareRequest } from "./index.mjs";

const jpegBase64 = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]).toString("base64");
const eventFor = (payload) => ({ body: JSON.stringify(payload), isBase64Encoded: false });
const request = { sourceImageBase64: jpegBase64, targetImageBase64: jpegBase64, threshold: 92 };
const parse = (result) => JSON.parse(result.body);

test("returns a match and forwards the threshold to Rekognition", async () => {
  let commandInput;
  const result = await handleCompareRequest(eventFor(request), async (input) => {
    commandInput = input;
    return { FaceMatches: [{ Similarity: 97.4 }] };
  });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(parse(result), { success: true, matched: true, similarity: 97.4, threshold: 92 });
  assert.equal(commandInput.SimilarityThreshold, 92);
  assert.ok(commandInput.SourceImage.Bytes instanceof Uint8Array);
});

test("returns a non-match when Rekognition finds no faces", async () => {
  const result = await handleCompareRequest(eventFor(request), async () => ({ FaceMatches: [] }));
  assert.deepEqual(parse(result), { success: true, matched: false, similarity: 0, threshold: 92 });
});

test("rejects missing, malformed, and oversized image inputs before calling Rekognition", async () => {
  let calls = 0;
  const compare = async () => { calls += 1; return { FaceMatches: [] }; };
  assert.equal((await handleCompareRequest(eventFor({ ...request, targetImageBase64: "" }), compare)).statusCode, 400);
  assert.equal((await handleCompareRequest(eventFor({ ...request, sourceImageBase64: "not-base64" }), compare)).statusCode, 400);
  const oversized = Buffer.alloc(1_850_001, 1).toString("base64");
  assert.equal((await handleCompareRequest(eventFor({ ...request, sourceImageBase64: oversized }), compare)).statusCode, 400);
  assert.equal(calls, 0);
});

test("returns a generic failure without exposing SDK errors", async () => {
  const result = await handleCompareRequest(eventFor(request), async () => { throw new Error("sensitive AWS details"); });
  assert.equal(result.statusCode, 502);
  assert.deepEqual(parse(result), { success: false, message: "Amazon Rekognition could not compare the images" });
  assert.equal(JSON.stringify(result).includes("sensitive AWS details"), false);
});
