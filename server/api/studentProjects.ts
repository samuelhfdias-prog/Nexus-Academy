import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { professorProcedure, protectedProcedure, router } from "../_core/trpc";
import { reviewStudentProposal } from "../services/studentProjectService";
import { id, thematicArea, trimmed, insertedId } from "./_shared";
import {
  createStudentProject,
  deleteStudentProject,
  getPendingStudentProjects,
  getStudentProjectById,
  getStudentProjectsByStudent,
  updateStudentProject,
} from "../db";
import { auditCtx } from "../services/auditService";

// ─── Student Projects ─────────────────────────────────────────────────────────
export const studentProjectsRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        title: trimmed(3, 255),
        description: trimmed(10, 5000),
        thematicArea,
        tags: z.array(trimmed(1, 50)).max(8).optional(),
        suggestedMaxMembers: z.number().int().min(1).max(50).default(5),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "aluno") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Apenas alunos podem propor projetos",
        });
      }
      const result = await createStudentProject({
        title: input.title,
        description: input.description,
        thematicArea: input.thematicArea,
        studentId: ctx.user.id,
        tags: input.tags ? JSON.stringify(input.tags) : undefined,
        suggestedMaxMembers: input.suggestedMaxMembers,
        status: "rascunho",
      });
      return {
        success: true,
        message:
          "Proposta criada como rascunho. Submeta para revisão quando estiver pronto.",
        studentProjectId: insertedId(result),
      };
    }),

  submit: protectedProcedure
    .input(z.object({ studentProjectId: id }))
    .mutation(async ({ input, ctx }) => {
      const proposal = await getStudentProjectById(input.studentProjectId);
      if (!proposal)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Proposta não encontrada",
        });
      if (proposal.project.studentId !== ctx.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Você não pode submeter esta proposta",
        });
      }
      if (proposal.project.status !== "rascunho") {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Proposta já está em estado: ${proposal.project.status}`,
        });
      }
      await updateStudentProject(input.studentProjectId, {
        status: "pendente_aprovacao",
        submittedAt: new Date().toISOString(),
      });
      return {
        success: true,
        message:
          "Proposta enviada para revisão. Aguarde aprovação de um professor.",
      };
    }),

  listMine: protectedProcedure.query(({ ctx }) =>
    getStudentProjectsByStudent(ctx.user.id)
  ),

  listPending: professorProcedure.query(() => getPendingStudentProjects()),

  /** Professor aprova ou rejeita uma proposta (transação em services/studentProjectService). */
  review: professorProcedure
    .input(
      z.object({
        studentProjectId: id,
        approved: z.boolean(),
        rejectionReason: trimmed(5, 500).optional(),
        becomeAdvisor: z.boolean().default(false),
        maxMembers: z.number().int().min(1).max(100).default(10),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (!input.approved && !input.rejectionReason) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Motivo de rejeição é obrigatório ao rejeitar uma proposta",
        });
      }
      const { linkedProjectId } = await reviewStudentProposal(
        input.studentProjectId,
        ctx.user,
        input.approved
          ? {
              approved: true,
              becomeAdvisor: input.becomeAdvisor,
              maxMembers: input.maxMembers,
            }
          : { approved: false, rejectionReason: input.rejectionReason! }
      );
      await auditCtx(ctx, "student_project.reviewed", {
        targetType: "student_project",
        targetId: input.studentProjectId,
        projectId: linkedProjectId ?? undefined,
        meta: { approved: input.approved },
      });
      if (!input.approved)
        return {
          success: true,
          message: "Proposta rejeitada",
          linkedProjectId,
        };
      return {
        success: true,
        message: input.becomeAdvisor
          ? "Proposta aprovada e projeto oficial criado. Você é o orientador!"
          : "Proposta aprovada e projeto criado para o aluno.",
        linkedProjectId,
      };
    }),

  deleteDraft: protectedProcedure
    .input(z.object({ studentProjectId: id }))
    .mutation(async ({ input, ctx }) => {
      const proposal = await getStudentProjectById(input.studentProjectId);
      if (!proposal) throw new TRPCError({ code: "NOT_FOUND" });
      if (proposal.project.studentId !== ctx.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Você não pode excluir esta proposta",
        });
      }
      if (proposal.project.status !== "rascunho") {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Apenas rascunhos podem ser excluídos",
        });
      }
      await deleteStudentProject(input.studentProjectId);
      return { success: true };
    }),
});
