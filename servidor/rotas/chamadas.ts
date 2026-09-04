import { z } from "zod";
import {
  ApplyToCallSchema,
  CreateCallInputSchema,
  ListCallsQuerySchema,
  ReviewCallApplicationSchema,
  UpdateCallInputSchema,
} from "@compartilhado/esquemas/chamadas";
import {
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import {
  atualizarChamada,
  criarChamada,
  excluirChamada,
  inscreverAlunoNaChamada,
  listarChamadasGerenciaveis,
  listarChamadasPublicas,
  listarInscricoesDaChamada,
  listarMinhasInscricoesChamada,
  obterChamada,
  revisarInscricaoChamada,
} from "../dominio/chamadas/servico";

export const callsRouter = router({
  list: publicProcedure
    .input(ListCallsQuerySchema.optional())
    .query(async ({ input }) =>
      listarChamadasPublicas(input ?? { page: 1, limit: 12 })
    ),

  byId: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input, ctx }) => obterChamada(input.id, ctx.user)),

  manageList: professorProcedure
    .input(ListCallsQuerySchema.optional())
    .query(async ({ input, ctx }) =>
      listarChamadasGerenciaveis(input ?? { page: 1, limit: 20 }, ctx.user)
    ),

  create: professorProcedure
    .input(CreateCallInputSchema)
    .mutation(async ({ input, ctx }) => criarChamada(input, ctx.user)),

  update: professorProcedure
    .input(UpdateCallInputSchema)
    .mutation(async ({ input, ctx }) => atualizarChamada(input, ctx.user)),

  delete: professorProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => excluirChamada(input.id, ctx.user)),

  applyToCall: protectedProcedure
    .input(ApplyToCallSchema)
    .mutation(async ({ input, ctx }) => inscreverAlunoNaChamada(input, ctx.user)),

  myApplications: protectedProcedure.query(async ({ ctx }) =>
    listarMinhasInscricoesChamada(ctx.user.id)
  ),

  applicationsByCall: protectedProcedure
    .input(z.object({ callId: z.number().int().positive() }))
    .query(async ({ input, ctx }) =>
      listarInscricoesDaChamada(input.callId, ctx.user)
    ),

  reviewApplication: protectedProcedure
    .input(ReviewCallApplicationSchema)
    .mutation(async ({ input, ctx }) =>
      revisarInscricaoChamada(input, ctx.user)
    ),
});
