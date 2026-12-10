import pino from "pino";
import { ENV } from "./env";

/**
 * Logger estruturado (JSON em produção). Campos sensíveis são mascarados mesmo
 * que alguém os registre por engano: senhas, hashes, tokens e cookies nunca
 * devem aparecer em log.
 */
/**
 * Erros do Drizzle trazem os VALORES da consulta na mensagem ("params: …") e
 * no campo `params`: e-mail, hash de senha, descrições, valores. `redact` só
 * atua em chaves, não dentro de textos; por isso o serializador remove os
 * parâmetros da mensagem, do campo e de toda a cadeia de `cause`.
 */
export function stripQueryParams(message: string): string {
  // Sem "    at" depois: params até o fim do texto (mensagem isolada).
  return /\n\s+at /.test(message)
    ? message
    : message.replace(/\nparams: [\s\S]*$/, "\nparams: [omitidos]");
}

export function safeErrSerializer(err: unknown): unknown {
  // Trechos exatos "params: …" de cada erro da cadeia (o pino concatena as
  // mensagens e pilhas das causas num texto só).
  const leaks: string[] = [];
  const seen = new WeakSet<object>();
  for (let e: unknown = err, i = 0; e && typeof e === "object" && i < 10; i++) {
    if (seen.has(e)) break;
    seen.add(e);
    const params = (e as { params?: unknown }).params;
    if (Array.isArray(params) && params.length) leaks.push(`params: ${params}`);
    e = (e as { cause?: unknown }).cause;
  }
  const scrub = (text: string) => {
    let out = text;
    for (const leak of leaks) out = out.split(leak).join("params: [omitidos]");
    return stripQueryParams(out);
  };
  const base = (
    err instanceof Error
      ? pino.stdSerializers.err(err)
      : err && typeof err === "object"
        ? { ...err }
        : err
  ) as Record<string, unknown> | unknown;
  if (!base || typeof base !== "object") return base;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
    if (k === "params") continue;
    out[k] = typeof v === "string" ? scrub(v) : v;
  }
  return out;
}

export const logger = pino({
  level: ENV.logLevel,
  serializers: { err: safeErrSerializer, error: safeErrSerializer },
  base: { service: "nexus-academic" },
  redact: {
    paths: [
      "password",
      "*.password",
      "passwordHash",
      "*.passwordHash",
      "token",
      "*.token",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "email",
      "*.email",
    ],
    censor: "[redacted]",
  },
});
