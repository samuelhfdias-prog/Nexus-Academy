import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  isProjectOwnerOrAdmin,
  isPubliclyVisible,
  requireProject,
  requireProjectManager,
} from "../_core/authz";
import { id } from "./_shared";
import {
  CapacityError,
  StateConflictError,
  approveParticipationRequest,
  countProjectMembers,
  createNotification,
  createParticipationRequest,
  deleteParticipationRequest,
  getAllPendingRequests,
  getParticipationRequestById,
  getParticipationRequests,
  getUserParticipationRequests,
  hasExistingRequest,
  isProjectMember,
  updateParticipationRequest,
} from "../db";
import { auditCtx } from "../services/auditService";

// ─── Participation Requests ───────────────────────────────────────────────────
export const requestsRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        projectId: id,
        message: z.string().trim().max(1000).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProject(input.projectId);
      if (!isPubliclyVisible(project)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Este projeto não aceita novas solicitações no momento.",
        });
      }
      if (
        project.project.ownerId === ctx.user.id ||
        (await isProjectMember(input.projectId, ctx.user.id))
      ) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Você já é membro deste projeto",
        });
      }
      if (await hasExistingRequest(input.projectId, ctx.user.id)) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Você já tem uma solicitação pendente",
        });
      }
      const max = project.project.maxMembers;
      if (max != null && (await countProjectMembers(input.projectId)) >= max) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Este projeto já está com a equipe completa.",
        });
      }
      await createParticipationRequest({
        projectId: input.projectId,
        userId: ctx.user.id,
        message: input.message,
      });
      return { success: true };
    }),

  listByProject: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return getParticipationRequests(input.projectId);
    }),

  myRequests: protectedProcedure.query(({ ctx }) =>
    getUserParticipationRequests(ctx.user.id)
  ),

  allPending: adminProcedure.query(() => getAllPendingRequests()),

  review: protectedProcedure
    .input(
      z.object({
        id,
        status: z.enum(["aprovado", "rejeitado"]),
        projectId: id,
        reason: z.string().trim().max(500).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      const req = await getParticipationRequestById(input.id);
      if (!req)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Solicitação não encontrada",
        });
      // Impede revisar solicitações de OUTRO projeto passando um projectId que você gerencia.
      if (req.projectId !== input.projectId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solicitação não pertence a este projeto.",
        });
      }
      if (req.status !== "pendente") {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Esta solicitação já foi revisada.",
        });
      }

      if (input.status === "aprovado") {
        try {
          await approveParticipationRequest(
            req.id,
            ctx.user.id,
            project.project.maxMembers ?? null
          );
        } catch (e) {
          if (e instanceof CapacityError || e instanceof StateConflictError) {
            throw new TRPCError({ code: "CONFLICT", message: e.message });
          }
          throw e;
        }
        await createNotification({
          userId: req.userId,
          title: "Solicitação Aprovada",
          message: `Sua solicitação para participar do projeto "${project.project.title}" foi aprovada!`,
          link: `/projetos/${project.project.id}`,
        });
      } else {
        await updateParticipationRequest(req.id, "rejeitado", ctx.user.id);
        await createNotification({
          userId: req.userId,
          title: "Solicitação Rejeitada",
          message:
            `Sua solicitação para participar do projeto "${project.project.title}" foi rejeitada.` +
            (input.reason ? ` Motivo: ${input.reason}` : ""),
          link: `/projetos/${project.project.id}`,
        });
      }
      await auditCtx(ctx, "request.reviewed", {
        targetType: "participation_request",
        targetId: req.id,
        projectId: input.projectId,
        meta: { status: input.status, userId: req.userId },
      });
      return { success: true };
    }),

  /** O autor cancela a própria solicitação pendente; o responsável/admin pode excluir qualquer uma do projeto. */
  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const req = await getParticipationRequestById(input.id);
      if (!req)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Solicitação não encontrada",
        });

      const isAuthorCancelling =
        req.userId === ctx.user.id && req.status === "pendente";
      if (!isAuthorCancelling) {
        const project = await requireProject(req.projectId);
        if (!isProjectOwnerOrAdmin(ctx.user, project)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Você não pode excluir esta solicitação.",
          });
        }
      }
      await deleteParticipationRequest(input.id);
      return { success: true };
    }),
});
