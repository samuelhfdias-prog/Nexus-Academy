import express from "express";
import { createServer } from "node:http";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { pingDb } from "../db/client";
import { createContext } from "./context";
import { ENV } from "./env";
import { logger } from "./logger";
import { registerStorageProxy } from "./storageProxy";

/**
 * Cabeçalhos de segurança. A CSP só é aplicada em produção porque o servidor de
 * desenvolvimento do Vite injeta scripts inline (HMR).
 */
function securityHeaders() {
  const analyticsOrigin = (() => {
    try {
      return process.env.VITE_ANALYTICS_ENDPOINT
        ? new URL(process.env.VITE_ANALYTICS_ENDPOINT).origin
        : null;
    } catch {
      return null;
    }
  })();

  return helmet({
    contentSecurityPolicy: ENV.isProduction
      ? {
          useDefaults: true,
          directives: {
            "default-src": ["'self'"],
            "script-src": [
              "'self'",
              ...(analyticsOrigin ? [analyticsOrigin] : []),
            ],
            "style-src": [
              "'self'",
              "'unsafe-inline'",
              "https://fonts.googleapis.com",
            ],
            "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
            "img-src": ["'self'", "data:", "blob:"],
            "connect-src": [
              "'self'",
              ...(analyticsOrigin ? [analyticsOrigin] : []),
            ],
            "frame-ancestors": ["'none'"],
            "object-src": ["'none'"],
            "base-uri": ["'self'"],
            "form-action": ["'self'"],
            // HSTS já força HTTPS; este diretivo quebraria `pnpm start` servido em HTTP.
            "upgrade-insecure-requests": null,
          },
        }
      : false,
    strictTransportSecurity: ENV.isProduction
      ? { maxAge: 15552000, includeSubDomains: true }
      : false,
    crossOriginEmbedderPolicy: false,
  });
}

export type CreateAppOptions = {
  /** false em testes: não monta Vite nem os arquivos estáticos do cliente. */
  serveClient?: boolean;
};

/**
 * Monta o app Express (sem escutar em porta). Separado do index.ts para que
 * testes possam subir o servidor HTTP real numa porta aleatória.
 */
export async function createApp({ serveClient = true }: CreateAppOptions = {}) {
  const app = express();
  const server = createServer(app);

  app.disable("x-powered-by");
  // Necessário atrás de proxy reverso (Nginx, Render, Railway…) para que
  // req.ip e req.protocol reflitam o cliente real (rate limit e cookie secure).
  if (ENV.trustProxy > 0) app.set("trust proxy", ENV.trustProxy);

  app.use(securityHeaders());

  // Log estruturado por requisição (cookies e Set-Cookie mascarados pelo logger).
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: req => req.url === "/healthz" || !req.url?.startsWith("/api"),
      },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500
          ? "error"
          : res.statusCode >= 400
            ? "warn"
            : "info",
      serializers: {
        req: req => ({ method: req.method, url: req.url?.split("?")[0] }),
        res: res => ({ statusCode: res.statusCode }),
      },
    })
  );

  /** Verificação de saúde para orquestradores/monitoramento. Não exige login. */
  app.get("/healthz", async (_req, res) => {
    const dbOk = await pingDb();
    res
      .status(dbOk ? 200 : 503)
      .set("Cache-Control", "no-store")
      .json({
        status: dbOk ? "ok" : "degraded",
        db: dbOk ? "ok" : "error",
        uptimeSeconds: Math.round(process.uptime()),
      });
  });

  // A API só recebe JSON pequeno; 50 MB permitia esgotar memória com um único POST.
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ limit: "100kb", extended: false }));
  registerStorageProxy(app);

  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext })
  );

  if (serveClient) {
    // Import dinâmico: o Vite só é carregado quando o cliente é servido.
    const { serveStatic, setupVite } = await import("./vite");
    if (process.env.NODE_ENV === "development") await setupVite(app, server);
    else serveStatic(app);
  }

  return { app, server };
}
