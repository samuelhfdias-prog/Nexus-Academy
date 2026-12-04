/**
 * Padrões do modo demonstração na Vercel, aplicados ANTES de qualquer módulo
 * ler process.env (server/vercel.ts importa este arquivo primeiro).
 *
 * Objetivo: "importar o repositório e clicar em Deploy" funcionar sem
 * configurar variáveis. Tudo aqui pode ser sobrescrito no painel.
 */
import { randomBytes } from "node:crypto";
import { DEMO_DEFAULT_PASSWORD } from "@shared/demo";

const env = process.env;
env.NODE_ENV ??= "production";
env.DATABASE_URL ||= "file:/tmp/nexus-demo.db";
env.TRUST_PROXY ||= "1";
env.DEMO_PASSWORD ||= DEMO_DEFAULT_PASSWORD;

const host = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
if (!env.APP_URL && host) env.APP_URL = `https://${host}`;

if (!env.JWT_SECRET) {
  // Aceitável só aqui: o banco também é recriado a cada cold start, então
  // sessões não sobreviveriam de qualquer forma. Em produção real, defina-o.
  env.JWT_SECRET = randomBytes(48).toString("base64url");
  console.warn(
    "[demo] JWT_SECRET não definido: usando um segredo aleatório por instância"
  );
}
