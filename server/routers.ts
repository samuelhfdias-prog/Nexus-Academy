import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, THEMATIC_AREAS, SKILL_CATEGORIES } from "@shared/const";
import { getSessionCookieOptions, SESSION_TTL_MS } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  adminProcedure,
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  rateLimit,
  router,
} from "./_core/trpc";
import {
  isAdmin,
  isProjectOwnerOrAdmin,
  isPubliclyVisible,
  requireProject,
  requireProjectManager,
  requireProjectParticipant,
} from "./_core/authz";
import { toAdminUser, toPublicUser, toSelfUser } from "./_core/userDto";
import { loginUser, registerUser, validatePasswordStrength } from "./auth-local";
import { sdk } from "./_core/sdk";
import type { TrpcContext } from "./_core/context";
import type { User } from "../drizzle/schema";
import {
  CapacityError,
  StateConflictError,
  addProjectMember,
  addProjectSkill,
  addTimelineEvent,
  addUserSkill,
  approveParticipationRequest,
  bumpSessionVersion,
  countAdmins,
  countProjectMembers,
  createNotification,
  createParticipationRequest,
  createProject,
  createProjectTask,
  createSkill,
  createStudentProject,
  deleteParticipationRequest,
  deleteProject,
  deleteProjectTask,
  deleteSkill,
  deleteStudentProject,
  getAllPendingRequests,
  getAllSkills,
  getAllUsers,
  getDashboardStats,
  getParticipationRequestById,
  getParticipationRequests,
  getPendingProjects,
  getPendingStudentProjects,
  getProjectMembers,
  getProjectSkills,
  getProjectTasks,
  getProjectTimeline,
  getProjects,
  getStudentProjectById,
  getStudentProjectsByStudent,
  getTaskById,
  getUserById,
  getUserNotifications,
  getUserParticipationRequests,
  getUserProjects,
  getUserSkills,
  hasExistingRequest,
  isProjectMember,
  markNotificationsRead,
  removeProjectMember,
  removeProjectSkill,
  removeUserSkill,
  updateParticipationRequest,
  updateProject,
  updateProjectTask,
  updateStudentProject,
  updateUser,
  updateUserRole,
} from "./db";

// ─── Esquemas de validação reutilizáveis ──────────────────────────────────────

const id = z.number().int().positive();
const thematicArea = z.enum(THEMATIC_AREAS as unknown as [string, ...string[]]);
const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Data no formato AAAA-MM-DD (opcionalmente com horário ISO). */
const dateStr = z
  .string()
  .max(40)
  .refine((v) => /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(v) && !Number.isNaN(Date.parse(v)), {
    message: "Data inválida. Use o formato AAAA-MM-DD.",
  });

/** Tags enviadas como JSON de array de strings (formato usado pelo front). */
const tagsJson = z
  .string()
  .max(1000)
  .refine(
    (v) => {
      try {
        const arr = JSON.parse(v);
        return Array.isArray(arr) && arr.length <= 8 && arr.every((t) => typeof t === "string" && t.length <= 50);
      } catch {
        return false;
      }
    },
    { message: "Tags inválidas (máximo 8, até 50 caracteres cada)." }
  );

const toIso = (d: string) => new Date(d).toISOString();
const insertedId = (r: unknown) => {
  const raw = (r as { lastInsertRowid?: bigint | number } | null)?.lastInsertRowid;
  return raw == null ? null : Number(raw);
};

