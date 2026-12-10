import { z } from "zod";

/** Segredo usado apenas em desenvolvimento/testes. Nunca aceito em produção. */
const DEV_ONLY_SECRET = "dev-only-secret-not-for-production-use-0000";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  JWT_SECRET: z.string().optional(),
  VITE_APP_ID: z.string().default("nexus_academic"),
  DATABASE_URL: z.string().default("file:./sqlite.db"),
  /** Número de proxies reversos confiáveis à frente do app (para req.ip correto). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  /** URL pública do app, usada em links enviados por e-mail. */
  APP_URL: z.string().url().optional(),
  /** Definidas automaticamente pelos provedores; usadas se APP_URL não for informado. */
  RENDER_EXTERNAL_URL: z.string().url().optional(),
  RAILWAY_PUBLIC_DOMAIN: z.string().optional(),
  /** Ex.: smtps://usuario:senha@smtp.exemplo.com:465 — sem ele, e-mails não são enviados. */
  SMTP_URL: z.string().default(""),
  MAIL_FROM: z.string().default("Nexus Academic <nao-responda@localhost>"),
  /** LGPD: identificação do controlador e do encarregado (art. 41, §1º). */
  PRIVACY_CONTROLLER: z
    .string()
    .default("Faculdade de Tecnologia de Pompéia (Centro Paula Souza)"),
  PRIVACY_DPO_NAME: z.string().optional(),
  PRIVACY_DPO_EMAIL: z.string().email().optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .optional(),
});

export type AppEnv = ReturnType<typeof loadEnv>;

/**
 * Valida as variáveis de ambiente. Em produção, falha cedo (no boot) se o
 * segredo de sessão estiver ausente ou fraco — antes, um fallback fixo
 * permitia forjar sessões de qualquer usuário.
 */
export function loadEnv(
  source: Record<string, string | undefined> = process.env
) {
  // Variável definida mas vazia (comum em painéis de deploy) = não definida.
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, v]) => v !== "")
  );
  const parsed = envSchema.safeParse(cleaned);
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
      throw new Error(
        "[Env] JWT_SECRET não pode ser o segredo de desenvolvimento."
      );
    }
  }

  return {
    appId: e.VITE_APP_ID,
    cookieSecret:
      e.JWT_SECRET && e.JWT_SECRET.length > 0 ? e.JWT_SECRET : DEV_ONLY_SECRET,
    databaseUrl: e.DATABASE_URL,
    isProduction,
    isTest: e.NODE_ENV === "test",
    trustProxy: e.TRUST_PROXY,
    appUrl: (
      e.APP_URL ??
      e.RENDER_EXTERNAL_URL ??
      (e.RAILWAY_PUBLIC_DOMAIN
        ? `https://${e.RAILWAY_PUBLIC_DOMAIN}`
        : "http://localhost:3000")
    ).replace(/\/+$/, ""),
    smtpUrl: e.SMTP_URL,
    privacy: {
      controller: e.PRIVACY_CONTROLLER,
      dpoName: e.PRIVACY_DPO_NAME ?? null,
      dpoEmail: e.PRIVACY_DPO_EMAIL ?? null,
    },
    mailFrom: e.MAIL_FROM,
    logLevel:
      e.LOG_LEVEL ??
      (e.NODE_ENV === "test" ? "silent" : isProduction ? "info" : "debug"),
  };
}

export const ENV = loadEnv();
