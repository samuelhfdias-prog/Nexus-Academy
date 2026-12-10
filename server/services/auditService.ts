/**
 * Trilha de auditoria (LGPD art. 37: registro das operações de tratamento;
 * Marco Civil art. 15: registros de acesso por 6 meses).
 *
 * Regras:
 * - Só IDs e metadados curtos. Nunca e-mail, senha, nome ou texto livre.
 * - O IP é guardado só nos eventos de acesso (login, falha, cadastro…) e
 *   apagado pela rotina de retenção. Na demo pública (senha de admin
 *   conhecida) o IP não é guardado: qualquer visitante veria.
 * - Dentro de uma transação, passe `tx` (regra de ouro: nunca getDb() lá).
 * - Falha ao registrar não derruba a operação principal (é registrada no log
 *   do servidor), exceto quando chamada dentro de uma transação: aí o erro
 *   sobe e a transação inteira é desfeita.
 */
import type { Request } from "express";
import type { AuditAction } from "@shared/audit";
import { insertAudit } from "../db/audit";
import type { DbOrTx } from "../db/client";
import { clientIp } from "../_core/rateLimit";
import { isPublicDemo } from "../_core/demoGuard";
import { logger } from "../_core/logger";

/** Eventos de acesso: os únicos que guardam IP. */
const ACCESS_EVENTS: ReadonlySet<AuditAction> = new Set<AuditAction>([
  "auth.login",
  "auth.login_failed",
  "auth.logout",
  "auth.register",
  "auth.password_reset",
  "privacy.account_deleted",
]);

export type AuditTarget = {
  targetType?: string;
  targetId?: number | null;
  projectId?: number | null;
  /** Metadados sem dado pessoal (ex.: { from: "aluno", to: "admin" }). */
  meta?: Record<string, string | number | boolean | null>;
};

export type AuditSource = {
  actorId: number | null;
  req?: Pick<Request, "ip" | "socket">;
};

export async function audit(
  source: AuditSource,
  action: AuditAction,
  target: AuditTarget = {},
  tx?: DbOrTx
) {
  const ip =
    ACCESS_EVENTS.has(action) && !isPublicDemo() && source.req
      ? clientIp(source.req)
      : null;
  const row = {
    actorId: source.actorId,
    action,
    targetType: target.targetType ?? null,
    targetId: target.targetId ?? null,
    projectId: target.projectId ?? null,
    ip: ip === "unknown" ? null : ip,
    meta: target.meta ? JSON.stringify(target.meta).slice(0, 500) : null,
  };
  if (tx) return insertAudit(row, tx);
  try {
    await insertAudit(row);
  } catch (err) {
    logger.error({ err, action }, "Falha ao gravar a trilha de auditoria");
  }
}

/** Atalho para procedures tRPC: usa o usuário e a requisição do contexto. */
export function auditCtx(
  ctx: { user: { id: number } | null; req: Pick<Request, "ip" | "socket"> },
  action: AuditAction,
  target: AuditTarget = {},
  tx?: DbOrTx
) {
  return audit(
    { actorId: ctx.user?.id ?? null, req: ctx.req },
    action,
    target,
    tx
  );
}
