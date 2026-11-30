import sharp from "sharp";
import { config } from "../config/config.js";
import { LambdaFunctionUrlClient } from "./LambdaFunctionUrlClient.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_URL_IMAGE_BYTES = 1_850_000;

export interface FaceComparisonResult {
  matched: boolean;
  similarity: number;
  threshold: number;
}

const toComparisonJpeg = async (image: Buffer): Promise<Buffer> => {
  if (!image.length || image.length > MAX_IMAGE_BYTES) throw new Error("Comparison image size is invalid");
  const metadata = await sharp(image, { limitInputPixels: 40_000_000 }).metadata();
  if (metadata.format !== "jpeg" && metadata.format !== "png" && metadata.format !== "webp") {
    throw new Error("Comparison image format is invalid");
  }
  for (const quality of [85, 75, 65, 55, 45, 35]) {
    const output = await sharp(image, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    if (output.length <= MAX_URL_IMAGE_BYTES) return output;
  }
  throw new Error("Comparison image cannot be reduced to a supported size");
};

export const decodeReferenceImage = (base64: string): Buffer => {
  const clean = base64.replace(/^data:image\/(?:jpeg|png|webp);base64,/i, "");
  if (!clean || clean.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error("Liveness reference image is invalid");
  }
  const bytes = Buffer.from(clean, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString("base64").replace(/=+$/, "") !== clean.replace(/=+$/, "")) {
    throw new Error("Liveness reference image is invalid");
  }
  return bytes;
};

export class FaceComparisonService {
  private readonly client = new LambdaFunctionUrlClient();

  async compare(referencePhoto: Buffer, livenessImage: Buffer, threshold = config.faceComparison.threshold): Promise<FaceComparisonResult> {
    const url = config.faceComparison.url;
    if (!url) throw new Error("Face comparison URL is not configured");
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) throw new Error("Face comparison threshold is invalid");

    const [source, target] = await Promise.all([
      toComparisonJpeg(referencePhoto),
      toComparisonJpeg(livenessImage),
    ]);
    const payload = await this.client.post(url, {
      sourceImageBase64: source.toString("base64"),
      targetImageBase64: target.toString("base64"),
      threshold,
    }, config.faceLiveness.region, config.faceComparison.authType);

    if (typeof payload !== "object" || payload === null) throw new Error("Face comparison response is invalid");
    const value = payload as Record<string, unknown>;
    if (
      typeof value.matched !== "boolean" ||
      typeof value.similarity !== "number" || !Number.isFinite(value.similarity) || value.similarity < 0 || value.similarity > 100 ||
      typeof value.threshold !== "number" || value.threshold !== threshold
    ) {
      throw new Error("Face comparison response has invalid fields");
    }
    return { matched: value.matched, similarity: value.similarity, threshold: value.threshold };
  }
}
