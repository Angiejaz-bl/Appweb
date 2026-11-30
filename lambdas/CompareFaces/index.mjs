import { CompareFacesCommand, RekognitionClient } from "@aws-sdk/client-rekognition";

const client = new RekognitionClient({ region: process.env.AWS_REGION || "us-east-1" });
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_FUNCTION_URL_IMAGE_BYTES = 1_850_000;
const DEFAULT_THRESHOLD = Number(process.env.DEFAULT_SIMILARITY_THRESHOLD || 90);

const response = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  body: JSON.stringify(body),
});

const decodeImage = (value) => {
  if (typeof value !== "string" || !value || value.length > Math.ceil(MAX_FUNCTION_URL_IMAGE_BYTES / 3) * 4 + 8) {
    throw new Error("INVALID_IMAGE");
  }
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error("INVALID_IMAGE");
  const bytes = Buffer.from(value, "base64");
  const canonical = bytes.toString("base64").replace(/=+$/, "");
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || canonical !== value.replace(/=+$/, "")) {
    throw new Error("INVALID_IMAGE");
  }
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!jpeg && !png) throw new Error("INVALID_IMAGE");
  return new Uint8Array(bytes);
};

const parseBody = (event) => {
  if (!event || typeof event.body !== "string") throw new Error("INVALID_BODY");
  const text = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  return JSON.parse(text);
};

export const handleCompareRequest = async (event, compareFaces = (input) => client.send(new CompareFacesCommand(input))) => {
  let request;
  try {
    request = parseBody(event);
  } catch {
    return response(400, { success: false, message: "JSON body is required" });
  }

  const threshold = request?.threshold ?? DEFAULT_THRESHOLD;
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
    return response(400, { success: false, message: "threshold must be between 0 and 100" });
  }

  let sourceBytes;
  let targetBytes;
  try {
    sourceBytes = decodeImage(request?.sourceImageBase64);
    targetBytes = decodeImage(request?.targetImageBase64);
  } catch {
    return response(400, { success: false, message: "Both images must be valid JPEG or PNG files within size limits" });
  }

  try {
    const result = await compareFaces({
      SourceImage: { Bytes: sourceBytes },
      TargetImage: { Bytes: targetBytes },
      SimilarityThreshold: threshold,
    });
    const similarity = Math.max(0, ...(result.FaceMatches ?? []).map((match) => match.Similarity ?? 0));
    return response(200, {
      success: true,
      matched: similarity >= threshold && (result.FaceMatches?.length ?? 0) > 0,
      similarity,
      threshold,
    });
  } catch {
    // Deliberately omit request bodies and image bytes from logs and error responses.
    return response(502, { success: false, message: "Amazon Rekognition could not compare the images" });
  }
};

export const handler = (event) => handleCompareRequest(event);
