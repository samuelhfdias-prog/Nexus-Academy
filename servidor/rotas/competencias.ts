import { z } from "zod";
import { SKILL_CATEGORIES } from "@compartilhado/const";
import {
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import {
  adicionarCompetenciaAoPerfil,
  criarCompetencia,
  excluirCompetencia,
  listarCompetencias,
  listarCompetenciasDoUsuario,
  removerCompetenciaDoPerfil,
} from "../dominio/competencias/servico";

export const skillsRouter = router({
  list: publicProcedure.query(async () => listarCompetencias()),

  create: professorProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        category: z
          .enum(SKILL_CATEGORIES as unknown as [string, ...string[]])
          .optional(),
      })
    )
    .mutation(async ({ input }) => criarCompetencia(input)),

  delete: professorProcedure
    .input(z.object({ skillId: z.number() }))
    .mutation(async ({ input }) => excluirCompetencia(input.skillId)),

  mySkills: protectedProcedure.query(async ({ ctx }) =>
    listarCompetenciasDoUsuario(ctx.user.id)
  ),

  addToProfile: protectedProcedure
    .input(
      z.object({
        skillId: z.number(),
        level: z
          .enum(["basico", "intermediario", "avancado"])
          .default("basico"),
      })
    )
    .mutation(async ({ input, ctx }) =>
      adicionarCompetenciaAoPerfil({
        userId: ctx.user.id,
        skillId: input.skillId,
        level: input.level,
      })
    ),

  removeFromProfile: protectedProcedure
    .input(z.object({ skillId: z.number() }))
    .mutation(async ({ input, ctx }) =>
      removerCompetenciaDoPerfil(ctx.user.id, input.skillId)
    ),
});
