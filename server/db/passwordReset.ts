/** Acesso a dados — tokens de redefinição de senha. */
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { passwordResetTokens, users } from "../../drizzle/schema";
import { getDb } from "./client";

export async function createPasswordResetToken(
  userId: number,
  tokenHash: string,
  expiresAt: Date
) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  await db.transaction(async tx => {
    // Um link novo invalida os anteriores ainda não usados.
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetTokens.userId, userId),
          isNull(passwordResetTokens.usedAt)
        )
      );
    await tx
      .insert(passwordResetTokens)
      .values({ userId, tokenHash, expiresAt });
  });
}

/**
 * Consome o token e troca a senha numa única transação: marca o token como
 * usado (só se ainda válido), grava o novo hash, zera o bloqueio de login e
 * incrementa sessionVersion (encerra todas as sessões abertas).
 * Retorna o id do usuário, ou null se o token for inválido, expirado ou já usado.
 */
export async function consumePasswordResetToken(
  tokenHash: string,
  newPasswordHash: string
) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  return db.transaction(async tx => {
    const now = new Date();
    const [token] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .returning({ userId: passwordResetTokens.userId });
    if (!token) return null;

    await tx
      .update(users)
      .set({
        passwordHash: newPasswordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: now.toISOString(),
      })
      .where(eq(users.id, token.userId));
    return token.userId;
  });
}