function setSessionCookie(ctx: TrpcContext, token: string) {
  ctx.res.cookie(COOKIE_NAME, token, { ...getSessionCookieOptions(ctx.req), maxAge: SESSION_TTL_MS });
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
const authRouter = router({
  /** Dados do usuário logado — nunca a linha crua (sem hash nem contadores). */
  me: publicProcedure.query(({ ctx }) => (ctx.user ? toSelfUser(ctx.user) : null)),

  /** Encerra a sessão e revoga TODOS os tokens emitidos para o usuário. */
  logout: publicProcedure.mutation(async ({ ctx }) => {
    if (ctx.user) await bumpSessionVersion(ctx.user.id);
    ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
    return { success: true } as const;
  }),

  login: publicProcedure
    .use(rateLimit("login", 10, 60_000))
    .input(
      z.object({
        email: z.string().trim().email("Email inválido").max(320),
        password: z.string().min(1, "Senha obrigatória").max(128),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const result = await loginUser(input.email, input.password);
      if (!result.success || !result.user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: result.error ?? "Credenciais inválidas." });
      }
      setSessionCookie(ctx, await sdk.createSessionToken(result.user));
      return { success: true as const, user: toSelfUser(result.user) };
    }),

  /** Cadastro público: sempre cria "aluno". Papéis maiores só via admin. */
  register: publicProcedure
    .use(rateLimit("register", 5, 10 * 60_000))
    .input(
      z.object({
        email: z.string().trim().email("Email inválido").max(320),
        password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres").max(128),
        name: trimmed(2, 255),
        birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato inválido. Use AAAA-MM-DD").optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const result = await registerUser(input.email, input.password, input.name, input.birthDate);
      if (!result.success || !result.user) {
        throw new TRPCError({ code: "BAD_REQUEST", message: result.error ?? "Não foi possível criar a conta." });
      }
      setSessionCookie(ctx, await sdk.createSessionToken(result.user));
      return { success: true as const, user: toSelfUser(result.user) };
    }),

  checkPasswordStrength: publicProcedure
    .use(rateLimit("pwcheck", 120, 60_000))
    .input(z.object({ password: z.string().max(128) }))
    .mutation(({ input }) => validatePasswordStrength(input.password)),
});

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

const projectsRouter = router({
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

  byId: publicProcedure.input(z.object({ id })).query(async ({ input, ctx }) => {
    const project = await requireProject(input.id);
    const members = await getProjectMembers(input.id);

    const user = ctx.user;
    const canSee =
      isPubliclyVisible(project) ||
      (user && (isProjectOwnerOrAdmin(user, project) || members.some((m) => m.user.id === user.id)));
    if (!canSee) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Este projeto é privado, está em pausa ou aguarda aprovação." });
    }

    const [skills, timeline] = await Promise.all([getProjectSkills(input.id), getProjectTimeline(input.id)]);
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
        .refine((v) => !v.endDate || Date.parse(v.endDate) >= Date.parse(v.startDate), {
          message: "A data de término não pode ser anterior à de início.",
          path: ["endDate"],
        })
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
      if (data.endDate && Date.parse(data.endDate) < Date.parse(project.project.startDate)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A data de término não pode ser anterior à de início." });
      }
      if (data.maxMembers !== undefined && data.maxMembers < (await countProjectMembers(projectId))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "O limite não pode ser menor que o número atual de membros." });
      }
      await updateProject(projectId, { ...data, endDate: data.endDate ? toIso(data.endDate) : undefined });
      return { success: true };
    }),

  delete: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    await requireProjectManager(ctx.user, input.id);
    await deleteProject(input.id);
    return { success: true };
  }),

  myProjects: protectedProcedure.query(({ ctx }) => getUserProjects(ctx.user.id)),

  addMember: protectedProcedure
    .input(z.object({ projectId: id, userId: id, memberRole: trimmed(1, 50).optional() }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      const target = await getUserById(input.userId);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
      if (target.id === project.project.ownerId || (await isProjectMember(input.projectId, input.userId))) {
        throw new TRPCError({ code: "CONFLICT", message: "Este usuário já faz parte do projeto." });
      }
      const max = project.project.maxMembers;
      if (max != null && (await countProjectMembers(input.projectId)) >= max) {
        throw new TRPCError({ code: "CONFLICT", message: "O projeto já atingiu o número máximo de membros." });
      }
      await addProjectMember({ projectId: input.projectId, userId: input.userId, memberRole: input.memberRole });
      return { success: true };
    }),

  removeMember: protectedProcedure
    .input(z.object({ projectId: id, userId: id, reason: trimmed(5, 500).optional() }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      await removeProjectMember(input.projectId, input.userId);
      await createNotification({
        userId: input.userId,
        title: "Removido do Projeto",
        message:
          `Você foi removido do projeto "${project.project.title}".` + (input.reason ? ` Motivo: ${input.reason}` : ""),
      });
      return { success: true };
    }),

  addSkill: protectedProcedure
    .input(z.object({ projectId: id, skillId: id, required: z.boolean().default(true) }))
    .mutation(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      await addProjectSkill({ projectId: input.projectId, skillId: input.skillId, required: input.required });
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
        eventType: z.enum(["marco", "entrega", "reuniao", "publicacao", "outro"]).default("outro"),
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
  becomeAdvisor: professorProcedure.input(z.object({ projectId: id })).mutation(async ({ input, ctx }) => {
    const project = await requireProject(input.projectId);
    const previousOwnerId = project.project.ownerId;
    if (previousOwnerId === ctx.user.id) return { success: true };

    if (project.owner?.role !== "aluno") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Só é possível assumir a orientação de projetos cujo responsável é um aluno.",
      });
    }

    if (!(await isProjectMember(input.projectId, previousOwnerId))) {
      await addProjectMember({ projectId: input.projectId, userId: previousOwnerId, memberRole: "proponente" });
    }
    await updateProject(input.projectId, { ownerId: ctx.user.id });
    await createNotification({
      userId: previousOwnerId,
      title: "Novo orientador",
      message: `${ctx.user.name ?? "Um professor"} assumiu a orientação do projeto "${project.project.title}". Você continua como proponente.`,
    });
    return { success: true };
  }),
});

