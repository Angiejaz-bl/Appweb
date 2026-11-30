import dotenv from "dotenv";
import type { SignOptions } from "jsonwebtoken";
dotenv.config();

const requestedComparisonThreshold = Number(process.env.FACE_COMPARISON_THRESHOLD ?? 90);
const comparisonThreshold = Number.isFinite(requestedComparisonThreshold)
  && requestedComparisonThreshold >= 0
  && requestedComparisonThreshold <= 100
  ? requestedComparisonThreshold
  : 90;

export const config = {
  db: {
    name: process.env.DB_NAME!,
    user: process.env.DB_USER!,
    password: process.env.DB_PASSWORD!,
    host: process.env.DB_HOST!,
    port: Number(process.env.DB_PORT ?? 5432)
  },
  server: {
    port: Number(process.env.PORT ?? 3000)
  },
  jwt: {
    secret: process.env.JWT_SECRET!,
    expires: process.env.JWT_EXPIRES as SignOptions["expiresIn"]
  },
  demoAccess: {
    code: process.env.DEMO_ACCESS_CODE,
  },
  faceLiveness: {
    createUrl: process.env.FACE_LIVENESS_CREATE_URL,
    resultsUrl: process.env.FACE_LIVENESS_RESULTS_URL,
    urlAuthType: process.env.FACE_LIVENESS_URL_AUTH_TYPE ?? "NONE",
    region: process.env.AWS_REGION ?? "us-east-1",
    stsRoleArn: process.env.FACE_LIVENESS_STS_ROLE_ARN,
    stsDurationSeconds: Number(process.env.FACE_LIVENESS_STS_DURATION_SECONDS ?? 900)
  },
  faceComparison: {
    url: process.env.FACE_COMPARISON_URL,
    threshold: comparisonThreshold,
    authType: process.env.FACE_COMPARISON_URL_AUTH_TYPE ?? "AWS_IAM"
  }
};
