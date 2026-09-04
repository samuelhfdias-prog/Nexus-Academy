import { z } from "zod";
import {
  AdvancedProjectSearchSchema,
  AssignReviewerSchema,
  CreateAttachmentSchema,
  CreateReportSchema,
  CreateResearchGroupSchema,
  InviteStudentSchema,
  PasswordRecoveryRequestSchema,
  PasswordResetSchema,
  RespondInvitationSchema,
  ReviewCommentSchema,
  ReviewReportSchema,
  SubmitReportSchema,
} from "../../compartilhado/esquemas/fase4";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import {
  adicionarComentarioRevisao,
  atribuirAvaliadorProjeto,
  atualizarPreferenciaDigest,
  avaliarRelatorioProjeto,
  baixarAnexoProjeto,
  buscarProjetosAvancado,
  convidarAlunoParaProjeto,
  criarAnexoProjeto,
  criarGrupoPesquisa,
  criarRelatorioProjeto,
  enviarRelatorioProjeto,
  exportarProjetosCsv,
  exportarProjetosPdf,
  gerarCertificadoProjeto,
  gerarPreviaDigest,
  listarAnexosProjeto,
  listarAvaliadoresProjeto,
  listarComentariosRevisao,
  listarCompatibilidades,
  listarConvitesProjeto,
  listarGruposPesquisa,
  listarMeusConvites,
  listarPesquisadoresPublicos,
  listarRelatoriosProjeto,
  obterPainelCoordenacao,
  obterPesquisadorPublico,
  redefinirSenha,
  removerAnexoProjeto,
  responderConviteProjeto,
  solicitarRecuperacaoSenha,
} from "../dominio/fase4/servico";

export const fase4Router = router({
  searchProjects: publicProcedure
    .input(AdvancedProjectSearchSchema)
    .query(({ input, ctx }) => buscarProjetosAvancado(input, ctx.user)),

  publicResearchers: publicProcedure
    .input(z.object({ search: z.string().max(120).optional() }).optional())
    .query(({ input }) => listarPesquisadoresPublicos(input?.search)),

  publicResearcher: publicProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(({ input }) => obterPesquisadorPublico(input.id)),

  requestPasswordReset: publicProcedure
    .input(PasswordRecoveryRequestSchema)
    .mutation(({ input }) => solicitarRecuperacaoSenha(input.email)),

  resetPassword: publicProcedure
    .input(PasswordResetSchema)
    .mutation(({ input }) => redefinirSenha(input.token, input.password)),

  matches: protectedProcedure.query(({ ctx }) =>
    listarCompatibilidades(ctx.user)
  ),

  listAttachments: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .query(({ input, ctx }) => listarAnexosProjeto(input.projectId, ctx.user)),

  createAttachment: protectedProcedure
    .input(CreateAttachmentSchema)
    .mutation(({ input, ctx }) => criarAnexoProjeto(input, ctx.user)),

  downloadAttachment: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(({ input, ctx }) => baixarAnexoProjeto(input.id, ctx.user)),

  deleteAttachment: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(({ input, ctx }) => removerAnexoProjeto(input.id, ctx.user)),

  listReports: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .query(({ input, ctx }) => listarRelatoriosProjeto(input.projectId, ctx.user)),

  createReport: protectedProcedure
    .input(CreateReportSchema)
    .mutation(({ input, ctx }) => criarRelatorioProjeto(input, ctx.user)),

  submitReport: protectedProcedure
    .input(SubmitReportSchema)
    .mutation(({ input, ctx }) => enviarRelatorioProjeto(input, ctx.user)),

  reviewReport: protectedProcedure
    .input(ReviewReportSchema)
    .mutation(({ input, ctx }) => avaliarRelatorioProjeto(input, ctx.user)),

  inviteStudent: protectedProcedure
    .input(InviteStudentSchema)
    .mutation(({ input, ctx }) => convidarAlunoParaProjeto(input, ctx.user)),

  projectInvitations: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .query(({ input, ctx }) => listarConvitesProjeto(input.projectId, ctx.user)),

  myInvitations: protectedProcedure.query(({ ctx }) =>
    listarMeusConvites(ctx.user)
  ),

  respondInvitation: protectedProcedure
    .input(RespondInvitationSchema)
    .mutation(({ input, ctx }) => responderConviteProjeto(input, ctx.user)),

  addReviewComment: protectedProcedure
    .input(ReviewCommentSchema)
    .mutation(({ input, ctx }) => adicionarComentarioRevisao(input, ctx.user)),

  reviewComments: protectedProcedure
    .input(
      z.object({
        entity: z.enum(["project", "student_project", "report", "call_application"]),
        entityId: z.number().int().positive(),
      })
    )
    .query(({ input, ctx }) => listarComentariosRevisao(input, ctx.user)),

  assignReviewer: protectedProcedure
    .input(AssignReviewerSchema)
    .mutation(({ input, ctx }) => atribuirAvaliadorProjeto(input, ctx.user)),

  projectReviewers: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .query(({ input, ctx }) => listarAvaliadoresProjeto(input.projectId, ctx.user)),

  createResearchGroup: protectedProcedure
    .input(CreateResearchGroupSchema)
    .mutation(({ input, ctx }) => criarGrupoPesquisa(input, ctx.user)),

  researchGroups: publicProcedure.query(() => listarGruposPesquisa()),

  coordination: protectedProcedure.query(({ ctx }) =>
    obterPainelCoordenacao(ctx.user)
  ),

  exportProjectsCsv: protectedProcedure.query(({ ctx }) =>
    exportarProjetosCsv(ctx.user)
  ),

  exportProjectsPdf: protectedProcedure.query(({ ctx }) =>
    exportarProjetosPdf(ctx.user)
  ),

  certificatePdf: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .query(({ input, ctx }) => gerarCertificadoProjeto(input.projectId, ctx.user)),

  weeklyDigestPreview: protectedProcedure.query(({ ctx }) =>
    gerarPreviaDigest(ctx.user)
  ),

  updateDigestPreference: protectedProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ input, ctx }) =>
      atualizarPreferenciaDigest(input.enabled, ctx.user)
    ),
});
