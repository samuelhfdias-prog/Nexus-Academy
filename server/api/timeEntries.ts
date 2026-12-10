import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { MAX_MINUTES_PER_DAY, TIME_ENTRY_STATUS } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { requireProjectManager } from "../_core/authz";
import { evidenceUrl, hhmm, id, pagination, trimmed, ymd } from "./_shared";
import {
  countPendingTimeEntries,
  deleteTimeEntry,
  getTimeEntryById,
  listMyTimeEntries,
  listProjectTimeEntries,
  myTimeTotals,
  pendingHoursByManager,
} from "../db";
import { editTime, logTime, reviewTime } from "../services/timeEntryService";
import { auditCtx } from "../services/auditService";

const status = z.enum(TIME_ENTRY_STATUS);
const entryFields = {
  taskId: id.nullish(),
  workDate: ymd,
  minutes: z.number().int().min(1).max(MAX_MINUTES_PER_DAY),
  description: trimmed(5, 500),
  /** Horário de início (opcional): entra no relatório como "14:00–15:30". */
  startTime: hhmm.nullish(),
  /** Link que comprova a atividade (commit, documento, foto, vídeo). */
  evidenceUrl,
};

async function requireEntry(entryId: number) {
  const entry = await getTimeEntryById(entryId);
  if (!entry)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Registro não encontrado",
    });
  return entry;
}

export const timeEntriesRouter = router({
  /** Registra horas próprias (ficam "pendentes" até o responsável aprovar). */
  log: protectedProcedure
    .input(z.object({ projectId: id, ...entryFields }))
    .mutation(async ({ input, ctx }) => {
      await logTime(ctx.user, input);
      return { success: true };
    }),

  update: protectedProcedure
    .input(z.object({ id, ...entryFields }))
    .mutation(async ({ input, ctx }) => {
      const { id: entryId, ...data } = input;
      await editTime(ctx.user, entryId, data);
      return { success: true };
    }),

  /** Exclui horas próprias; as já aprovadas ficam (são parte do comprovante). */
  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const entry = await requireEntry(input.id);
      if (entry.userId !== ctx.user.id)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Registro não encontrado",
        });
      if (entry.status === "aprovado")
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Horas aprovadas não podem ser excluídas.",
        });
      await deleteTimeEntry(input.id);
      return { success: true };
    }),

  listMine: protectedProcedure
    .input(
      pagination.extend({ projectId: id.optional(), status: status.optional() })
    )
    .query(({ input, ctx }) => listMyTimeEntries(ctx.user.id, input)),

  mySummary: protectedProcedure.query(({ ctx }) => myTimeTotals(ctx.user.id)),

  /** Horas de todos os participantes — somente responsável/admin. */
  listForProject: protectedProcedure
    .input(pagination.extend({ projectId: id, status: status.optional() }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return listProjectTimeEntries(input.projectId, input);
    }),

  /** Painel do responsável: onde há horas esperando aprovação (admin vê todos os projetos). */
  pendingSummary: protectedProcedure.query(({ ctx }) =>
    pendingHoursByManager(ctx.user.id, ctx.user.role === "admin")
  ),

  pendingCount: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return { count: await countPendingTimeEntries(input.projectId) };
    }),

  review: protectedProcedure
    .input(
      z.object({
        id,
        status: z.enum(["aprovado", "rejeitado"]),
        note: z.string().trim().max(300).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const entry = await requireEntry(input.id);
      await requireProjectManager(ctx.user, entry.projectId);
      await reviewTime(ctx.user, entry, input.status, input.note);
      await auditCtx(ctx, "time_entry.reviewed", {
        targetType: "time_entry",
        targetId: entry.id,
        projectId: entry.projectId,
        meta: {
          status: input.status,
          minutes: entry.minutes,
          userId: entry.userId,
        },
      });
      return { success: true };
    }),
});
