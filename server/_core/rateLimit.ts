import type { Request } from "express";

/**
 * Rate limit em memória por chave (janela fixa).
 *
 * Suficiente para uma única instância. Com várias instâncias atrás de um
 * balanceador, troque o Map por um armazenamento compartilhado (ex.: Redis).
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

/** Retorna true se a chamada é permitida; false se o limite foi excedido. */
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

/** IP do cliente. Depende de `app.set("trust proxy", n)` estar correto atrás de proxy. */
export function clientIp(
  req: Pick<Request, "ip" | "socket"> | undefined
): string {
  return req?.ip || req?.socket?.remoteAddress || "unknown";
}

export function resetRateLimitsForTests() {
  buckets.clear();
}
