/** Acesso a dados — Financeiro do projeto (valores sempre em centavos). */
import { and, desc, eq, sql } from "drizzle-orm";
import {
  type InsertProjectExpense,
  projectBudgets,
  projectExpenses,
  users,
} from "../../drizzle/schema";
import { getDb } from "./client";

export async function getBudgetCents(projectId: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select({ budgetCents: projectBudgets.budgetCents })
    .from(projectBudgets)
    .where(eq(projectBudgets.projectId, projectId));
  return row?.budgetCents ?? null;
}

/** `null` remove o orçamento previsto. */
export async function setBudgetCents(
  projectId: number,
  budgetCents: number | null,
  updatedBy: number
) {
  const db = await getDb();
  if (!db) return;
  if (budgetCents === null) {
    await db
      .delete(projectBudgets)
      .where(eq(projectBudgets.projectId, projectId));
    return;
  }
  await db
    .insert(projectBudgets)
    .values({ projectId, budgetCents, updatedBy })
    .onConflictDoUpdate({
      target: projectBudgets.projectId,
      set: {
        budgetCents,
        updatedBy,
        updatedAt: new Date().toISOString(),
      },
    });
}

export async function listExpenses(
  projectId: number,
  opts: { page: number; limit: number; category?: string }
) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const where = and(
    eq(projectExpenses.projectId, projectId),
    opts.category
      ? eq(projectExpenses.category, opts.category as never)
      : undefined
  );
  const [data, [{ total }]] = await Promise.all([
    db
      .select({
        expense: projectExpenses,
        createdByName: users.name,
      })
      .from(projectExpenses)
      .leftJoin(users, eq(projectExpenses.createdBy, users.id))
      .where(where)
      .orderBy(desc(projectExpenses.spentOn), desc(projectExpenses.id))
      .limit(opts.limit)
      .offset((opts.page - 1) * opts.limit),
    db
      .select({ total: sql<number>`count(*)` })
      .from(projectExpenses)
      .where(where),
  ]);
  return { data, total: Number(total) };
}

/** Todos os lançamentos (para exportação), com teto de segurança. */
export async function exportExpenses(projectId: number, cap = 5000) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(projectExpenses)
    .where(eq(projectExpenses.projectId, projectId))
    .orderBy(projectExpenses.spentOn, projectExpenses.id)
    .limit(cap);
}

export async function getExpenseById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select()
    .from(projectExpenses)
    .where(eq(projectExpenses.id, id));
  return row ?? null;
}

export async function insertExpense(data: InsertProjectExpense) {
  const db = await getDb();
  if (!db) return;
  await db.insert(projectExpenses).values(data);
}

export async function updateExpense(
  id: number,
  data: Partial<InsertProjectExpense>
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(projectExpenses)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projectExpenses.id, id));
}

export async function deleteExpense(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(projectExpenses).where(eq(projectExpenses.id, id));
}

/** Totais para o painel: geral, por categoria e por mês (AAAA-MM). */
export async function expenseTotals(projectId: number) {
  const db = await getDb();
  if (!db) return { totalCents: 0, count: 0, byCategory: [], byMonth: [] };
  const where = eq(projectExpenses.projectId, projectId);
  const [[all], byCategory, byMonth] = await Promise.all([
    db
      .select({
        total: sql<number>`coalesce(sum(${projectExpenses.amountCents}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(projectExpenses)
      .where(where),
    db
      .select({
        category: projectExpenses.category,
        totalCents: sql<number>`sum(${projectExpenses.amountCents})`,
        count: sql<number>`count(*)`,
      })
      .from(projectExpenses)
      .where(where)
      .groupBy(projectExpenses.category)
      .orderBy(desc(sql`sum(${projectExpenses.amountCents})`)),
    db
      .select({
        month: sql<string>`substr(${projectExpenses.spentOn}, 1, 7)`,
        totalCents: sql<number>`sum(${projectExpenses.amountCents})`,
      })
      .from(projectExpenses)
      .where(where)
      .groupBy(sql`substr(${projectExpenses.spentOn}, 1, 7)`)
      .orderBy(sql`substr(${projectExpenses.spentOn}, 1, 7)`),
  ]);
  return {
    totalCents: Number(all.total),
    count: Number(all.count),
    byCategory: byCategory.map(r => ({
      category: r.category,
      totalCents: Number(r.totalCents),
      count: Number(r.count),
    })),
    byMonth: byMonth.map(r => ({
      month: r.month,
      totalCents: Number(r.totalCents),
    })),
  };
}
