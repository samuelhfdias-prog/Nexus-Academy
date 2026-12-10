/** Acesso a dados — Usuários. */
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { type InsertUser, users } from "../../drizzle/schema";
import { getDb } from "./client";
export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function updateUser(id: number, data: Partial<InsertUser>) {
  // Sem campos (ex.: só chaves desconhecidas, descartadas pelo zod): nada a
  // fazer. Antes, o drizzle lançava "No values to set" e a API respondia 500.
  if (!Object.values(data).some(v => v !== undefined)) return;
  const db = await getDb();
  if (!db) return;
  await db.update(users).set(data).where(eq(users.id, id));
}

export async function getAllUsers(page = 1, limit = 20) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const offset = (page - 1) * limit;
  const data = await db
    .select()
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset(offset);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  return { data, total: Number(count) };
}

export async function updateUserRole(
  id: number,
  role: "aluno" | "professor" | "admin"
) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ role }).where(eq(users.id, id));
}

/** Invalida todas as sessões ativas do usuário. */
export async function bumpSessionVersion(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
}

export async function countAdmins() {
  const db = await getDb();
  if (!db) return 0;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(and(eq(users.role, "admin"), isNull(users.deletedAt)));
  return Number(count);
}

/** Registra a ciência da Política de Privacidade (versão e momento). */
export async function recordPrivacyAcceptance(userId: number, version: string) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({
      privacyVersion: version,
      privacyAcceptedAt: new Date().toISOString(),
    })
    .where(eq(users.id, userId));
}
