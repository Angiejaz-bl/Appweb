import { FaceLivenessLambdaService, FaceLivenessSessionNotFoundError } from "../src/infrastructure/services/FaceLivenessLambdaService.js";

const service = new FaceLivenessLambdaService();

try {
  const sessionId = await service.createSession();
  console.log("Lambda 1: reachable; session created.");
  try {
    const result = await service.getResult(sessionId);
    console.log(`Lambda 2: reachable; status=${result.status}; referenceImageReceived=${Boolean(result.referenceImageBase64)}.`);
  } catch (error) {
    if (error instanceof FaceLivenessSessionNotFoundError) {
      console.log("Lambda 2: reachable; AWS has not registered the unstarted session yet (expected before the Android stream starts).");
      process.exitCode = 2;
    } else {
      throw error;
    }
  }
} catch {
  console.error("Face Liveness Function URL smoke check failed. Check the configured URLs, auth type and backend AWS role.");
  process.exitCode = 1;
}
