import { randomUUID } from "node:crypto";
import { AssumeRoleCommand, STSClient } from "@aws-sdk/client-sts";
import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { config } from "../config/config.js";
export interface TemporaryLivenessCredentials { accessKeyId: string; secretAccessKey: string; sessionToken: string; expiration: string; region: "us-east-1" }
export class FaceLivenessStsConfigurationError extends Error {}
const ROLE = "arn:aws:iam::955094290048:role/AnFaceVerify-MobileLivenessRole";
const REGION = "us-east-1";
const DURATION = 900;
const createClient = () => new STSClient({ region: REGION, credentials: defaultProvider() });
export class FaceLivenessStsService {
  constructor(private readonly client: Pick<STSClient, "send"> = createClient()) {}
  async assumeRole(): Promise<TemporaryLivenessCredentials> {
    if (config.faceLiveness.stsRoleArn !== ROLE || config.faceLiveness.region !== REGION || config.faceLiveness.stsDurationSeconds !== DURATION) throw new FaceLivenessStsConfigurationError("Invalid STS config");
    const output = await this.client.send(new AssumeRoleCommand({
      RoleArn: ROLE, RoleSessionName: "anface-liveness-" + randomUUID(), DurationSeconds: DURATION,
      Policy: JSON.stringify({ Version: "2012-10-17", Statement: [{
        Effect: "Allow", Action: "rekognition:StartFaceLivenessSession", Resource: "*",
        Condition: { StringEquals: { "aws:RequestedRegion": REGION } },
      }] }),
    }));
    const c = output.Credentials;
    if (!c?.AccessKeyId || !c.SecretAccessKey || !c.SessionToken || !c.Expiration) throw new Error("STS returned incomplete credentials");
    return { accessKeyId: c.AccessKeyId, secretAccessKey: c.SecretAccessKey, sessionToken: c.SessionToken, expiration: c.Expiration.toISOString(), region: REGION };
  }
}