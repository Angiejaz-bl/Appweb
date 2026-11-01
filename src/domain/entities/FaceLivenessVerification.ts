import type { UserId } from "./User.js";

export type FaceLivenessStatus = "CREATED" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED";

export interface FaceLivenessVerification {
  id: string;
  userId: UserId;
  sessionId: string;
  status: FaceLivenessStatus;
  confidence: number | null;
  createdAt: Date;
  completedAt: Date | null;
}
