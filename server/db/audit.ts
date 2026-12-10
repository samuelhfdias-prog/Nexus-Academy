/** Acesso a dados — trilha de auditoria (somente inserção e leitura). */
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { auditLog, users } from "../../drizzle/schema";
import { getDb, type DbOrTx } from "./client";

export type AuditInsert = typeof auditLog.$inferInsert;

export async function insertAudit(row: AuditInsert, tx?: DbOrTx) {
  const db = tx ?? (await getDb());
  if (!db) return;
  await db.insert(auditLog).values(row);
}

export type AuditFilters = {
  action?: string;
  actorId?: number;
  from?: string; // AAAA-MM-DD
  to?: string; // AAAA-MM-DD
  page: number;
  limit: number;
};

function where(f: Omit<AuditFilters, "page" | "limit">) {
  return and(
    f.action ? eq(auditLog.action, f.action) : undefined,
    f.actorId ? eq(auditLog.actorId, f.actorId) : undefined,
    f.from ? gte(auditLog.at, `${f.from} 00:00:00`) : undefined,
    f.to ? lte(auditLog.at, `${f.to} 23:59:59`) : undefined
  );
}

/** Lista paginada, com nome e papel de quem agiu (sem e-mail). */
export async function listAudit(f: AuditFilters) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const actor = alias(users, "actor");
  const cond = where(f);
  const [data, [{ total }]] = await Promise.all([
    db
      .select({
        id: auditLog.id,
        at: auditLog.at,
        action: auditLog.action,
        targetType: auditLog.targetType,
        targetId: auditLog.targetId,
        projectId: auditLog.projectId,
        ip: auditLog.ip,
        meta: auditLog.meta,
        actorId: auditLog.actorId,
        actorName: actor.name,
        actorRole: actor.role,
      })
      .from(auditLog)
      .leftJoin(actor, eq(auditLog.actorId, actor.id))
      .where(cond)
      .orderBy(desc(auditLog.id))
      .limit(f.limit)
      .offset((f.page - 1) * f.limit),
    db
      .select({ total: sql<number>`count(*)` })
      .from(auditLog)
      .where(cond),
  ]);
  return { data, total: Number(total) };
}

/** Eventos de que o próprio titular é autor (para a exportação de dados). */
export async function auditOfActor(userId: number, limit = 2000) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      at: auditLog.at,
      action: auditLog.action,
      targetType: auditLog.targetType,
      targetId: auditLog.targetId,
      ip: auditLog.ip,
    })
    .from(auditLog)
    .where(eq(auditLog.actorId, userId))
    .orderBy(desc(auditLog.id))
    .limit(limit);
}
