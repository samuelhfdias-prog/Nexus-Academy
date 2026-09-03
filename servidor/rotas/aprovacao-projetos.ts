import { z } from "zod";
import {
  aprovarProjeto,
  devolverProjetoParaEdicao,
  listarProjetosPendentesAprovacao,
  rejeitarProjeto,
  submeterProjetoParaAprovacao,
} from "../dominio/projetos/servico";
import {
  professorProcedure,
  protectedProcedure,
  router,
} from "../_core/trpc";

export const projectApprovalRouter = router({
  submit: protectedProcedure
    .input(z.object({ projectId: z.number() }))
    .mutation(async ({ input, ctx }) =>
      submeterProjetoParaAprovacao(input.projectId, ctx.user)
    ),

  approve: professorProcedure
    .input(z.object({ projectId: z.number() }))
    .mutation(async ({ input, ctx }) => aprovarProjeto(input.projectId, ctx.user)),

  reject: professorProcedure
    .input(
      z.object({
        projectId: z.number(),
        reason: z
          .string()
          .min(5, "Motivo deve ter no mínimo 5 caracteres")
          .max(500),
      })
    )
    .mutation(async ({ input, ctx }) =>
      rejeitarProjeto(input.projectId, input.reason, ctx.user)
    ),

  resubmit: protectedProcedure
    .input(z.object({ projectId: z.number() }))
    .mutation(async ({ input, ctx }) =>
      devolverProjetoParaEdicao(input.projectId, ctx.user)
    ),

  listPending: professorProcedure.query(async () =>
    listarProjetosPendentesAprovacao()
  ),
});
