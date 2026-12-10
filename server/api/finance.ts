import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { EXPENSE_CATEGORIES, type User } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { requireProjectManager } from "../_core/authz";
import { logger } from "../_core/logger";
import { evidenceUrl, id, pagination, todayYmd, trimmed, ymd } from "./_shared";
import {
  deleteExpense,
  exportExpenses,
  expenseTotals,
  getBudgetCents,
  getProjectById,
  projectApprovedHoursByUser,
  getExpenseById,
  insertExpense,
  listExpenses,
  setBudgetCents,
  updateExpense,
} from "../db";
import { auditCtx } from "../services/auditService";

/** Teto por lançamento/orçamento: R$ 10 milhões (em centavos). */
const MAX_CENTS = 1_000_000_000;
const cents = z.number().int().min(1).max(MAX_CENTS);
const category = z.enum(EXPENSE_CATEGORIES);

/** Gasto não pode estar no futuro (tolerância de 1 dia por fuso) nem antes de 2000. */
const spentOn = ymd.refine(
  v => v >= "2000-01-01" && v <= todayYmd(new Date(Date.now() + 86_400_000)),
  { message: "A data do gasto não pode ser futura." }
);

const expenseFields = {
  category,
  description: trimmed(3, 200),
  supplier: z.string().trim().max(120).optional(),
  amountCents: cents,
  spentOn,
  notes: z.string().trim().max(500).optional(),
  /** Nº da nota fiscal / recibo. */
  documentNumber: z.string().trim().max(60).optional(),
  /** Link para o comprovante digitalizado (http/https). */
  receiptUrl: evidenceUrl,
};

/**
 * Financeiro: leitura e escrita SOMENTE para o responsável pelo projeto e
 * administradores. Membros e demais professores não veem valores.
 */
async function loadExpenseForManager(user: User, expenseId: number) {
  const expense = await getExpenseById(expenseId);
  if (!expense)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Lançamento não encontrado",
    });
  await requireProjectManager(user, expense.projectId);
  return expense;
}

export const financeRouter = router({
  /** Painel: orçado × gasto, por categoria e por mês. */
  summary: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      const [budgetCents, totals] = await Promise.all([
        getBudgetCents(input.projectId),
        expenseTotals(input.projectId),
      ]);
      return {
        budgetCents,
        spentCents: totals.totalCents,
        remainingCents:
          budgetCents === null ? null : budgetCents - totals.totalCents,
        overBudget: budgetCents !== null && totals.totalCents > budgetCents,
        expenseCount: totals.count,
        byCategory: totals.byCategory,
        byMonth: totals.byMonth,
      };
    }),

  list: protectedProcedure
    .input(pagination.extend({ projectId: id, category: category.optional() }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return listExpenses(input.projectId, input);
    }),

  /** Todos os lançamentos, para gerar CSV no navegador (teto de 5.000). */
  export: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return exportExpenses(input.projectId);
    }),

  /**
   * Tudo o que o relatório financeiro em PDF precisa, numa chamada: dados do
   * projeto, orçado × executado, categorias, meses, todos os lançamentos (teto
   * de 5.000) e as horas aprovadas por participante (contrapartida em horas).
   */
  report: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      const [project, budgetCents, totals, expenses, hours] = await Promise.all(
        [
          getProjectById(input.projectId),
          getBudgetCents(input.projectId),
          expenseTotals(input.projectId),
          exportExpenses(input.projectId),
          projectApprovedHoursByUser(input.projectId),
        ]
      );
      if (!project)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Projeto não encontrado",
        });
      return {
        project: {
          id: project.project.id,
          title: project.project.title,
          thematicArea: project.project.thematicArea,
          status: project.project.status,
          startDate: project.project.startDate,
          endDate: project.project.endDate,
          owner: project.owner?.name ?? null,
        },
        generatedBy: ctx.user.name ?? "Usuário",
        generatedAt: new Date().toISOString(),
        budgetCents,
        spentCents: totals.totalCents,
        remainingCents:
          budgetCents === null ? null : budgetCents - totals.totalCents,
        expenseCount: totals.count,
        byCategory: totals.byCategory,
        byMonth: totals.byMonth,
        expenses: expenses.map(x => ({
          spentOn: x.spentOn,
          category: x.category,
          description: x.description,
          supplier: x.supplier,
          amountCents: x.amountCents,
          documentNumber: x.documentNumber,
          receiptUrl: x.receiptUrl,
          notes: x.notes,
        })),
        hours,
        truncated: expenses.length >= 5000,
      };
    }),

  create: protectedProcedure
    .input(z.object({ projectId: id, ...expenseFields }))
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await insertExpense({
        ...input,
        supplier: input.supplier || null,
        notes: input.notes || null,
        documentNumber: input.documentNumber || null,
        receiptUrl: input.receiptUrl ?? null,
        createdBy: ctx.user.id,
      });
      logger.info(
        { userId: ctx.user.id, projectId: input.projectId },
        "Gasto lançado"
      );
      await auditCtx(ctx, "finance.expense_created", {
        targetType: "expense",
        projectId: input.projectId,
        meta: { amountCents: input.amountCents },
      });
      return { success: true };
    }),

  update: protectedProcedure
    .input(z.object({ id, ...expenseFields }))
    .mutation(async ({ input, ctx }) => {
      const { id: expenseId, ...data } = input;
      const expense = await loadExpenseForManager(ctx.user, expenseId);
      await updateExpense(expenseId, {
        ...data,
        supplier: data.supplier || null,
        notes: data.notes || null,
        documentNumber: data.documentNumber || null,
        receiptUrl: data.receiptUrl ?? null,
      });
      logger.info(
        { userId: ctx.user.id, projectId: expense.projectId, expenseId },
        "Gasto alterado"
      );
      await auditCtx(ctx, "finance.expense_updated", {
        targetType: "expense",
        targetId: expenseId,
        projectId: expense.projectId,
        meta: { from: expense.amountCents, to: data.amountCents },
      });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const expense = await loadExpenseForManager(ctx.user, input.id);
      await deleteExpense(input.id);
      logger.info(
        {
          userId: ctx.user.id,
          projectId: expense.projectId,
          expenseId: input.id,
          amountCents: expense.amountCents,
        },
        "Gasto excluído"
      );
      await auditCtx(ctx, "finance.expense_deleted", {
        targetType: "expense",
        targetId: input.id,
        projectId: expense.projectId,
        meta: { amountCents: expense.amountCents },
      });
      return { success: true };
    }),

  /** `budgetCents: null` remove o orçamento previsto. */
  setBudget: protectedProcedure
    .input(
      z.object({
        projectId: id,
        budgetCents: z.number().int().min(0).max(MAX_CENTS).nullable(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await setBudgetCents(input.projectId, input.budgetCents, ctx.user.id);
      await auditCtx(ctx, "finance.budget_set", {
        targetType: "project",
        targetId: input.projectId,
        projectId: input.projectId,
        meta: { budgetCents: input.budgetCents },
      });
      return { success: true };
    }),
});
