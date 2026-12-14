import { createHash } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { prisma } from "../config/prisma.js";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  skip?: (req: Request) => boolean;
  message?: string;
  namespace: string;
}

// This middleware function implements rate limiting for incoming requests. 
export function rateLimit({
  windowMs,
  max,
  skip,
  message = "Too many requests. Please try again later.",
  namespace,
}: RateLimitOptions): RequestHandler {
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError("windowMs must be a positive number");
  }
  if (!Number.isSafeInteger(max) || max <= 0) {
    throw new RangeError("max must be a positive integer");
  }

  if (!namespace) throw new Error("A rate-limit namespace is required");

  return (req, res, next) => {
    if (skip?.(req)) {
      next();
      return;
    }

    const client = req.ip || req.socket.remoteAddress || "unknown";
    const clientHash = createHash("sha256").update(client).digest("hex");
    const key = `${namespace}:${clientHash}`;

    void prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>`
        INSERT INTO "rate_limit_bucket" ("key", "count", "reset_at")
        VALUES (${key}, 1, NOW() + (${windowMs} * INTERVAL '1 millisecond'))
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE
            WHEN "rate_limit_bucket"."reset_at" <= NOW() THEN 1
            ELSE "rate_limit_bucket"."count" + 1
          END,
          "reset_at" = CASE
            WHEN "rate_limit_bucket"."reset_at" <= NOW()
              THEN NOW() + (${windowMs} * INTERVAL '1 millisecond')
            ELSE "rate_limit_bucket"."reset_at"
          END
        RETURNING "count", "reset_at" AS "resetAt"
      `
      .then(([bucket]) => {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((bucket.resetAt.getTime() - Date.now()) / 1000),
        );
        res.setHeader("RateLimit-Limit", max);
        res.setHeader("RateLimit-Remaining", Math.max(0, max - bucket.count));
        res.setHeader("RateLimit-Reset", retryAfterSeconds);

        if (bucket.count > max) {
          res.setHeader("Retry-After", retryAfterSeconds);
          res.status(429).json({ message });
          return;
        }

        if (bucket.count === 1) {
          void prisma.$executeRaw`
            DELETE FROM "rate_limit_bucket" WHERE "reset_at" < NOW()
          `.catch((error: unknown) => {
            console.error("Could not clean expired rate-limit records", error);
          });
        }

        next();
      })
      .catch(next);
  };
}
