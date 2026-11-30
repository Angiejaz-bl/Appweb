import type { UserId } from "./User.js";

export type FaceLivenessStatus = "CREATED" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "EXPIRED";
export type FaceComparisonStatus = "NOT_STARTED" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED";

export interface FaceLivenessVerification {
  id: string;
  userId: UserId;
  sessionId: string;
  personId: string | null;
  status: FaceLivenessStatus;
  confidence: number | null;
  comparisonStatus: FaceComparisonStatus;
  matched: boolean | null;
  similarity: number | null;
  threshold: number | null;
  createdAt: Date;
  completedAt: Date | null;
}
