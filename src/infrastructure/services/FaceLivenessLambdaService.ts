import { config } from "../config/config.js";
import type { FaceLivenessStatus } from "../../domain/entities/FaceLivenessVerification.js";
import { LambdaFunctionUrlClient } from "./LambdaFunctionUrlClient.js";

export interface FaceLivenessResult {
  confidence: number | null;
  status: FaceLivenessStatus;
  referenceImageBase64?: string;
}

export class FaceLivenessSessionNotFoundError extends Error {
  constructor() {
    super("SessionNotFoundException");
    this.name = "FaceLivenessSessionNotFoundError";
  }
}

const getReferenceBytes = (value: Record<string, unknown>): unknown => {
  if (typeof value.referenceImageBase64 === "string") return value.referenceImageBase64;
  const image = value.ReferenceImage ?? value.referenceImage;
  if (typeof image === "string") return image;
  if (typeof image === "object" && image !== null) {
    const record = image as Record<string, unknown>;
    return record.Bytes ?? record.bytes ?? record.base64;
  }
  return undefined;
};

export class FaceLivenessLambdaService {
  private readonly client = new LambdaFunctionUrlClient();

  async createSession(): Promise<string> {
    const url = config.faceLiveness.createUrl;
    if (!url) throw new Error("Face Liveness create URL is not configured");
    const payload = await this.client.post(url, undefined, config.faceLiveness.region, config.faceLiveness.urlAuthType);
    const sessionId = typeof payload === "string"
      ? payload
      : typeof payload === "object" && payload !== null
        ? ((payload as Record<string, unknown>).sessionId ?? (payload as Record<string, unknown>).SessionId)
        : undefined;
    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new Error("Face Liveness create response has no valid session ID");
    }
    return sessionId.trim();
  }

  async getResult(sessionId: string): Promise<FaceLivenessResult> {
    const url = config.faceLiveness.resultsUrl;
    if (!url) throw new Error("Face Liveness results URL is not configured");
    let payload: unknown;
    try {
      payload = await this.client.post(url, { sessionId }, config.faceLiveness.region, config.faceLiveness.urlAuthType);
    } catch (error) {
      if (typeof error === "object" && error !== null && "name" in error && error.name === "SessionNotFoundException") {
        throw new FaceLivenessSessionNotFoundError();
      }
      throw error;
    }
    if (typeof payload !== "object" || payload === null) {
      throw new Error("Face Liveness results response is invalid");
    }
    const value = payload as Record<string, unknown>;
    const statusValue = value.status ?? value.Status;
    const confidenceValue = value.confidence ?? value.Confidence;
    const status = typeof statusValue === "string" ? statusValue.toUpperCase() : "";
    const confidence = confidenceValue === undefined || confidenceValue === null ? null : confidenceValue;
    const reference = getReferenceBytes(value);
    if (
      (status !== "CREATED" && status !== "SUCCEEDED" && status !== "FAILED" && status !== "IN_PROGRESS" && status !== "EXPIRED") ||
      (confidence !== null && (typeof confidence !== "number" || !Number.isFinite(confidence))) ||
      (reference !== undefined && typeof reference !== "string")
    ) {
      throw new Error("Face Liveness results response has invalid fields");
    }
    return {
      status: status as FaceLivenessStatus,
      confidence,
      ...(typeof reference === "string" ? { referenceImageBase64: reference } : {}),
    };
  }
}
