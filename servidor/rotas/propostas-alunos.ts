import {
  CreateStudentProjectInputSchema,
  DeleteStudentProjectDraftSchema,
  ReviewStudentProjectRouteSchema,
  SubmitStudentProjectSchema,
} from "@compartilhado/esquemas/projetos";
import {
  excluirRascunhoPropostaAluno,
  criarPropostaAluno,
  listarMinhasPropostas,
  listarPropostasPendentesParaRevisao,
  revisarPropostaAluno,
  submeterPropostaAluno,
} from "../dominio/propostas/servico";
import {
  professorProcedure,
  protectedProcedure,
  router,
} from "../_core/trpc";

export const studentProjectsRouter = router({
  create: protectedProcedure
    .input(CreateStudentProjectInputSchema)
    .mutation(async ({ input, ctx }) => criarPropostaAluno(input, ctx.user)),

  submit: protectedProcedure
    .input(SubmitStudentProjectSchema)
    .mutation(async ({ input, ctx }) =>
      submeterPropostaAluno(input.studentProjectId, ctx.user)
    ),

  listMine: protectedProcedure.query(async ({ ctx }) =>
    listarMinhasPropostas(ctx.user)
  ),

  listPending: professorProcedure.query(async () =>
    listarPropostasPendentesParaRevisao()
  ),

  review: professorProcedure
    .input(ReviewStudentProjectRouteSchema)
    .mutation(async ({ input, ctx }) => revisarPropostaAluno(input, ctx.user)),

  deleteDraft: protectedProcedure
    .input(DeleteStudentProjectDraftSchema)
    .mutation(async ({ input, ctx }) =>
      excluirRascunhoPropostaAluno(input.studentProjectId, ctx.user)
    ),
});
