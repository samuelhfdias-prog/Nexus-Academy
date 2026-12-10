/**
 * Redefinição de senha por link de uso único.
 *
 * - Token de 256 bits (crypto.randomBytes); o banco guarda só o SHA-256.
 * - Validade de 30 minutos; um link novo invalida os anteriores.
 * - A resposta ao pedido é sempre a mesma, exista ou não a conta.
 * - Ao redefinir: grava o novo hash, desbloqueia a conta e encerra todas as
 *   sessões abertas, tudo na mesma transação.
 */
import crypto from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { passwordResetTokens, users } from "../../drizzle/schema";
import { hashPassword, validatePasswordStrength } from "../auth-local";
import { ENV } from "../_core/env";
import { logger } from "../_core/logger";
import { sendMail } from "../_core/mailer";
import { getDb } from "../db/client";
import {
  consumePasswordResetToken,
  createPasswordResetToken,
} from "../db/passwordReset";
import { badRequest, notFound } from "./errors";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const INVALID_LINK =
  "Este link de redefinição é inválido ou expirou. Peça um novo.";

const sha256 = (v: string) =>
  crypto.createHash("sha256").update(v).digest("hex");

async function issueToken(userId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await createPasswordResetToken(userId, sha256(token), expiresAt);
  return { url: `${ENV.appUrl}/redefinir-senha?token=${token}`, expiresAt };
}

/** Pedido público. Não revela se o e-mail existe: o chamador sempre responde igual. */
export async function requestPasswordReset(email: string) {
  const db = await getDb();
  if (!db) return;
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
    .limit(1);

  // Só contas locais (com senha) podem redefinir.
  if (!user?.email || !user.passwordHash) return;

  const { url } = await issueToken(user.id);
  // Sem await: o tempo de resposta não depende do envio do e-mail.
  void sendMail({
    to: user.email,
    subject: "Redefinição de senha — Nexus Academic",
    text:
      `Olá${user.name ? `, ${user.name}` : ""}!\n\n` +
      `Recebemos um pedido para redefinir a sua senha. Para criar uma nova, acesse:\n\n${url}\n\n` +
      `O link vale por 30 minutos e só pode ser usado uma vez. ` +
      `Se você não fez este pedido, ignore este e-mail: sua senha atual continua valendo.`,
  });
  logger.info({ userId: user.id }, "Link de redefinição de senha emitido");
}

/** Admin gera um link para entregar ao usuário (útil sem SMTP configurado). */
export async function createResetLinkForUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw notFound("Usuário não encontrado");
  if (!user.passwordHash) throw badRequest("Esta conta não usa senha local.");
  return issueToken(user.id);
}

export async function resetPassword(token: string, newPassword: string) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  const tokenHash = sha256(token);

  // Lê antes para validar a senha contra o e-mail e o nome do dono (sem consumir o token).
  const [row] = await db
    .select({
      userId: passwordResetTokens.userId,
      email: users.email,
      name: users.name,
    })
    .from(passwordResetTokens)
    .innerJoin(users, eq(users.id, passwordResetTokens.userId))
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date())
      )
    )
    .limit(1);
  if (!row) throw badRequest(INVALID_LINK);

  const validation = validatePasswordStrength(newPassword, {
    email: row.email,
    name: row.name,
  });
  if (!validation.isValid) throw badRequest(validation.errors[0]);

  const userId = await consumePasswordResetToken(
    tokenHash,
    await hashPassword(newPassword)
  );
  if (!userId) throw badRequest(INVALID_LINK);
  logger.info({ userId }, "Senha redefinida; sessões encerradas");
  return { userId };
}
