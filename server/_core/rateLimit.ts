import type { Request } from "express";
import { sql } from "drizzle-orm";
import { rateLimits } from "../../drizzle/schema";
import { getDb, isLocalDatabase } from "../db/client";

/**
 * Rate limit por chave (janela fixa), com dois armazenamentos:
 *
 * - "memory": Map no processo. Rápido; correto com UMA instância.
 * - "db": tabela rate_limits, com upsert atômico. Vale entre instâncias
 *   (serverless, réplicas). Escolhido automaticamente quando o banco é remoto
 *   (Turso/libSQL), ou forçado com RATE_LIMIT_STORE=db|memory.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  buckets.forEach((b, k) => {
    if (b.resetAt <= now) buckets.delete(k);
  });
}

/** Versão em memória (síncrona). Retorna true se a chamada é permitida. */
export function hit(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now()
): boolean {
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count += 1;
  return b.count <= max;
}

/** Versão no banco: um único statement, atômico mesmo com várias instâncias. */
export async function hitDb(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now()
): Promise<boolean> {
  const db = await getDb();
  if (!db) return true;
  const resetAt = now + windowMs;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN ${resetAt} ELSE ${rateLimits.resetAt} END`,
      },
    })
    .returning({ count: rateLimits.count });
  // Limpeza ocasional de janelas vencidas (~1% das chamadas), sem cron.
  if (Math.random() < 0.01)
    await db.delete(rateLimits).where(sql`${rateLimits.resetAt} <= ${now}`);
  return (row?.count ?? 1) <= max;
}

export function rateLimitStore(): "memory" | "db" {
  const forced = process.env.RATE_LIMIT_STORE;
  if (forced === "db" || forced === "memory") return forced;
  return isLocalDatabase() ? "memory" : "db";
}

/** Ponto único usado pelo middleware: escolhe o armazenamento. */
export async function consume(
  key: string,
  max: number,
  windowMs: number
): Promise<boolean> {
  return rateLimitStore() === "db"
    ? hitDb(key, max, windowMs)
    : hit(key, max, windowMs);
}

/** IP do cliente. Depende de `app.set("trust proxy", n)` estar correto atrás de proxy. */
export function clientIp(
  req: Pick<Request, "ip" | "socket"> | undefined
): string {
  return req?.ip || req?.socket?.remoteAddress || "unknown";
}

export function resetRateLimitsForTests() {
  buckets.clear();
}
