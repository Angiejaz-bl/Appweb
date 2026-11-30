import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import sharp from "sharp";
import { config } from "../../infrastructure/config/config.js";
import { RegisterPersonUseCase } from "./RegisterPersonUseCase.js";
import { StartFaceLivenessUseCase } from "./StartFaceLivenessUseCase.js";
import { GetFaceLivenessResultUseCase } from "./GetFaceLivenessResultUseCase.js";
import type { FaceLivenessVerification } from "../../domain/entities/FaceLivenessVerification.js";
import type { FaceLivenessRepository } from "../../infrastructure/repositories/FaceLivenessRepository.js";
import type { PersonRepository } from "../../infrastructure/repositories/PersonRepository.js";
type ResultOutcome = Awaited<ReturnType<GetFaceLivenessResultUseCase["execute"]>>;
const requireResult = (outcome: ResultOutcome) => {
  if (outcome.notFound) throw new Error("Expected an owned verification session");
  return outcome.result;
};

test("simulates registration through liveness and CompareFaces without logging or storing liveness images", async (context) => {
  const referencePhoto = await sharp({ create: { width: 24, height: 24, channels: 3, background: { r: 70, g: 90, b: 120 } } }).jpeg().toBuffer();
  const livenessPhoto = await sharp({ create: { width: 24, height: 24, channels: 3, background: { r: 72, g: 92, b: 122 } } }).jpeg().toBuffer();
  const livenessBase64 = livenessPhoto.toString("base64");
  const sessions = new Map<string, FaceLivenessVerification>();
  const httpRequests: Array<{ path: string; body: Record<string, unknown> }> = [];
  let comparisonMatch = true;
  let sessionCount = 0;

  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const body = bodyText ? JSON.parse(bodyText) as Record<string, unknown> : {};
    httpRequests.push({ path: request.url ?? "", body });
    response.setHeader("content-type", "application/json");
    if (request.url === "/create") {
      sessionCount += 1;
      response.end(JSON.stringify({ sessionId: `flow-session-${sessionCount.toString().padStart(3, "0")}` }));
    } else if (request.url === "/result") {
      response.end(JSON.stringify({ Status: "SUCCEEDED", Confidence: 98.4, ReferenceImage: { Bytes: livenessBase64 } }));
    } else if (request.url === "/compare") {
      response.end(JSON.stringify({ matched: comparisonMatch, similarity: comparisonMatch ? 96.8 : 61.2, threshold: body.threshold }));
    } else {
      response.statusCode = 404;
      response.end(JSON.stringify({ message: "not found" }));
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  config.faceLiveness.createUrl = `http://127.0.0.1:${address.port}/create`;
  config.faceLiveness.resultsUrl = `http://127.0.0.1:${address.port}/result`;
  config.faceLiveness.urlAuthType = "NONE";
  config.faceComparison.url = `http://127.0.0.1:${address.port}/compare`;
  config.faceComparison.authType = "NONE";
  config.faceComparison.threshold = 90;

  const memoryPeople = {
    create: async (input: { nombre: string; apellido: string; foto: Buffer; fotoMimeType: string; createdBy: string }) => {
      savedPerson.foto = input.foto;
      savedPerson.owner = input.createdBy;
      return { id: "person-55", nombre: input.nombre, apellido: input.apellido, createdAt: new Date() };
    },
    existsByOwner: async (personId: string, ownerId: string) => personId === "person-55" && ownerId === savedPerson.owner,
    findPhotoByOwner: async (personId: string, ownerId: string) => personId === "person-55" && ownerId === savedPerson.owner
      ? { foto: savedPerson.foto, fotoMimeType: "image/jpeg" }
      : undefined,
  };
  const savedPerson: { foto: Buffer; owner: string } = { foto: referencePhoto, owner: "" };
  const registerPerson = new RegisterPersonUseCase(memoryPeople as unknown as PersonRepository);
  const registered = await registerPerson.execute({
    nombre: "Ada", apellido: "Lovelace", foto: { buffer: referencePhoto, size: referencePhoto.length, mimetype: "image/jpeg" } as Express.Multer.File, createdBy: "11",
  });
  assert.equal(registered.statusCode, 201);
  const person = (registered.body.data as { id: string });

  const memoryLiveness = {
    create: async (userId: string, sessionId: string, personId: string | null) => {
      sessions.set(sessionId, {
        id: "verification-1", userId, sessionId, personId, status: "IN_PROGRESS", confidence: null,
        comparisonStatus: "NOT_STARTED", matched: null, similarity: null, threshold: null,
        createdAt: new Date(), completedAt: null,
      });
    },
    findBySessionAndUser: async (sessionId: string, userId: string) => {
      const found = sessions.get(sessionId);
      return found?.userId === userId ? { ...found } : undefined;
    },
    updateResult: async (sessionId: string, userId: string, status: FaceLivenessVerification["status"], confidence: number | null) => {
      const found = sessions.get(sessionId)!;
      if (found.userId === userId) Object.assign(found, { status, confidence, completedAt: new Date() });
    },
    claimComparison: async (sessionId: string, userId: string, threshold: number) => {
      const found = sessions.get(sessionId)!;
      if (found.userId !== userId || found.comparisonStatus !== "NOT_STARTED" || found.status !== "SUCCEEDED") return false;
      Object.assign(found, { comparisonStatus: "IN_PROGRESS", threshold });
      return true;
    },
    updateComparison: async (sessionId: string, userId: string, comparisonStatus: FaceLivenessVerification["comparisonStatus"], matched: boolean | null, similarity: number | null) => {
      const found = sessions.get(sessionId)!;
      if (found.userId === userId) Object.assign(found, { comparisonStatus, matched, similarity });
    },
  };
  const start = new StartFaceLivenessUseCase(
    memoryLiveness as unknown as FaceLivenessRepository,
    undefined,
    memoryPeople as unknown as PersonRepository,
  );
  const session = await start.execute("11", person.id);
  assert.ok(session);
  const resultReader = new GetFaceLivenessResultUseCase(
    memoryLiveness as unknown as FaceLivenessRepository,
    undefined,
    memoryPeople as unknown as PersonRepository,
  );

  const success = requireResult(await resultReader.execute("11", session.sessionId));
  assert.equal(success.livenessVerified, true);
  assert.equal(success.comparison.status, "SUCCEEDED");
  assert.equal(success.comparison.matched, true);
  assert.equal(success.comparison.similarity, 96.8);
  assert.equal(success.comparison.threshold, 90);
  assert.equal(success.verified, true);
  assert.equal("referenceImageBase64" in success, false);
  assert.deepEqual(httpRequests.map((item) => item.path), ["/create", "/result", "/compare"]);
  const comparisonRequest = httpRequests[2].body;
  assert.equal(typeof comparisonRequest.sourceImageBase64, "string");
  assert.equal(typeof comparisonRequest.targetImageBase64, "string");
  assert.equal(comparisonRequest.threshold, 90);

  comparisonMatch = false;
  const secondSession = await start.execute("11", person.id);
  assert.ok(secondSession);
  const nonMatch = requireResult(await resultReader.execute("11", secondSession.sessionId));
  assert.equal(nonMatch.livenessVerified, true);
  assert.equal(nonMatch.comparison.matched, false);
  assert.equal(nonMatch.verified, false);
});