// ─── Project Approval ──────────────────────────────────────────────────────────
/** Revisão de projetos: somente admin, e nunca do próprio projeto. */
async function requireReviewableProject(user: User, projectId: number) {
  const project = await requireProject(projectId);
  if (project.project.ownerId === user.id) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode revisar o próprio projeto." });
  }
  if (project.project.approvalStatus !== "pendente_aprovacao") {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Projeto não está pendente. Estado: ${project.project.approvalStatus}`,
    });
  }
  return project;
}

const projectApprovalRouter = router({
  submit: protectedProcedure.input(z.object({ projectId: id })).mutation(async ({ input, ctx }) => {
    const project = await requireProjectManager(ctx.user, input.projectId);
    if (project.project.approvalStatus !== "rascunho") {
      throw new TRPCError({ code: "CONFLICT", message: `Projeto já foi ${project.project.approvalStatus}` });
    }
    await updateProject(input.projectId, {
      approvalStatus: "pendente_aprovacao",
      submittedAt: new Date().toISOString(),
    });
    return { success: true, message: "Projeto submetido para aprovação" };
  }),

  approve: adminProcedure.input(z.object({ projectId: id })).mutation(async ({ input, ctx }) => {
    await requireReviewableProject(ctx.user, input.projectId);
    await updateProject(input.projectId, {
      approvalStatus: "aprovado",
      reviewedBy: ctx.user.id,
      reviewedAt: new Date().toISOString(),
      rejectionReason: null,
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
      return { success: true, message: "Projeto rejeitado" };
    }),

  resubmit: protectedProcedure.input(z.object({ projectId: id })).mutation(async ({ input, ctx }) => {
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

// ─── Participation Requests ───────────────────────────────────────────────────
const requestsRouter = router({
  create: protectedProcedure
    .input(z.object({ projectId: id, message: z.string().trim().max(1000).optional() }))
    .mutation(async ({ input, ctx }) => {
      const project = await requireProject(input.projectId);
      if (!isPubliclyVisible(project)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este projeto não aceita novas solicitações no momento." });
      }
      if (project.project.ownerId === ctx.user.id || (await isProjectMember(input.projectId, ctx.user.id))) {
        throw new TRPCError({ code: "CONFLICT", message: "Você já é membro deste projeto" });
      }
      if (await hasExistingRequest(input.projectId, ctx.user.id)) {
        throw new TRPCError({ code: "CONFLICT", message: "Você já tem uma solicitação pendente" });
      }
      const max = project.project.maxMembers;
      if (max != null && (await countProjectMembers(input.projectId)) >= max) {
        throw new TRPCError({ code: "CONFLICT", message: "Este projeto já está com a equipe completa." });
      }
      await createParticipationRequest({ projectId: input.projectId, userId: ctx.user.id, message: input.message });
      return { success: true };
    }),

  listByProject: protectedProcedure.input(z.object({ projectId: id })).query(async ({ input, ctx }) => {
    await requireProjectManager(ctx.user, input.projectId);
    return getParticipationRequests(input.projectId);
  }),

  myRequests: protectedProcedure.query(({ ctx }) => getUserParticipationRequests(ctx.user.id)),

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
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Solicitação não encontrada" });
      // Impede revisar solicitações de OUTRO projeto passando um projectId que você gerencia.
      if (req.projectId !== input.projectId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Solicitação não pertence a este projeto." });
      }
      if (req.status !== "pendente") {
        throw new TRPCError({ code: "CONFLICT", message: "Esta solicitação já foi revisada." });
      }

      if (input.status === "aprovado") {
        try {
          await approveParticipationRequest(req.id, ctx.user.id, project.project.maxMembers ?? null);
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
        });
      } else {
        await updateParticipationRequest(req.id, "rejeitado", ctx.user.id);
        await createNotification({
          userId: req.userId,
          title: "Solicitação Rejeitada",
          message:
            `Sua solicitação para participar do projeto "${project.project.title}" foi rejeitada.` +
            (input.reason ? ` Motivo: ${input.reason}` : ""),
        });
      }
      return { success: true };
    }),

  /** O autor cancela a própria solicitação pendente; o responsável/admin pode excluir qualquer uma do projeto. */
  delete: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    const req = await getParticipationRequestById(input.id);
    if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Solicitação não encontrada" });

    const isAuthorCancelling = req.userId === ctx.user.id && req.status === "pendente";
    if (!isAuthorCancelling) {
      const project = await requireProject(req.projectId);
      if (!isProjectOwnerOrAdmin(ctx.user, project)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode excluir esta solicitação." });
      }
    }
    await deleteParticipationRequest(input.id);
    return { success: true };
  }),
});

// ─── Skills ───────────────────────────────────────────────────────────────────
const skillsRouter = router({
  list: publicProcedure.query(() => getAllSkills()),

  create: professorProcedure
    .input(
      z.object({
        name: trimmed(1, 100),
        category: z.enum(SKILL_CATEGORIES as unknown as [string, ...string[]]).optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        await createSkill(input);
      } catch {
        throw new TRPCError({ code: "CONFLICT", message: "Já existe uma competência com este nome." });
      }
      return { success: true };
    }),

  /** Competências são globais: só admin remove (afeta perfis e projetos de todos). */
  delete: adminProcedure.input(z.object({ skillId: id })).mutation(async ({ input }) => {
    await deleteSkill(input.skillId);
    return { success: true };
  }),

  mySkills: protectedProcedure.query(({ ctx }) => getUserSkills(ctx.user.id)),

  addToProfile: protectedProcedure
    .input(z.object({ skillId: id, level: z.enum(["basico", "intermediario", "avancado"]).default("basico") }))
    .mutation(async ({ input, ctx }) => {
      await addUserSkill({ userId: ctx.user.id, skillId: input.skillId, level: input.level });
      return { success: true };
    }),

  removeFromProfile: protectedProcedure.input(z.object({ skillId: id })).mutation(async ({ input, ctx }) => {
    await removeUserSkill(ctx.user.id, input.skillId);
    return { success: true };
  }),
});

// ─── Dashboard ────────────────────────────────────────────────────────────────
const dashboardRouter = router({
  /** Admin vê tudo; demais usuários, apenas projetos públicos e aprovados. */
  stats: protectedProcedure.query(({ ctx }) => getDashboardStats(isAdmin(ctx.user))),
});

// ─── Profile ──────────────────────────────────────────────────────────────────
const profileRouter = router({
  get: protectedProcedure.input(z.object({ userId: id.optional() })).query(async ({ input, ctx }) => {
    const userId = input.userId ?? ctx.user.id;
    const isSelf = userId === ctx.user.id;
    const user = isSelf ? ctx.user : await getUserById(userId);
    if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });

    const [skills, projects] = await Promise.all([getUserSkills(userId), getUserProjects(userId, !isSelf)]);
    // União discriminada: e-mail e nascimento só existem quando isSelf === true.
    return isSelf
      ? { isSelf: true as const, user: toSelfUser(user), skills, projects }
      : { isSelf: false as const, user: toPublicUser(user), skills, projects };
  }),

  update: protectedProcedure
    .input(
      z.object({
        name: trimmed(1, 255).optional(),
        bio: z.string().trim().max(500).optional(),
        institution: z.string().trim().max(255).optional(),
        course: z.string().trim().max(255).optional(),
        semester: z.number().int().min(1).max(12).optional(),
        birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato inválido. Use AAAA-MM-DD").optional().nullable(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await updateUser(ctx.user.id, input);
      return { success: true };
    }),
});

// ─── Student Projects ─────────────────────────────────────────────────────────
const studentProjectsRouter = router({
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
        throw new TRPCError({ code: "FORBIDDEN", message: "Apenas alunos podem propor projetos" });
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
        message: "Proposta criada como rascunho. Submeta para revisão quando estiver pronto.",
        studentProjectId: insertedId(result),
      };
    }),

  submit: protectedProcedure.input(z.object({ studentProjectId: id })).mutation(async ({ input, ctx }) => {
    const proposal = await getStudentProjectById(input.studentProjectId);
    if (!proposal) throw new TRPCError({ code: "NOT_FOUND", message: "Proposta não encontrada" });
    if (proposal.project.studentId !== ctx.user.id) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode submeter esta proposta" });
    }
    if (proposal.project.status !== "rascunho") {
      throw new TRPCError({ code: "CONFLICT", message: `Proposta já está em estado: ${proposal.project.status}` });
    }
    await updateStudentProject(input.studentProjectId, {
      status: "pendente_aprovacao",
      submittedAt: new Date().toISOString(),
    });
    return { success: true, message: "Proposta enviada para revisão. Aguarde aprovação de um professor." };
  }),

  listMine: protectedProcedure.query(({ ctx }) => getStudentProjectsByStudent(ctx.user.id)),

  listPending: professorProcedure.query(() => getPendingStudentProjects()),

  /**
   * Professor aprova ou rejeita uma proposta. Ao aprovar, cria o projeto oficial.
   * (A atomicidade dessas etapas é tratada na Fase 2.)
   */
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
        throw new TRPCError({ code: "BAD_REQUEST", message: "Motivo de rejeição é obrigatório ao rejeitar uma proposta" });
      }
      const proposal = await getStudentProjectById(input.studentProjectId);
      if (!proposal) throw new TRPCError({ code: "NOT_FOUND", message: "Proposta não encontrada" });
      if (proposal.project.status !== "pendente_aprovacao") {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Proposta não está pendente. Estado atual: ${proposal.project.status}`,
        });
      }

      if (!input.approved) {
        await updateStudentProject(input.studentProjectId, {
          status: "rejeitado",
          reviewedBy: ctx.user.id,
          reviewedAt: new Date().toISOString(),
          rejectionReason: input.rejectionReason,
        });
        return { success: true, message: "Proposta rejeitada" };
      }

      const newProject = await createProject({
        title: proposal.project.title,
        description: proposal.project.description,
        thematicArea: proposal.project.thematicArea,
        approvalStatus: "aprovado",
        status: "ativo",
        ownerId: input.becomeAdvisor ? ctx.user.id : proposal.project.studentId,
        startDate: new Date().toISOString(),
        maxMembers: input.maxMembers,
        isPublic: true,
        tags: proposal.project.tags ?? undefined,
      });
      const linkedProjectId = insertedId(newProject);

      if (linkedProjectId && input.becomeAdvisor) {
        await addProjectMember({
          projectId: linkedProjectId,
          userId: proposal.project.studentId,
          memberRole: "proponente",
        });
      }

      await updateStudentProject(input.studentProjectId, {
        status: "aprovado",
        reviewedBy: ctx.user.id,
        reviewedAt: new Date().toISOString(),
        linkedProjectId: linkedProjectId ?? undefined,
      });

      return {
        success: true,
        message: input.becomeAdvisor
          ? "Proposta aprovada e projeto oficial criado. Você é o orientador!"
          : "Proposta aprovada e projeto criado para o aluno.",
        linkedProjectId,
      };
    }),

  deleteDraft: protectedProcedure.input(z.object({ studentProjectId: id })).mutation(async ({ input, ctx }) => {
    const proposal = await getStudentProjectById(input.studentProjectId);
    if (!proposal) throw new TRPCError({ code: "NOT_FOUND" });
    if (proposal.project.studentId !== ctx.user.id) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode excluir esta proposta" });
    }
    if (proposal.project.status !== "rascunho") {
      throw new TRPCError({ code: "CONFLICT", message: "Apenas rascunhos podem ser excluídos" });
    }
    await deleteStudentProject(input.studentProjectId);
    return { success: true };
  }),
});

