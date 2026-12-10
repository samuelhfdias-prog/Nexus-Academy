/**
 * Retenção e descarte (LGPD art. 15 e 16; princípio da necessidade, art. 6º,
 * III): apaga o que já cumpriu a finalidade, nos prazos de RETENTION_DAYS.
 *
 * Idempotente e barata. Sem cron no serverless: roda no máximo a cada 12 h,
 * disparada pelo login, e também pelo botão do admin ou por
 * `node dist/retention.js` (VM). Um gatilho do banco impede apagar trilha de
 * auditoria dentro do prazo, mesmo que alguém altere este código.
 */
import { and, eq, isNotNull, lt, or, sql } from "drizzle-orm";
import {
  auditLog,
  notifications,
  participationRequests,
  passwordResetTokens,
  rateLimits,
} from "../../drizzle/schema";
import { RETENTION_DAYS } from "@shared/privacy";
import { getDb } from "../db/client";
import { logger } from "../_core/logger";

const DAY = 86_400_000;
/** "AAAA-MM-DD HH:MM:SS" (formato do CURRENT_TIMESTAMP do SQLite). */
const cutoff = (now: Date, days: number) =>
  new Date(now.getTime() - days * DAY)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);
/** Normaliza ISO ("…T…Z") e CURRENT_TIMESTAMP para comparar como texto. */
const norm = (col: unknown) => sql`substr(replace(${col}, 'T', ' '), 1, 19)`;

export type RetentionResult = {
  auditIpsErased: number;
  auditRowsDeleted: number;
  notificationsDeleted: number;
  requestsDeleted: number;
  resetTokensDeleted: number;
  rateLimitsDeleted: number;
};

export async function runRetention(now = new Date()): Promise<RetentionResult> {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  const R = RETENTION_DAYS;

  const ips = await db
    .update(auditLog)
    .set({ ip: null })
    .where(
      and(isNotNull(auditLog.ip), lt(norm(auditLog.at), cutoff(now, R.auditIp)))
    )
    .returning({ id: auditLog.id });

  const oldAudit = await db
    .delete(auditLog)
    .where(lt(norm(auditLog.at), cutoff(now, R.auditRows)))
    .returning({ id: auditLog.id });

  const notes = await db
    .delete(notifications)
    .where(
      or(
        and(
          eq(notifications.read, true),
          lt(norm(notifications.createdAt), cutoff(now, R.notificationsRead))
        ),
        lt(norm(notifications.createdAt), cutoff(now, R.notificationsAll))
      )
    )
    .returning({ id: notifications.id });

  const requests = await db
    .delete(participationRequests)
    .where(
      and(
        eq(participationRequests.status, "rejeitado"),
        lt(
          norm(
            sql`coalesce(${participationRequests.reviewedAt}, ${participationRequests.createdAt})`
          ),
          cutoff(now, R.closedRequests)
        )
      )
    )
    .returning({ id: participationRequests.id });

  const tokenLimit = new Date(now.getTime() - R.resetTokens * DAY);
  const tokens = await db
    .delete(passwordResetTokens)
    .where(
      or(
        lt(passwordResetTokens.expiresAt, tokenLimit),
        lt(passwordResetTokens.usedAt, tokenLimit)
      )
    )
    .returning({ id: passwordResetTokens.id });

  const limits = await db
    .delete(rateLimits)
    .where(lt(rateLimits.resetAt, now.getTime()))
    .returning({ key: rateLimits.key });

  return {
    auditIpsErased: ips.length,
    auditRowsDeleted: oldAudit.length,
    notificationsDeleted: notes.length,
    requestsDeleted: requests.length,
    resetTokensDeleted: tokens.length,
    rateLimitsDeleted: limits.length,
  };
}

let lastRun = 0;
const EVERY_MS = 12 * 60 * 60 * 1000;

/** Disparo oportunista (no máximo a cada 12 h por instância); nunca lança. */
export async function runRetentionIfDue(now = Date.now()) {
  // Nos testes, a rotina roda só quando chamada (evita apagar dados de outro teste).
  if (process.env.NODE_ENV === "test") return null;
  if (now - lastRun < EVERY_MS) return null;
  lastRun = now;
  try {
    const result = await runRetention(new Date(now));
    logger.info({ result }, "Rotina de retenção executada");
    return result;
  } catch (err) {
    logger.error({ err }, "Falha na rotina de retenção");
    return null;
  }
}
