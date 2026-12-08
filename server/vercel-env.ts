/**
 * Padrões do deploy na Vercel, aplicados ANTES de qualquer módulo ler
 * process.env (server/vercel.ts importa este arquivo primeiro).
 *
 * Dois modos:
 *  - demonstração (padrão): "importar e clicar em Deploy" funciona sem
 *    variáveis. SQLite efêmero em /tmp, contas e projetos de exemplo.
 *  - produção (NEXUS_MODE=production): exige banco remoto (Turso/libSQL) e
 *    JWT_SECRET; sem contas demo. Escala com várias instâncias.
 */
import { randomBytes } from "node:crypto";
import { DEMO_DEFAULT_PASSWORD } from "@shared/demo";
import { isLocalDatabase } from "./db/client";

const env = process.env;
env.NODE_ENV ??= "production";
env.TRUST_PROXY ||= "1";
const host = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
if (!env.APP_URL && host) env.APP_URL = `https://${host}`;

export const isProductionMode = env.NEXUS_MODE === "production";

if (isProductionMode) {
  // Falha cedo e com mensagem clara (o /api responde 500 até corrigir).
  if (!env.DATABASE_URL || isLocalDatabase(env.DATABASE_URL))
    throw new Error(
      "[vercel] NEXUS_MODE=production exige DATABASE_URL remoto (libsql://…) e DATABASE_AUTH_TOKEN"
    );
  // JWT_SECRET é validado por env.ts (obrigatório e com ≥ 32 bytes).
} else {
  env.DATABASE_URL ||= "file:/tmp/nexus-demo.db";
  if (!env.DEMO_PASSWORD) {
    env.DEMO_PASSWORD = DEMO_DEFAULT_PASSWORD;
    env.DEMO_PUBLIC = "1"; // senha pública ⇒ ativa as proteções de privacidade
  }
  if (!env.JWT_SECRET) {
    // Aceitável só na demo: o banco também é recriado a cada cold start.
    env.JWT_SECRET = randomBytes(48).toString("base64url");
    console.warn(
      "[demo] JWT_SECRET não definido: usando um segredo aleatório por instância"
    );
  }
}