// ─── Admin ────────────────────────────────────────────────────────────────────
const pagination = z.object({
  page: z.number().int().min(1).max(10_000).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

const adminRouter = router({
  users: adminProcedure.input(pagination).query(async ({ input }) => {
    const { data, total } = await getAllUsers(input.page, input.limit);
    return { data: data.map(toAdminUser), total };
  }),

  /** Altera o papel e revoga as sessões do usuário afetado. */
  updateUserRole: adminProcedure
    .input(z.object({ userId: id, role: z.enum(["aluno", "professor", "admin"]) }))
    .mutation(async ({ input, ctx }) => {
      if (input.userId === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode alterar o próprio papel." });
      }
      const target = await getUserById(input.userId);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
      if (target.role === "admin" && input.role !== "admin" && (await countAdmins()) <= 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "O sistema precisa de pelo menos um administrador." });
      }
      await updateUserRole(input.userId, input.role);
      await bumpSessionVersion(input.userId);
      return { success: true };
    }),

  allProjects: adminProcedure
    .input(pagination)
    .query(({ input }) => getProjects({ page: input.page, limit: input.limit, includePrivate: true })),
});

// ─── Notifications ────────────────────────────────────────────────────────────
const notificationsRouter = router({
  listMine: protectedProcedure.query(({ ctx }) => getUserNotifications(ctx.user.id)),
  markAsRead: protectedProcedure.mutation(async ({ ctx }) => {
    await markNotificationsRead(ctx.user.id);
    return { success: true };
  }),
});

