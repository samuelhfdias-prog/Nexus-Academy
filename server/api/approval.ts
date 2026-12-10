import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { requireProject, requireProjectManager } from "../_core/authz";
import { id, trimmed } from "./_shared";
import { getPendingProjects, updateProject } from "../db";
import type { User } from "../../drizzle/schema";
import { auditCtx } from "../services/auditService";

// ─── Project Approval ──────────────────────────────────────────────────────────
/** Revisão de projetos: somente admin, e nunca do próprio projeto. */
async function requireReviewableProject(user: User, projectId: number) {
  const project = await requireProject(projectId);
  if (project.project.ownerId === user.id) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não pode revisar o próprio projeto.",
    });
  }
  if (project.project.approvalStatus !== "pendente_aprovacao") {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Projeto não está pendente. Estado: ${project.project.approvalStatus}`,
    });
  }
  return project;
}

export const projectApprovalRouter = router({
  submit: protectedProcedure
    .input(z.object({ projectId: id }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      if (project.project.approvalStatus !== "rascunho") {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Projeto já foi ${project.project.approvalStatus}`,
        });
      }
      await updateProject(input.projectId, {
        approvalStatus: "pendente_aprovacao",
        submittedAt: new Date().toISOString(),
      });
      return { success: true, message: "Projeto submetido para aprovação" };
    }),

  approve: adminProcedure
    .input(z.object({ projectId: id }))
    .mutation(async ({ input, ctx }) => {
      await requireReviewableProject(ctx.user, input.projectId);
      await updateProject(input.projectId, {
        approvalStatus: "aprovado",
        reviewedBy: ctx.user.id,
        reviewedAt: new Date().toISOString(),
        rejectionReason: null,
      });
      await auditCtx(ctx, "project.approved", {
        targetType: "project",
        targetId: input.projectId,
        projectId: input.projectId,
      });
      return { success: true, message: "Projeto aprovado com sucesso" };
    }),

  reject: adminProcedure
    .input(z.object({ projectId: id, reason: trimmed(5, 500) }))
    .mutation(async ({ input, ctx }) => {
      await requireReviewableProject(ctx.user, input.projectId);
      await updateProject(input.projectId, {
        approvalStatus: "rejeitado",
        reviewedBy: ctx.user.id,
        reviewedAt: new Date().toISOString(),
        rejectionReason: input.reason,
      });
      await auditCtx(ctx, "project.rejected", {
        targetType: "project",
        targetId: input.projectId,
        projectId: input.projectId,
      });
      return { success: true, message: "Projeto rejeitado" };
    }),

  resubmit: protectedProcedure
    .input(z.object({ projectId: id }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      if (project.project.approvalStatus !== "rejeitado") {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Apenas projetos rejeitados podem ser reenviados. Estado: ${project.project.approvalStatus}`,
        });
      }
      await updateProject(input.projectId, {
        approvalStatus: "rascunho",
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
      });
      return { success: true, message: "Projeto retornado para edição" };
    }),

  listPending: adminProcedure.query(() => getPendingProjects()),
});
