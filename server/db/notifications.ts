/** Acesso a dados — Notificações. */
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { type InsertNotification, notifications } from "../../drizzle/schema";
import { getDb, type DbOrTx } from "./client";

/**
 * Cria uma notificação. `link` deve ser um caminho interno (começando com "/")
 * para evitar redirecionamento a sites externos a partir da notificação.
 */
export async function createNotification(
  data: InsertNotification,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return null;
  const link =
    data.link && data.link.startsWith("/") && !data.link.startsWith("//")
      ? data.link
      : null;
  return db.insert(notifications).values({ ...data, link });
}

/** Já existe uma notificação NÃO lida deste usuário para este link? (evita avisos repetidos) */
export async function hasUnreadNotificationForLink(
  userId: number,
  link: string
) {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.link, link),
        eq(notifications.read, false)
      )
    )
    .limit(1);
  return !!row;
}

/**
 * Lista paginada por cursor (id decrescente). Estável mesmo com notificações
 * novas chegando entre uma página e outra, diferente de OFFSET.
 */
export async function listNotifications(
  userId: number,
  limit: number,
  cursor?: number
) {
  const db = await getDb();
  if (!db) return { items: [], nextCursor: null as number | null };
  const rows = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        cursor ? lt(notifications.id, cursor) : undefined
      )
    )
    .orderBy(desc(notifications.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

export async function countUnreadNotifications(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(eq(notifications.userId, userId), eq(notifications.read, false))
    );
  return Number(count);
}

/** Marca UMA notificação como lida. Retorna false se ela não existe ou não é do usuário. */
export async function markNotificationRead(userId: number, id: number) {
  const db = await getDb();
  if (!db) return false;
  const res = await db
    .update(notifications)
    .set({ read: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning({ id: notifications.id });
  return res.length > 0;
}

export async function markAllNotificationsRead(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ read: true })
    .where(
      and(eq(notifications.userId, userId), eq(notifications.read, false))
    );
}
