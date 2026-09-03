import { z } from "zod";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  criarSolicitacaoParticipacao,
  excluirSolicitacaoParticipacao,
  listarMinhasSolicitacoes,
  listarSolicitacoesDoProjeto,
  listarSolicitacoesPendentesAdministracao,
  revisarSolicitacaoParticipacao,
} from "../dominio/participacao/servico";

export const requestsRouter = router({
  create: protectedProcedure
    .input(z.object({ projectId: z.number(), message: z.string().optional() }))
    .mutation(async ({ input, ctx }) =>
      criarSolicitacaoParticipacao(input, ctx.user)
    ),

  listByProject: protectedProcedure
    .input(z.object({ projectId: z.number() }))
    .query(async ({ input, ctx }) =>
      listarSolicitacoesDoProjeto(input.projectId, ctx.user)
    ),

  myRequests: protectedProcedure.query(async ({ ctx }) =>
    listarMinhasSolicitacoes(ctx.user.id)
  ),

  allPending: adminProcedure.query(async () =>
    listarSolicitacoesPendentesAdministracao()
  ),

  review: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["aprovado", "rejeitado"]),
        projectId: z.number(),
        reason: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) =>
      revisarSolicitacaoParticipacao(input, ctx.user)
    ),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) =>
      excluirSolicitacaoParticipacao(input.id, ctx.user)
    ),
});
