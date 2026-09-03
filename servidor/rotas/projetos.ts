import { z } from "zod";
import { THEMATIC_AREAS } from "@compartilhado/const";
import {
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import {
  adicionarCompetenciaProjeto,
  adicionarEventoCronogramaProjeto,
  adicionarMembroProjeto,
  assumirOrientacaoProjeto,
  atualizarProjeto,
  criarProjeto,
  excluirProjeto,
  type ListarProjetosInput,
  listarMeusProjetos,
  listarProjetos,
  obterDetalhesProjeto,
  removerCompetenciaProjeto,
  removerMembroProjeto,
} from "../dominio/projetos/servico";

export const projectsRouter = router({
  list: publicProcedure
    .input(
      z
        .object({
          status: z.string().optional(),
          thematicArea: z.string().optional(),
          search: z.string().optional(),
          page: z.number().min(1).default(1),
          limit: z.number().min(1).max(50).default(12),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const filters: ListarProjetosInput = {};
      if (input?.status !== undefined) filters.status = input.status;
      if (input?.thematicArea !== undefined) {
        filters.thematicArea = input.thematicArea;
      }
      if (input?.search !== undefined) filters.search = input.search;
      if (input?.page !== undefined) filters.page = input.page;
      if (input?.limit !== undefined) filters.limit = input.limit;
      return listarProjetos(filters);
    }),

  byId: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => obterDetalhesProjeto(input.id, ctx.user)),

  create: professorProcedure
    .input(
      z.object({
        title: z.string().min(3).max(255),
        description: z.string().min(10),
        thematicArea: z.enum(
          THEMATIC_AREAS as unknown as [string, ...string[]]
        ),
        status: z.enum(["ativo", "concluido", "em_pausa"]).default("ativo"),
        startDate: z.string(),
        endDate: z.string().optional(),
        maxMembers: z.number().min(1).max(100).default(10),
        isPublic: z.boolean().default(true),
        tags: z.string().optional(),
        skillIds: z.array(z.number()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => criarProjeto(input, ctx.user)),

  update: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        title: z.string().min(3).max(255).optional(),
        description: z.string().min(10).optional(),
        thematicArea: z.string().optional(),
        status: z.enum(["ativo", "concluido", "em_pausa"]).optional(),
        endDate: z.string().optional(),
        maxMembers: z.number().optional(),
        isPublic: z.boolean().optional(),
        tags: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => atualizarProjeto(input, ctx.user)),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => excluirProjeto(input.id, ctx.user)),

  myProjects: protectedProcedure.query(async ({ ctx }) =>
    listarMeusProjetos(ctx.user.id)
  ),

  addMember: protectedProcedure
    .input(
      z.object({
        projectId: z.number(),
        userId: z.number(),
        memberRole: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => adicionarMembroProjeto(input, ctx.user)),

  removeMember: protectedProcedure
    .input(
      z.object({
        projectId: z.number(),
        userId: z.number(),
        reason: z.string().min(5).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => removerMembroProjeto(input, ctx.user)),

  addSkill: protectedProcedure
    .input(
      z.object({
        projectId: z.number(),
        skillId: z.number(),
        required: z.boolean().default(true),
      })
    )
    .mutation(async ({ input, ctx }) =>
      adicionarCompetenciaProjeto(input, ctx.user)
    ),

  removeSkill: protectedProcedure
    .input(z.object({ projectId: z.number(), skillId: z.number() }))
    .mutation(async ({ input, ctx }) =>
      removerCompetenciaProjeto(input, ctx.user)
    ),

  addTimelineEvent: protectedProcedure
    .input(
      z.object({
        projectId: z.number(),
        title: z.string().min(1),
        description: z.string().optional(),
        eventDate: z.string(),
        eventType: z
          .enum(["marco", "entrega", "reuniao", "publicacao", "outro"])
          .default("outro"),
      })
    )
    .mutation(async ({ input, ctx }) =>
      adicionarEventoCronogramaProjeto(input, ctx.user)
    ),

  becomeAdvisor: professorProcedure
    .input(z.object({ projectId: z.number() }))
    .mutation(async ({ input, ctx }) =>
      assumirOrientacaoProjeto(input.projectId, ctx.user)
    ),
});
