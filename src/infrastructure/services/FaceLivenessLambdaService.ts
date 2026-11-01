import { config } from "../config/config.js";
import type { FaceLivenessStatus } from "../../domain/entities/FaceLivenessVerification.js";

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

const parseJsonResponse = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Invalid Lambda JSON response");
  }
};

export class FaceLivenessLambdaService {
  async createSession(): Promise<string> {
    const url = config.faceLiveness.createUrl;
    if (!url) throw new Error("Face Liveness create URL is not configured");

    const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Face Liveness create request failed");

    const payload = await parseJsonResponse(response);
    const sessionId = typeof payload === "string"
      ? payload
      : typeof payload === "object" && payload !== null && "sessionId" in payload
        ? (payload as { sessionId?: unknown }).sessionId
        : undefined;

    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new Error("Face Liveness create response has no valid session ID");
    }
    return sessionId.trim();
  }

  async getResult(sessionId: string): Promise<FaceLivenessResult> {
    const url = config.faceLiveness.resultsUrl;
    if (!url) throw new Error("Face Liveness results URL is not configured");

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
      signal: AbortSignal.timeout(15000),
    });
    const responseText = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      throw new Error(response.ok
        ? "Invalid Lambda JSON response"
        : "Face Liveness results request failed");
    }

    const errorType = typeof payload === "object" && payload !== null
      ? (payload as Record<string, unknown>).errorType
      : undefined;
    if (errorType === "SessionNotFoundException") {
      throw new FaceLivenessSessionNotFoundError();
    }
    if (!response.ok) throw new Error("Face Liveness results request failed");

    if (typeof payload !== "object" || payload === null) {
      throw new Error("Face Liveness results response is invalid");
    }
    const value = payload as Record<string, unknown>;
    const status = value.status;
    const confidence = value.confidence === undefined || value.confidence === null
      ? null
      : value.confidence;
    if (
      (status !== "CREATED" && status !== "SUCCEEDED" && status !== "FAILED" && status !== "IN_PROGRESS") ||
      (confidence !== null && (typeof confidence !== "number" || !Number.isFinite(confidence))) ||
      (value.referenceImageBase64 !== undefined && typeof value.referenceImageBase64 !== "string")
    ) {
      throw new Error("Face Liveness results response has invalid fields");
    }

    return {
      status,
      confidence,
      ...(typeof value.referenceImageBase64 === "string"
        ? { referenceImageBase64: value.referenceImageBase64 }
        : {}),
    };
  }
}
