import { z } from "zod";

/** Segredo usado apenas em desenvolvimento/testes. Nunca aceito em produção. */
const DEV_ONLY_SECRET = "dev-only-secret-not-for-production-use-0000";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  JWT_SECRET: z.string().optional(),
  VITE_APP_ID: z.string().default("nexus_academic"),
  DATABASE_URL: z.string().default("file:./sqlite.db"),
  OWNER_OPEN_ID: z.string().default(""),
  /** Número de proxies reversos confiáveis à frente do app (para req.ip correto). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  /** URL pública do app, usada em links enviados por e-mail. */
  APP_URL: z.string().url().default("http://localhost:3000"),
  /** Ex.: smtps://usuario:senha@smtp.exemplo.com:465 — sem ele, e-mails não são enviados. */
  SMTP_URL: z.string().default(""),
  MAIL_FROM: z.string().default("Nexus Academic <nao-responda@localhost>"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),
  BUILT_IN_FORGE_API_URL: z.string().default(""),
  BUILT_IN_FORGE_API_KEY: z.string().default(""),
});

export type AppEnv = ReturnType<typeof loadEnv>;

/**
 * Valida as variáveis de ambiente. Em produção, falha cedo (no boot) se o
 * segredo de sessão estiver ausente ou fraco — antes, um fallback fixo
 * permitia forjar sessões de qualquer usuário.
 */
export function loadEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`[Env] Configuração inválida: ${parsed.error.message}`);
  }
  const e = parsed.data;
  const isProduction = e.NODE_ENV === "production";

  if (isProduction) {
    if (!e.JWT_SECRET || Buffer.byteLength(e.JWT_SECRET) < 32) {
      throw new Error(
        "[Env] JWT_SECRET é obrigatório em produção e deve ter pelo menos 32 bytes. " +
          "Gere um com: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\""
      );
    }
    if (e.JWT_SECRET === DEV_ONLY_SECRET) {
      throw new Error("[Env] JWT_SECRET não pode ser o segredo de desenvolvimento.");
    }
  }

  return {
    appId: e.VITE_APP_ID,
    cookieSecret: e.JWT_SECRET && e.JWT_SECRET.length > 0 ? e.JWT_SECRET : DEV_ONLY_SECRET,
    databaseUrl: e.DATABASE_URL,
    ownerOpenId: e.OWNER_OPEN_ID,
    isProduction,
    isTest: e.NODE_ENV === "test",
    trustProxy: e.TRUST_PROXY,
    appUrl: e.APP_URL.replace(/\/+$/, ""),
    smtpUrl: e.SMTP_URL,
    mailFrom: e.MAIL_FROM,
    logLevel: e.LOG_LEVEL ?? (e.NODE_ENV === "test" ? "silent" : isProduction ? "info" : "debug"),
    forgeApiUrl: e.BUILT_IN_FORGE_API_URL,
    forgeApiKey: e.BUILT_IN_FORGE_API_KEY,
  };
}

export const ENV = loadEnv();
