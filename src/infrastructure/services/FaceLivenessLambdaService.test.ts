import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { config } from "../config/config.js";
import { FaceLivenessLambdaService } from "./FaceLivenessLambdaService.js";

test("sends the expected create/result HTTP requests to local Lambda Function URL stand-ins", async (context) => {
  const requests: Array<{ url: string; method?: string; body: unknown }> = [];
  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const bodyText = Buffer.concat(chunks).toString("utf8");
    requests.push({ url: request.url ?? "", method: request.method, body: bodyText ? JSON.parse(bodyText) : null });
    response.setHeader("content-type", "application/json");
    if (request.url === "/create") response.end(JSON.stringify({ sessionId: "lambda-session-123" }));
    else response.end(JSON.stringify({ Status: "EXPIRED", Confidence: null }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => server.close());

  const address = server.address();
  assert.ok(address && typeof address !== "string");
  config.faceLiveness.createUrl = `http://127.0.0.1:${address.port}/create`;
  config.faceLiveness.resultsUrl = `http://127.0.0.1:${address.port}/result`;
  config.faceLiveness.urlAuthType = "NONE";

  const service = new FaceLivenessLambdaService();
  assert.equal(await service.createSession(), "lambda-session-123");
  const result = await service.getResult("lambda-session-123");
  assert.equal(result.status, "EXPIRED");
  assert.equal(result.confidence, null);
  assert.deepEqual(requests, [
    { url: "/create", method: "POST", body: null },
    { url: "/result", method: "POST", body: { sessionId: "lambda-session-123" } },
  ]);
});
