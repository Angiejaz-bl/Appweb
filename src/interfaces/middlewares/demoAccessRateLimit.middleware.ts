import { NextFunction, Request, Response } from "express";
import { config } from "../../infrastructure/config/config.js";
import { DemoAccessAttemptRepository } from "../../infrastructure/repositories/DemoAccessAttemptRepository.js";
import { errorResponse } from "../responses/ApiResponse.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const repository = new DemoAccessAttemptRepository();

export const demoClientIp = (req: Request): string => req.ip || req.socket.remoteAddress || "unknown";

export const demoAccessRateLimit = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const configuredCode = config.demoAccess.code;
  const codeLength = configuredCode ? Buffer.byteLength(configuredCode, "utf8") : 0;
  if (!configuredCode || codeLength < 32 || codeLength > 256) {
    next();
    return;
  }

  try {
    const window = await repository.reserve(demoClientIp(req));
    if (window.attempts > MAX_ATTEMPTS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((window.windowStartedAt.getTime() + WINDOW_MS - Date.now()) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      const response = errorResponse("Se excedió el límite de intentos. Inténtelo más tarde.", 429);
      res.status(response.statusCode).json(response.body);
      return;
    }
    next();
  } catch {
    const response = errorResponse("El control de intentos no está disponible.", 503);
    res.status(response.statusCode).json(response.body);
  }
};

export const clearDemoAttempts = (ip: string): Promise<void> => repository.clear(ip);
