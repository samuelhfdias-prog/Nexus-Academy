import pino from "pino";
import { ENV } from "./env";

/**
 * Logger estruturado (JSON em produção). Campos sensíveis são mascarados mesmo
 * que alguém os registre por engano: senhas, hashes, tokens e cookies nunca
 * devem aparecer em log.
 */
export const logger = pino({
  level: ENV.logLevel,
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
