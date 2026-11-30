import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { Hash } from "@smithy/hash-node";
import { HttpRequest } from "@smithy/protocol-http";
import { SignatureV4 } from "@smithy/signature-v4";

export class LambdaFunctionUrlClient {
  async post(url: string, body: unknown | undefined, region: string, authType: string): Promise<unknown> {
    if (authType !== "NONE" && authType !== "AWS_IAM") throw new Error("Unsupported Lambda Function URL authentication type");
    const target = new URL(url);
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    const headers: Record<string, string> = bodyText === undefined ? {} : { "content-type": "application/json" };

    if (authType === "AWS_IAM") {
      const signer = new SignatureV4({
        credentials: defaultProvider(),
        region,
        service: "lambda",
        sha256: Hash.bind(null, "sha256"),
      });
      const signed = await signer.sign(new HttpRequest({
        protocol: target.protocol,
        hostname: target.hostname,
        ...(target.port ? { port: Number(target.port) } : {}),
        method: "POST",
        path: `${target.pathname}${target.search}`,
        headers: { host: target.host, ...headers },
        ...(bodyText === undefined ? {} : { body: bodyText }),
      }));
      Object.assign(headers, signed.headers);
    }

    const response = await fetch(target, {
      method: "POST",
      headers,
      ...(bodyText === undefined ? {} : { body: bodyText }),
      signal: AbortSignal.timeout(30000),
    });
    const responseText = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      throw new Error(response.ok ? "Invalid Lambda JSON response" : "Lambda Function URL request failed");
    }
    if (!response.ok) {
      const error = new Error("Lambda Function URL request failed");
      if (typeof payload === "object" && payload !== null && "errorType" in payload && typeof payload.errorType === "string") {
        error.name = payload.errorType;
      }
      throw error;
    }
    return payload;
  }
}
