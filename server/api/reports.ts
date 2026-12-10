import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  protectedProcedure,
  publicProcedure,
  rateLimit,
  router,
} from "../_core/trpc";
import { id, ymd } from "./_shared";
import { listReportsByUser, revokeReport } from "../db";
import {
  buildPayload,
  issueReport,
  verifyReport,
} from "../services/reportService";
import { auditCtx } from "../services/auditService";

const filters = z.object({
  projectId: id.optional(),
  from: ymd.optional(),
  to: ymd.optional(),
});

export const reportsRouter = router({
  /** Prévia (não grava nada): mostra o que o relatório conteria agora. */
  preview: protectedProcedure
    .input(filters)
    .query(({ input, ctx }) => buildPayload(ctx.user, input)),

  /** Emite o relatório: grava instantâneo + hash e devolve o código de verificação. */
  issue: protectedProcedure
    .use(rateLimit("report-issue", 20, 60 * 60_000))
    .input(filters)
    .mutation(async ({ input, ctx }) => {
      const result = await issueReport(ctx.user, input);
      // Só o prefixo: o código completo dá acesso ao conteúdo do comprovante.
      await auditCtx(ctx, "report.issued", {
        targetType: "report",
        meta: { codePrefix: result.code.slice(0, 4) },
      });
      return result;
    }),

  listMine: protectedProcedure.query(({ ctx }) =>
    listReportsByUser(ctx.user.id)
  ),

  /** O aluno pode invalidar um relatório emitido (a página pública passa a mostrar "revogado"). */
  revoke: protectedProcedure
    .input(z.object({ code: z.string().trim().max(32) }))
    .mutation(async ({ input, ctx }) => {
      const ok = await revokeReport(input.code.toUpperCase(), ctx.user.id);
      if (!ok)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Relatório não encontrado",
        });
      await auditCtx(ctx, "report.revoked", {
        targetType: "report",
        meta: { codePrefix: input.code.toUpperCase().slice(0, 4) },
      });
      return { success: true };
    }),

  /**
   * Verificação pública. O código tem ~59 bits (inviável de adivinhar) e a
   * resposta traz só o que consta no relatório (nome, projetos, horas): sem
   * e-mail. Comprovante revogado não mostra o conteúdo. Limitada por IP.
   */
  verify: publicProcedure
    .use(rateLimit("report-verify", 30, 60_000))
    .input(
      z.object({
        code: z.string().trim().min(8).max(32),
        hash: z
          .string()
          .regex(/^[0-9a-fA-F]{8,64}$/)
          .optional(),
      })
    )
    .query(async ({ input }) => {
      const result = await verifyReport(input.code, input.hash);
      if (!result)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Código não encontrado",
        });
      return result;
    }),
});
