/** Esquemas de validação e utilitários compartilhados pelos routers. */
import { z } from "zod";
import { COOKIE_NAME, THEMATIC_AREAS } from "@shared/const";
import { getSessionCookieOptions, SESSION_TTL_MS } from "../_core/cookies";
import type { TrpcContext } from "../_core/context";

export const id = z.number().int().positive();
export const thematicArea = z.enum(
  THEMATIC_AREAS as unknown as [string, ...string[]]
);
export const trimmed = (min: number, max: number) =>
  z.string().trim().min(min).max(max);

/** Data no formato AAAA-MM-DD (opcionalmente com horário ISO). */
export const dateStr = z
  .string()
  .max(40)
  .refine(
    v =>
      /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(v) &&
      !Number.isNaN(Date.parse(v)),
    {
      message: "Data inválida. Use o formato AAAA-MM-DD.",
    }
  );

/** Tags enviadas como JSON de array de strings (formato usado pelo front). */
export const tagsJson = z
  .string()
  .max(1000)
  .refine(
    v => {
      try {
        const arr = JSON.parse(v);
        return (
          Array.isArray(arr) &&
          arr.length <= 8 &&
          arr.every(t => typeof t === "string" && t.length <= 50)
        );
      } catch {
        return false;
      }
    },
    { message: "Tags inválidas (máximo 8, até 50 caracteres cada)." }
  );

export const toIso = (d: string) => new Date(d).toISOString();
export const insertedId = (r: unknown) => {
  const raw = (r as { lastInsertRowid?: bigint | number } | null)
    ?.lastInsertRowid;
  return raw == null ? null : Number(raw);
};

export function setSessionCookie(ctx: TrpcContext, token: string) {
  ctx.res.cookie(COOKIE_NAME, token, {
    ...getSessionCookieOptions(ctx.req),
    maxAge: SESSION_TTL_MS,
  });
}

export const pagination = z.object({
  page: z.number().int().min(1).max(10_000).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

/** Data de calendário estrita AAAA-MM-DD (recusa 30/02, que o Date "rola" para março). */
export const isValidYmd = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

export const ymd = z
  .string()
  .refine(isValidYmd, { message: "Data inválida. Use o formato AAAA-MM-DD." });

/** Hoje (UTC) como AAAA-MM-DD. */
export const todayYmd = (now = new Date()) => now.toISOString().slice(0, 10);

/** Soma dias a uma data AAAA-MM-DD. */
export const addDaysYmd = (v: string, days: number) =>
  new Date(Date.parse(`${v}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Horário HH:MM (00:00–23:59). */
export const hhmm = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Horário inválido (HH:MM)." });

/**
 * Link de comprovação: só http(s) (bloqueia javascript:, data:, file:), sem
 * credenciais embutidas e com até 500 caracteres. Vazio vira null.
 */
export const evidenceUrl = z
  .string()
  .trim()
  .max(500, { message: "Link muito longo (máx. 500 caracteres)." })
  .transform(v => (v === "" ? null : v))
  .refine(
    v => {
      if (v === null) return true;
      try {
        const u = new URL(v);
        return (
          (u.protocol === "https:" || u.protocol === "http:") &&
          !u.username &&
          !u.password &&
          u.hostname.includes(".")
        );
      } catch {
        return false;
      }
    },
    { message: "Informe um link completo começando com https://" }
  )
  // Grava a forma canônica: aspas, < > e espaços ficam codificados (%22, %3C…)
  // e o link nunca carrega marcação, mesmo que um dia seja exibido sem escape.
  .transform(v => (v === null ? null : new URL(v).href))
  .refine(v => v === null || v.length <= 500, {
    message: "Link muito longo (máx. 500 caracteres).",
  })
  .nullish();
