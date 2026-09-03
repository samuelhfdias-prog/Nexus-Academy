import { randomUUID } from "node:crypto";
import type { Request } from "express";
import pino from "pino";

export const logger = pino({
  level:
    process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers.set-cookie",
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.sessionToken",
    ],
    censor: "[redigido]",
  },
});

function readCorrelationHeader(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

export function getCorrelationIdFromRequest(req: Request): string {
  const headerCorrelationId = readCorrelationHeader(
    req.headers["x-correlation-id"]
  );

  if (headerCorrelationId) {
    return headerCorrelationId;
  }

  const reqWithId = req as Request & { id?: unknown };
  if (typeof reqWithId.id === "string" && reqWithId.id.length > 0) {
    return reqWithId.id;
  }

  return randomUUID();
}
