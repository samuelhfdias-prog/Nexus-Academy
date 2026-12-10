import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import {
  isProjectOwnerOrAdmin,
  isPubliclyVisible,
  requireProject,
  requireProjectManager,
} from "../_core/authz";
import { assignAdvisor } from "../services/projectService";
import {
  id,
  thematicArea,
  trimmed,
  dateStr,
  tagsJson,
  toIso,
  insertedId,
} from "./_shared";
import {
  addProjectMember,
  addProjectSkill,
  addTimelineEvent,
  countProjectMembers,
  createNotification,
  createProject,
  deleteProject,
  getProjectMembers,
  getProjectSkills,
  getProjectTimeline,
  getProjects,
  getUserById,
  getUserProjects,
  isProjectMember,
  removeProjectMember,
  removeProjectSkill,
  updateProject,
} from "../db";
import { auditCtx } from "../services/auditService";

// ─── Projects ─────────────────────────────────────────────────────────────────
const projectInput = {
  title: trimmed(3, 255),
  description: trimmed(10, 10_000),
  thematicArea,
  status: z.enum(["ativo", "concluido", "em_pausa"]),
  maxMembers: z.number().int().min(1).max(100),
  isPublic: z.boolean(),
  tags: tagsJson,
};

export const projectsRouter = router({
  list: publicProcedure
    .input(
      z
        .object({
          status: z.string().max(30).optional(),
          thematicArea: z.string().max(100).optional(),
          search: z.string().trim().max(100).optional(),
          page: z.number().int().min(1).max(10_000).default(1),
          limit: z.number().int().min(1).max(50).default(12),
        })
        .optional()
    )
    .query(({ input }) => getProjects({ ...input, includePrivate: false })),

  byId: publicProcedure
    .input(z.object({ id }))
    .query(async ({ input, ctx }) => {
      const project = await requireProject(input.id);
      const members = await getProjectMembers(input.id);

      const user = ctx.user;
      const canSee =
        isPubliclyVisible(project) ||
        (user &&
          (isProjectOwnerOrAdmin(user, project) ||
            members.some(m => m.user.id === user.id)));
      if (!canSee) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "Este projeto é privado, está em pausa ou aguarda aprovação.",
        });
      }

      const [skills, timeline] = await Promise.all([
        getProjectSkills(input.id),
        getProjectTimeline(input.id),
      ]);
      return { ...project, members, skills, timeline };
    }),

  create: professorProcedure
    .input(
      z
        .object({
          ...projectInput,
          status: projectInput.status.default("ativo"),
          maxMembers: projectInput.maxMembers.default(10),
          isPublic: projectInput.isPublic.default(true),
          tags: tagsJson.optional(),
          startDate: dateStr,
          endDate: dateStr.optional(),
        })
        .refine(
          v => !v.endDate || Date.parse(v.endDate) >= Date.parse(v.startDate),
          {
            message: "A data de término não pode ser anterior à de início.",
            path: ["endDate"],
          }
        )
    )
    .mutation(async ({ input, ctx }) => {
      const result = await createProject({
        title: input.title,
        description: input.description,
        thematicArea: input.thematicArea,
        // DECISÃO (docs/decisions.md): projetos de professores continuam nascendo aprovados.
        approvalStatus: "aprovado",
        status: input.status,
        ownerId: ctx.user.id,
        startDate: toIso(input.startDate),
        endDate: input.endDate ? toIso(input.endDate) : undefined,
        maxMembers: input.maxMembers,
        isPublic: input.isPublic,
        tags: input.tags,
      });
      return { success: true, projectId: insertedId(result) };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id,
        title: projectInput.title.optional(),
        description: projectInput.description.optional(),
        thematicArea: thematicArea.optional(),
        status: projectInput.status.optional(),
        endDate: dateStr.optional(),
        maxMembers: projectInput.maxMembers.optional(),
        isPublic: z.boolean().optional(),
        tags: tagsJson.optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { id: projectId, ...data } = input;
      const project = await requireProjectManager(ctx.user, projectId);
      if (
        data.endDate &&
        Date.parse(data.endDate) < Date.parse(project.project.startDate)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A data de término não pode ser anterior à de início.",
        });
      }
      if (
        data.maxMembers !== undefined &&
        data.maxMembers < (await countProjectMembers(projectId))
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "O limite não pode ser menor que o número atual de membros.",
        });
      }
      await updateProject(projectId, {
        ...data,
        endDate: data.endDate ? toIso(data.endDate) : undefined,
      });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.id);
      await deleteProject(input.id);
      await auditCtx(ctx, "project.deleted", {
        targetType: "project",
        targetId: input.id,
        projectId: input.id,
        meta: { title: project.project.title },
      });
      return { success: true };
    }),

  myProjects: protectedProcedure.query(({ ctx }) =>
    getUserProjects(ctx.user.id)
  ),

  addMember: protectedProcedure
    .input(
      z.object({
        projectId: id,
        userId: id,
        memberRole: trimmed(1, 50).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      const target = await getUserById(input.userId);
      if (!target)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado",
        });
      if (
        target.id === project.project.ownerId ||
        (await isProjectMember(input.projectId, input.userId))
      ) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Este usuário já faz parte do projeto.",
        });
      }
      const max = project.project.maxMembers;
      if (max != null && (await countProjectMembers(input.projectId)) >= max) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "O projeto já atingiu o número máximo de membros.",
        });
      }
      await addProjectMember({
        projectId: input.projectId,
        userId: input.userId,
        memberRole: input.memberRole,
      });
      await auditCtx(ctx, "project.member_added", {
        targetType: "user",
        targetId: input.userId,
        projectId: input.projectId,
      });
      return { success: true };
    }),

  removeMember: protectedProcedure
    .input(
      z.object({
        projectId: id,
        userId: id,
        reason: trimmed(5, 500).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      await removeProjectMember(input.projectId, input.userId);
      await auditCtx(ctx, "project.member_removed", {
        targetType: "user",
        targetId: input.userId,
        projectId: input.projectId,
      });
      await createNotification({
        userId: input.userId,
        title: "Removido do Projeto",
        message:
          `Você foi removido do projeto "${project.project.title}".` +
          (input.reason ? ` Motivo: ${input.reason}` : ""),
        link: "/projetos",
      });
      return { success: true };
    }),

  addSkill: protectedProcedure
    .input(
      z.object({
        projectId: id,
        skillId: id,
        required: z.boolean().default(true),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await addProjectSkill({
        projectId: input.projectId,
        skillId: input.skillId,
        required: input.required,
      });
      return { success: true };
    }),

  removeSkill: protectedProcedure
    .input(z.object({ projectId: id, skillId: id }))
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await removeProjectSkill(input.projectId, input.skillId);
      return { success: true };
    }),

  addTimelineEvent: protectedProcedure
    .input(
      z.object({
        projectId: id,
        title: trimmed(1, 255),
        description: z.string().trim().max(2000).optional(),
        eventDate: dateStr,
        eventType: z
          .enum(["marco", "entrega", "reuniao", "publicacao", "outro"])
          .default("outro"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await addTimelineEvent({
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        eventDate: toIso(input.eventDate),
        eventType: input.eventType,
        createdBy: ctx.user.id,
      });
      return { success: true };
    }),

  /**
   * Professor assume a orientação de um projeto cujo responsável é ALUNO.
   * Antes, qualquer professor podia tomar o projeto de outro professor.
   */
  becomeAdvisor: professorProcedure
    .input(z.object({ projectId: id }))
    .mutation(async ({ input, ctx }) => {
      await assignAdvisor(input.projectId, ctx.user);
      return { success: true };
    }),
});
