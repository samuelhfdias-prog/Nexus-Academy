import cors, { type CorsOptions } from "cors";
import type { Express, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { ENV } from "./env";
import { getCorrelationIdFromRequest, logger } from "./logger";

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
];

const AUTH_RATE_LIMIT_PATHS = [
  "/api/trpc/auth.login",
  "/api/trpc/auth.register",
  "/api/trpc/auth.checkPasswordStrength",
];

function parseCorsOrigins() {
  const configuredOrigins = ENV.corsOrigins
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

  if (configuredOrigins.length > 0) {
    return configuredOrigins;
  }

  return ENV.isProduction ? [] : DEFAULT_DEV_ORIGINS;
}

function isDefaultLocalDevOrigin(origin: string) {
  if (ENV.isProduction || ENV.corsOrigins.trim()) return false;

  try {
    const url = new URL(origin);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

function createCorsOptions(): CorsOptions {
  const allowedOrigins = parseCorsOrigins();

  return {
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "X-Correlation-Id",
      "X-TRPC-Source",
    ],
    credentials: true,
    maxAge: 600,
    methods: ["GET", "POST", "OPTIONS"],
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isDefaultLocalDevOrigin(origin)
      ) {
        callback(null, true);
        return;
      }

      callback(new Error("Origem não permitida pelo CORS."));
    },
  };
}

export function createAuthRateLimiter(options?: {
  limit?: number;
  windowMs?: number;
}): RequestHandler {
  return rateLimit({
    legacyHeaders: false,
    limit: options?.limit ?? 20,
    message: {
      error:
        "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
    },
    standardHeaders: true,
    windowMs: options?.windowMs ?? 15 * 60 * 1000,
  });
}

export function configureHttpSecurity(app: Express) {
  const corsOptions = createCorsOptions();
  const helmetOptions = ENV.isProduction
    ? {}
    : { contentSecurityPolicy: false };

  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      autoLogging: process.env.NODE_ENV !== "test",
      customProps: req => ({
        correlationId: getCorrelationIdFromRequest(req),
      }),
      genReqId: req => getCorrelationIdFromRequest(req),
      logger,
    })
  );
  app.use(helmet(helmetOptions));
  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));

  const authRateLimiter = createAuthRateLimiter();
  for (const path of AUTH_RATE_LIMIT_PATHS) {
    app.use(path, authRateLimiter);
  }
}