// ─── Project Tasks ────────────────────────────────────────────────────────────
async function requireTask(taskId: number) {
  const task = await getTaskById(taskId);
  if (!task) throw new TRPCError({ code: "NOT_FOUND", message: "Tarefa não encontrada" });
  return task;
}

const projectTasksRouter = router({
  list: protectedProcedure.input(z.object({ projectId: id })).query(async ({ input, ctx }) => {
    await requireProjectParticipant(ctx.user, input.projectId);
    return getProjectTasks(input.projectId);
  }),

  create: protectedProcedure
    .input(
      z.object({
        projectId: id,
        title: trimmed(3, 255),
        description: z.string().trim().max(2000).optional(),
        assignedTo: id.optional(),
        dueDate: dateStr.optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      if (
        input.assignedTo &&
        input.assignedTo !== project.project.ownerId &&
        !(await isProjectMember(input.projectId, input.assignedTo))
      ) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A tarefa só pode ser atribuída a membros do projeto." });
      }

      await createProjectTask({
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        assignedTo: input.assignedTo,
        dueDate: input.dueDate ? toIso(input.dueDate) : undefined,
        createdBy: ctx.user.id,
        status: "pendente",
      });

      if (input.assignedTo && input.assignedTo !== ctx.user.id) {
        await createNotification({
          userId: input.assignedTo,
          title: "Nova Tarefa Atribuída",
          message: `Você foi atribuído à tarefa "${input.title}" no projeto "${project.project.title}".`,
        });
      }
      return { success: true };
    }),

  /** Responsável pelo projeto, admin ou a pessoa a quem a tarefa foi atribuída. */
  updateStatus: protectedProcedure
    .input(z.object({ id, status: z.enum(["pendente", "em_andamento", "concluido"]) }))
    .mutation(async ({ input, ctx }) => {
      const task = await requireTask(input.id);
      const project = await requireProject(task.projectId);
      if (!isProjectOwnerOrAdmin(ctx.user, project) && task.assignedTo !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Você não pode alterar esta tarefa." });
      }
      await updateProjectTask(input.id, { status: input.status });
      return { success: true };
    }),

  delete: protectedProcedure.input(z.object({ id })).mutation(async ({ input, ctx }) => {
    const task = await requireTask(input.id);
    await requireProjectManager(ctx.user, task.projectId);
    await deleteProjectTask(input.id);
    return { success: true };
  }),
});

// ─── App Router ───────────────────────────────────────────────────────────────
export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  projects: projectsRouter,
  projectApproval: projectApprovalRouter,
  studentProjects: studentProjectsRouter,
  requests: requestsRouter,
  projectTasks: projectTasksRouter,
  skills: skillsRouter,
  dashboard: dashboardRouter,
  profile: profileRouter,
  admin: adminRouter,
  notifications: notificationsRouter,
});

export type AppRouter = typeof appRouter;
