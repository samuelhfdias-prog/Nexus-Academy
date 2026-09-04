import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const repos = vi.hoisted(() => ({
  addProjectMember: vi.fn(),
  addProjectSkill: vi.fn(),
  addTimelineEvent: vi.fn(),
  addUserSkill: vi.fn(),
  assignProjectReviewer: vi.fn(),
  countCallApplications: vi.fn(),
  countProjectMembers: vi.fn(),
  createAuditLog: vi.fn(),
  createCall: vi.fn(),
  createCallApplication: vi.fn(),
  createEmailOutbox: vi.fn(),
  createNotification: vi.fn(),
  createPasswordResetToken: vi.fn(),
  createParticipationRequest: vi.fn(),
  createProject: vi.fn(),
  createProjectAttachment: vi.fn(),
  createProjectInvitation: vi.fn(),
  createProjectReport: vi.fn(),
  createProjectTask: vi.fn(),
  createResearchGroup: vi.fn(),
  createResearchLine: vi.fn(),
  createReviewComment: vi.fn(),
  createSkill: vi.fn(),
  createStudentProject: vi.fn(),
  deleteCall: vi.fn(),
  deleteParticipationRequest: vi.fn(),
  deleteProject: vi.fn(),
  deleteProjectAttachment: vi.fn(),
  deleteProjectTask: vi.fn(),
  deleteSkill: vi.fn(),
  deleteStudentProject: vi.fn(),
  getAllSkills: vi.fn(),
  getAllPendingRequests: vi.fn(),
  getAllUsers: vi.fn(),
  getActivityFeed: vi.fn(),
  getCallApplicationById: vi.fn(),
  getCallApplications: vi.fn(),
  getCallById: vi.fn(),
  getCalls: vi.fn(),
  getCoordinationOverview: vi.fn(),
  getDashboardStats: vi.fn(),
  getLatestEmailOutboxFor: vi.fn(),
  getPasswordResetTokenByHash: vi.fn(),
  getParticipationRequestById: vi.fn(),
  getParticipationRequests: vi.fn(),
  getPendingStudentProjects: vi.fn(),
  getProjectAttachmentById: vi.fn(),
  getProjectAttachments: vi.fn(),
  getProjectById: vi.fn(),
  getProjectInvitationById: vi.fn(),
  getProjectInvitations: vi.fn(),
  getProjectMatchesForUser: vi.fn(),
  getProjectMembers: vi.fn(),
  getProjectReportById: vi.fn(),
  getProjectReports: vi.fn(),
  getProjectReviewers: vi.fn(),
  getProjectSkills: vi.fn(),
  getProjects: vi.fn(),
  getProjectTaskById: vi.fn(),
  getProjectTasks: vi.fn(),
  getProjectTimeline: vi.fn(),
  getPublicResearcherProfile: vi.fn(),
  getPublicResearchers: vi.fn(),
  getResearchGroups: vi.fn(),
  getReviewComments: vi.fn(),
  getStudentProjectById: vi.fn(),
  getStudentProjectsByStudent: vi.fn(),
  getUserCallApplications: vi.fn(),
  getUserById: vi.fn(),
  getUserByEmail: vi.fn(),
  getUserNotifications: vi.fn(),
  getUserParticipationRequests: vi.fn(),
  getUserProjectInvitations: vi.fn(),
  getUserProjects: vi.fn(),
  getUserSkills: vi.fn(),
  getWeeklyDigestData: vi.fn(),
  hasExistingCallApplication: vi.fn(),
  hasExistingRequest: vi.fn(),
  isProjectMember: vi.fn(),
  isProjectReviewer: vi.fn(),
  markNotificationsRead: vi.fn(),
  markPasswordResetTokenUsed: vi.fn(),
  removeProjectMember: vi.fn(),
  removeProjectSkill: vi.fn(),
  removeUserSkill: vi.fn(),
  searchProjectsAdvanced: vi.fn(),
  updateCall: vi.fn(),
  updateCallApplication: vi.fn(),
  updateParticipationRequest: vi.fn(),
  updateProject: vi.fn(),
  updateProjectInvitation: vi.fn(),
  updateProjectReport: vi.fn(),
  updateProjectTask: vi.fn(),
  updateStudentProject: vi.fn(),
  updateUserRole: vi.fn(),
  updateUser: vi.fn(),
  withTransaction: vi.fn(),
}));

vi.mock("../repositorios", () => repos);

import {
  alterarPapelUsuarioAdministracao,
  listarProjetosAdministracao,
  listarUsuariosAdministracao,
} from "./administracao/servico";
import {
  adicionarCompetenciaAoPerfil,
  criarCompetencia,
  excluirCompetencia,
  listarCompetencias,
  listarCompetenciasDoUsuario,
  removerCompetenciaDoPerfil,
} from "./competencias/servico";
import {
  atualizarChamada,
  criarChamada,
  excluirChamada,
  inscreverAlunoNaChamada,
  listarChamadasGerenciaveis,
  listarChamadasPublicas,
  listarInscricoesDaChamada,
  obterChamada,
  revisarInscricaoChamada,
} from "./chamadas/servico";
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
  obterUltimoEmailRecuperacao,
  redefinirSenha,
  removerAnexoProjeto,
  responderConviteProjeto,
  solicitarRecuperacaoSenha,
} from "./fase4/servico";
import { obterEstatisticasPainel } from "./indicadores/servico";
import {
  listarNotificacoesDoUsuario,
  marcarNotificacoesComoLidas,
} from "./notificacoes/servico";
import {
  criarSolicitacaoParticipacao,
  excluirSolicitacaoParticipacao,
  listarMinhasSolicitacoes,
  listarSolicitacoesDoProjeto,
  listarSolicitacoesPendentesAdministracao,
  revisarSolicitacaoParticipacao,
} from "./participacao/servico";
import {
  atualizarPerfilUsuario,
  obterPerfilUsuario,
} from "./perfil/servico";
import {
  adicionarCompetenciaProjeto,
  adicionarEventoCronogramaProjeto,
  adicionarMembroProjeto,
  aprovarProjeto,
  assumirOrientacaoProjeto,
  atualizarProjeto,
  criarProjeto,
  devolverProjetoParaEdicao,
  excluirProjeto,
  listarMeusProjetos,
  listarProjetos,
  listarProjetosPendentesAprovacao,
  obterDetalhesProjeto,
  rejeitarProjeto,
  removerCompetenciaProjeto,
  removerMembroProjeto,
  submeterProjetoParaAprovacao,
} from "./projetos/servico";
import {
  criarPropostaAluno,
  excluirRascunhoPropostaAluno,
  listarMinhasPropostas,
  listarPropostasPendentesParaRevisao,
  revisarPropostaAluno,
  submeterPropostaAluno,
} from "./propostas/servico";
import {
  atualizarStatusTarefaProjeto,
  criarTarefaProjeto,
  excluirTarefaProjeto,
  listarTarefasProjeto,
} from "./tarefas/servico";

const professor = { id: 1, role: "professor" as const };
const aluno = { id: 2, role: "aluno" as const };
const outroAluno = { id: 3, role: "aluno" as const };
const admin = { id: 4, role: "admin" as const };
const professorFase4 = {
  ...professor,
  email: "professor@fatec.sp.gov.br",
  name: "Profa. Maria",
};
const alunoFase4 = {
  ...aluno,
  email: "aluno@fatec.sp.gov.br",
  name: "Ana Aluna",
};

const projeto = {
  project: {
    id: 10,
    ownerId: professor.id,
    title: "Projeto testado",
    approvalStatus: "aprovado" as const,
    status: "ativo" as const,
    maxMembers: 3,
    isPublic: true,
  },
};

const projetoRascunho = {
  project: {
    ...projeto.project,
    approvalStatus: "rascunho" as const,
  },
};

const projetoPendente = {
  project: {
    ...projeto.project,
    approvalStatus: "pendente_aprovacao" as const,
  },
};

const projetoRejeitado = {
  project: {
    ...projeto.project,
    approvalStatus: "rejeitado" as const,
    rejectionReason: "Faltou detalhar método",
  },
};

const chamadaPublicada = {
  call: {
    id: 40,
    title: "Bolsa de iniciação científica",
    createdBy: professor.id,
    status: "publicado" as const,
    startsAt: new Date(Date.now() - 60_000).toISOString(),
    endsAt: new Date(Date.now() + 60_000).toISOString(),
    maxSlots: 2,
  },
};

const propostaAlunoRascunho = {
  project: {
    id: 70,
    studentId: aluno.id,
    status: "rascunho" as const,
    title: "Sensor de baixo custo",
    description: "Pesquisa aplicada com protótipo.",
    thematicArea: "Automação",
    tags: JSON.stringify(["IoT"]),
  },
};

const propostaAlunoPendente = {
  project: {
    ...propostaAlunoRascunho.project,
    status: "pendente_aprovacao" as const,
  },
};

const solicitacaoParticipacao = {
  request: {
    id: 80,
    projectId: projeto.project.id,
    userId: aluno.id,
  },
  project: projeto.project,
};

const usuarioCompleto = {
  id: aluno.id,
  openId: "local_aluno",
  email: "aluno@fatec.sp.gov.br",
  name: "Aluno Teste",
  loginMethod: "local",
  role: "aluno" as const,
  bio: null,
  avatarUrl: null,
  institution: "FATEC Pompéia",
  course: "ADS",
  semester: 4,
  birthDate: null,
  passwordHash: "$2b$12$hash-sensivel",
  failedLoginAttempts: 4,
  lockedUntil: new Date(),
  lastFailedLogin: new Date(),
  orcid: null,
  lattesUrl: null,
  researchGateUrl: null,
  publicProfile: true,
  weeklyDigestEnabled: false,
  lastDigestSentAt: null,
  createdAt: "2026-09-04T00:00:00.000Z",
  updatedAt: "2026-09-04T00:00:00.000Z",
  lastSignedIn: "2026-09-04T00:00:00.000Z",
};

describe("serviços básicos de domínio", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    repos.withTransaction.mockImplementation(async work => work("tx"));
  });

  it("lista e marca notificações do usuário", async () => {
    repos.getUserNotifications.mockResolvedValue([
      { id: 1, title: "Nova mensagem" },
    ]);

    await expect(listarNotificacoesDoUsuario(aluno.id)).resolves.toEqual([
      { id: 1, title: "Nova mensagem" },
    ]);
    await expect(marcarNotificacoesComoLidas(aluno.id)).resolves.toEqual({
      success: true,
    });

    expect(repos.getUserNotifications).toHaveBeenCalledWith(aluno.id);
    expect(repos.markNotificationsRead).toHaveBeenCalledWith(aluno.id);
  });

  it("encapsula operações de competências do perfil", async () => {
    repos.getAllSkills.mockResolvedValue([{ id: 1, name: "React" }]);
    repos.getUserSkills.mockResolvedValue([{ skillId: 1, level: "avancado" }]);

    await expect(listarCompetencias()).resolves.toEqual([
      { id: 1, name: "React" },
    ]);
    await expect(criarCompetencia({ name: "React" })).resolves.toEqual({
      success: true,
    });
    await expect(excluirCompetencia(1)).resolves.toEqual({ success: true });
    await expect(listarCompetenciasDoUsuario(aluno.id)).resolves.toEqual([
      { skillId: 1, level: "avancado" },
    ]);
    await expect(
      adicionarCompetenciaAoPerfil({
        userId: aluno.id,
        skillId: 1,
        level: "avancado",
      })
    ).resolves.toEqual({ success: true });
    await expect(removerCompetenciaDoPerfil(aluno.id, 1)).resolves.toEqual({
      success: true,
    });

    expect(repos.createSkill).toHaveBeenCalledWith({ name: "React" });
    expect(repos.deleteSkill).toHaveBeenCalledWith(1);
    expect(repos.addUserSkill).toHaveBeenCalledWith({
      userId: aluno.id,
      skillId: 1,
      level: "avancado",
    });
    expect(repos.removeUserSkill).toHaveBeenCalledWith(aluno.id, 1);
  });

  it("monta perfil público sem devolver campos internos de autenticação", async () => {
    repos.getUserById.mockResolvedValue(usuarioCompleto);
    repos.getUserSkills.mockResolvedValue([{ skillId: 1 }]);
    repos.getUserProjects.mockResolvedValue({ owned: [], memberOf: [] });

    const perfil = await obterPerfilUsuario(aluno.id);

    expect(perfil.user).toMatchObject({
      id: aluno.id,
      email: "aluno@fatec.sp.gov.br",
      role: "aluno",
    });
    expect(perfil.user).not.toHaveProperty("passwordHash");
    expect(perfil.user).not.toHaveProperty("failedLoginAttempts");
    expect(perfil.skills).toEqual([{ skillId: 1 }]);
    expect(perfil.projects).toEqual({ owned: [], memberOf: [] });
  });

  it("rejeita perfil inexistente e atualiza dados do usuário existente", async () => {
    repos.getUserById.mockResolvedValue(null);

    await expect(obterPerfilUsuario(aluno.id)).rejects.toBeInstanceOf(TRPCError);
    await expect(
      atualizarPerfilUsuario(aluno.id, { bio: "Pesquisa aplicada" })
    ).resolves.toEqual({ success: true });

    expect(repos.updateUser).toHaveBeenCalledWith(aluno.id, {
      bio: "Pesquisa aplicada",
    });
  });

  it("encaminha estatísticas do painel com o papel do usuário", async () => {
    repos.getDashboardStats.mockResolvedValue({ totalProjects: 3 });

    await expect(obterEstatisticasPainel(professor)).resolves.toEqual({
      totalProjects: 3,
    });

    expect(repos.getDashboardStats).toHaveBeenCalledWith(professor);
  });

  it("lista tarefas apenas para membro, responsável ou admin", async () => {
    repos.getProjectById.mockResolvedValue(projeto);
    repos.isProjectMember.mockResolvedValueOnce(false);

    await expect(listarTarefasProjeto(projeto.project.id, outroAluno)).rejects.toBeInstanceOf(
      TRPCError
    );

    repos.isProjectMember.mockResolvedValueOnce(true);
    repos.getProjectTasks.mockResolvedValue([{ id: 1, title: "Escrever resumo" }]);

    await expect(listarTarefasProjeto(projeto.project.id, aluno)).resolves.toEqual([
      { id: 1, title: "Escrever resumo" },
    ]);
  });

  it("cria tarefa apenas pelo responsável e notifica aluno atribuído", async () => {
    repos.getProjectById.mockResolvedValue(projeto);

    await expect(
      criarTarefaProjeto(
        {
          projectId: projeto.project.id,
          title: "Escrever relatório",
          assignedTo: aluno.id,
          dueDate: "2026-10-01",
        },
        outroAluno
      )
    ).rejects.toThrow("Apenas o dono do projeto pode criar tarefas");

    await expect(
      criarTarefaProjeto(
        {
          projectId: projeto.project.id,
          title: "Escrever relatório",
          assignedTo: aluno.id,
          dueDate: "2026-10-01",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    expect(repos.createProjectTask).toHaveBeenCalledWith(
      expect.objectContaining({
        assignedTo: aluno.id,
        createdBy: professor.id,
        projectId: projeto.project.id,
        status: "pendente",
      }),
      "tx"
    );
    expect(repos.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: aluno.id,
        title: "Nova Tarefa Atribuída",
      }),
      "tx"
    );
  });

  it("atualiza status de tarefa para membro, responsável ou atribuído", async () => {
    repos.getProjectTaskById.mockResolvedValue({
      id: 20,
      projectId: projeto.project.id,
      assignedTo: aluno.id,
      createdBy: professor.id,
    });
    repos.getProjectById.mockResolvedValue(projeto);
    repos.isProjectMember.mockResolvedValue(false);

    await expect(
      atualizarStatusTarefaProjeto(20, "concluido", outroAluno)
    ).rejects.toThrow("Você não tem permissão para alterar esta tarefa.");

    await expect(
      atualizarStatusTarefaProjeto(20, "concluido", aluno)
    ).resolves.toEqual({ success: true });

    expect(repos.updateProjectTask).toHaveBeenCalledWith(20, {
      status: "concluido",
    });
  });

  it("exclui tarefa apenas pelo criador ou responsável e registra auditoria", async () => {
    repos.getProjectTaskById.mockResolvedValue({
      id: 30,
      projectId: projeto.project.id,
      assignedTo: aluno.id,
      createdBy: professor.id,
    });
    repos.getProjectById.mockResolvedValue(projeto);

    await expect(excluirTarefaProjeto(30, outroAluno)).rejects.toThrow(
      "Você não tem permissão para excluir esta tarefa."
    );

    await expect(excluirTarefaProjeto(30, professor)).resolves.toEqual({
      success: true,
    });

    expect(repos.deleteProjectTask).toHaveBeenCalledWith(30, "tx");
    expect(repos.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "tarefa.excluida",
        actorId: professor.id,
        entity: "project_task",
        entityId: 30,
      }),
      "tx"
    );
  });

  it("executa o ciclo professoral de aprovação do projeto", async () => {
    repos.getProjectById
      .mockResolvedValueOnce(projetoRascunho)
      .mockResolvedValueOnce(projetoPendente)
      .mockResolvedValueOnce(projetoPendente)
      .mockResolvedValueOnce(projetoRejeitado);

    await expect(
      submeterProjetoParaAprovacao(projeto.project.id, professor)
    ).resolves.toEqual({
      success: true,
      message: "Projeto submetido para aprovação",
    });

    await expect(aprovarProjeto(projeto.project.id, professor)).resolves.toEqual({
      success: true,
      message: "Projeto aprovado com sucesso",
    });

    await expect(
      rejeitarProjeto(projeto.project.id, "Ajuste o cronograma", professor)
    ).resolves.toEqual({ success: true, message: "Projeto rejeitado" });

    await expect(
      devolverProjetoParaEdicao(projeto.project.id, professor)
    ).resolves.toEqual({
      success: true,
      message: "Projeto retornado para edição",
    });

    expect(repos.updateProject).toHaveBeenCalledWith(
      projeto.project.id,
      expect.objectContaining({ approvalStatus: "pendente_aprovacao" }),
      "tx"
    );
    expect(repos.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: professor.id,
        title: "Projeto Aprovado",
      }),
      "tx"
    );
    expect(repos.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "project",
        entityId: projeto.project.id,
        action: "projeto.retornado_para_edicao",
      }),
      "tx"
    );
  });

  it("mantém leituras, criação e manutenção de projeto no serviço de domínio", async () => {
    repos.getProjects.mockResolvedValue({
      data: [projeto.project],
      pagination: { page: 1, limit: 8, total: 1, totalPages: 1 },
    });
    repos.getProjectById.mockResolvedValue(projeto);
    repos.getProjectMembers.mockResolvedValue([{ user: { id: aluno.id } }]);
    repos.getProjectSkills.mockResolvedValue([{ skillId: 1, required: true }]);
    repos.getProjectTimeline.mockResolvedValue([{ id: 1, title: "Marco inicial" }]);
    repos.createProject.mockResolvedValue(99);
    repos.getUserProjects.mockResolvedValue({ owned: [projeto.project], memberOf: [] });

    await expect(listarProjetosPendentesAprovacao()).resolves.toEqual([
      projeto.project,
    ]);
    await expect(
      listarProjetos({ search: "sensor", page: 1, limit: 8 })
    ).resolves.toEqual({
      data: [projeto.project],
      pagination: { page: 1, limit: 8, total: 1, totalPages: 1 },
    });

    await expect(
      obterDetalhesProjeto(projeto.project.id, aluno)
    ).resolves.toMatchObject({
      project: projeto.project,
      skills: [{ skillId: 1, required: true }],
      timeline: [{ id: 1, title: "Marco inicial" }],
    });

    await expect(
      criarProjeto(
        {
          title: "Nova pesquisa",
          description: "Projeto com acompanhamento acadêmico.",
          thematicArea: "Tecnologia",
          status: "ativo",
          startDate: "2026-09-04",
          endDate: "2026-12-20",
          maxMembers: 5,
          isPublic: true,
          tags: "IA, Pesquisa",
          skillIds: [1, 2],
        },
        professor
      )
    ).resolves.toEqual({ success: true, projectId: 99 });

    await expect(
      atualizarProjeto(
        {
          id: projeto.project.id,
          title: "Projeto revisado",
          endDate: "2026-11-30",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(excluirProjeto(projeto.project.id, professor)).resolves.toEqual({
      success: true,
    });
    await expect(listarMeusProjetos(professor.id)).resolves.toEqual({
      owned: [projeto.project],
      memberOf: [],
    });

    expect(repos.getProjects).toHaveBeenCalledWith({
      approvalStatus: "pendente_aprovacao",
      includePrivate: true,
    });
    expect(repos.addProjectSkill).toHaveBeenCalledTimes(2);
    expect(repos.updateProject).toHaveBeenCalledWith(
      projeto.project.id,
      expect.objectContaining({ endDate: expect.any(String) })
    );
    expect(repos.deleteProject).toHaveBeenCalledWith(projeto.project.id, "tx");
  });

  it("gerencia membros, competências, cronograma e orientação do projeto", async () => {
    repos.getProjectById.mockResolvedValue(projeto);
    repos.countProjectMembers.mockResolvedValue(1);
    repos.isProjectMember.mockResolvedValue(false);

    await expect(
      adicionarMembroProjeto(
        { projectId: projeto.project.id, userId: aluno.id, memberRole: "bolsista" },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      removerMembroProjeto(
        { projectId: projeto.project.id, userId: aluno.id, reason: "Troca de turma" },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      adicionarCompetenciaProjeto(
        { projectId: projeto.project.id, skillId: 1, required: true },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      removerCompetenciaProjeto(
        { projectId: projeto.project.id, skillId: 1 },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      adicionarEventoCronogramaProjeto(
        {
          projectId: projeto.project.id,
          title: "Banca parcial",
          description: "Apresentação de resultados iniciais",
          eventDate: "2026-10-10",
          eventType: "entrega",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      assumirOrientacaoProjeto(projeto.project.id, { id: 9, role: "professor" })
    ).resolves.toEqual({ success: true });

    expect(repos.addProjectMember).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: projeto.project.id,
        userId: aluno.id,
        memberRole: "bolsista",
      }),
      "tx"
    );
    expect(repos.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: aluno.id,
        title: "Removido do Projeto",
      }),
      "tx"
    );
    expect(repos.addTimelineEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        createdBy: professor.id,
        eventType: "entrega",
      }),
      "tx"
    );
    expect(repos.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "projeto.diario.registrado",
        actorId: professor.id,
        entity: "project",
        entityId: projeto.project.id,
      }),
      "tx"
    );
    expect(repos.updateProject).toHaveBeenCalledWith(
      projeto.project.id,
      { ownerId: 9 },
      "tx"
    );
  });

  it("controla solicitações de participação sem ultrapassar permissões e vagas", async () => {
    repos.getProjectById.mockResolvedValue(projeto);
    repos.isProjectMember.mockResolvedValue(false);
    repos.hasExistingRequest.mockResolvedValue(false);
    repos.getProjectMembers.mockResolvedValue([]);
    repos.getParticipationRequests.mockResolvedValue([solicitacaoParticipacao]);
    repos.getUserParticipationRequests.mockResolvedValue([solicitacaoParticipacao]);
    repos.getAllPendingRequests.mockResolvedValue([solicitacaoParticipacao]);
    repos.getParticipationRequestById.mockResolvedValue(solicitacaoParticipacao);
    repos.countProjectMembers.mockResolvedValue(1);

    await expect(
      criarSolicitacaoParticipacao(
        {
          projectId: projeto.project.id,
          message: "Tenho interesse em participar.",
        },
        aluno
      )
    ).resolves.toEqual({ success: true });

    await expect(
      listarSolicitacoesDoProjeto(projeto.project.id, professor)
    ).resolves.toEqual([solicitacaoParticipacao]);
    await expect(listarMinhasSolicitacoes(aluno.id)).resolves.toEqual([
      solicitacaoParticipacao,
    ]);
    await expect(listarSolicitacoesPendentesAdministracao()).resolves.toEqual([
      solicitacaoParticipacao,
    ]);

    await expect(
      revisarSolicitacaoParticipacao(
        {
          id: solicitacaoParticipacao.request.id,
          projectId: projeto.project.id,
          status: "aprovado",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      revisarSolicitacaoParticipacao(
        {
          id: solicitacaoParticipacao.request.id,
          projectId: projeto.project.id,
          status: "rejeitado",
          reason: "Equipe já fechada",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      excluirSolicitacaoParticipacao(solicitacaoParticipacao.request.id, aluno)
    ).resolves.toEqual({ success: true });

    expect(repos.createParticipationRequest).toHaveBeenCalledWith({
      projectId: projeto.project.id,
      userId: aluno.id,
      message: "Tenho interesse em participar.",
    });
    expect(repos.addProjectMember).toHaveBeenCalledWith(
      { projectId: projeto.project.id, userId: aluno.id },
      "tx"
    );
    expect(repos.deleteParticipationRequest).toHaveBeenCalledWith(
      solicitacaoParticipacao.request.id,
      "tx"
    );
  });

  it("bloqueia solicitação de participação quando o projeto não aceita entrada", async () => {
    repos.getProjectById.mockResolvedValueOnce({
      project: { ...projeto.project, ownerId: aluno.id },
    });
    await expect(
      criarSolicitacaoParticipacao({ projectId: projeto.project.id }, aluno)
    ).rejects.toThrow("Você já é responsável por este projeto.");

    repos.getProjectById.mockResolvedValueOnce({
      project: { ...projeto.project, isPublic: false },
    });
    await expect(
      criarSolicitacaoParticipacao({ projectId: projeto.project.id }, aluno)
    ).rejects.toThrow("Este projeto não aceita novas solicitações no momento.");

    repos.getProjectById.mockResolvedValueOnce({
      project: { ...projeto.project, approvalStatus: "rascunho" },
    });
    await expect(
      criarSolicitacaoParticipacao({ projectId: projeto.project.id }, aluno)
    ).rejects.toThrow(
      "Este projeto ainda não está aprovado para receber solicitações."
    );

    repos.getProjectById.mockResolvedValueOnce(projeto);
    repos.isProjectMember.mockResolvedValueOnce(true);
    await expect(
      criarSolicitacaoParticipacao({ projectId: projeto.project.id }, aluno)
    ).rejects.toThrow("Você já é membro deste projeto");

    repos.getProjectById.mockResolvedValueOnce(projeto);
    repos.isProjectMember.mockResolvedValueOnce(false);
    repos.hasExistingRequest.mockResolvedValueOnce(true);
    await expect(
      criarSolicitacaoParticipacao({ projectId: projeto.project.id }, aluno)
    ).rejects.toThrow("Você já tem uma solicitação pendente");
  });

  it("controla ciclo de chamadas públicas e gerenciáveis", async () => {
    repos.getCalls.mockResolvedValue({
      data: [chamadaPublicada.call],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    repos.getCallById.mockResolvedValue(chamadaPublicada);
    repos.createCall.mockResolvedValue(55);
    repos.getCallApplications.mockResolvedValue([{ id: 1, callId: 40 }]);

    await expect(
      listarChamadasPublicas({ category: "bolsa", page: 1, limit: 12 })
    ).resolves.toEqual({
      data: [chamadaPublicada.call],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    await expect(
      listarChamadasGerenciaveis({ page: 1, limit: 12 }, professor)
    ).resolves.toEqual({
      data: [chamadaPublicada.call],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });

    await expect(
      criarChamada(
        {
          title: "Bolsa PIBIC",
          summary: "Chamada para selecionar alunos bolsistas.",
          description:
            "Seleção de alunos interessados em pesquisa aplicada com professor orientador.",
          category: "bolsa",
          status: "publicado",
          thematicArea: "Tecnologia",
          startsAt: "2026-09-04",
          endsAt: "2026-10-04",
          submissionUrl: "",
          contactEmail: "",
          maxSlots: 4,
        },
        professor
      )
    ).resolves.toEqual({ success: true, callId: 55 });

    await expect(
      atualizarChamada(
        {
          id: chamadaPublicada.call.id,
          title: "Bolsa PIBIC revisada",
          startsAt: "2026-09-10",
          endsAt: "2026-10-10",
          submissionUrl: "",
          contactEmail: "",
        },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(obterChamada(chamadaPublicada.call.id, null)).resolves.toEqual(
      chamadaPublicada
    );
    await expect(
      listarInscricoesDaChamada(chamadaPublicada.call.id, professor)
    ).resolves.toEqual([{ id: 1, callId: 40 }]);
    await expect(
      excluirChamada(chamadaPublicada.call.id, professor)
    ).resolves.toEqual({ success: true });

    expect(repos.getCalls).toHaveBeenCalledWith(
      expect.objectContaining({ publicOnly: true, category: "bolsa" })
    );
    expect(repos.getCalls).toHaveBeenCalledWith(
      expect.objectContaining({ createdBy: professor.id })
    );
    expect(repos.updateCall).toHaveBeenCalledWith(
      chamadaPublicada.call.id,
      expect.objectContaining({
        title: "Bolsa PIBIC revisada",
        submissionUrl: null,
        contactEmail: null,
      }),
      "tx"
    );
  });

  it("protege chamadas privadas e revisa inscrições com limite de vagas", async () => {
    repos.getCallById.mockResolvedValue(chamadaPublicada);
    repos.hasExistingCallApplication.mockResolvedValue(false);
    repos.createCallApplication.mockResolvedValue(90);
    repos.getCallApplicationById.mockResolvedValue({
      application: {
        id: 90,
        callId: chamadaPublicada.call.id,
        userId: aluno.id,
      },
      call: chamadaPublicada.call,
    });
    repos.countCallApplications.mockResolvedValue(1);

    await expect(
      inscreverAlunoNaChamada({ callId: chamadaPublicada.call.id }, professor)
    ).rejects.toThrow("Apenas alunos podem manifestar interesse em chamadas.");

    await expect(
      inscreverAlunoNaChamada(
        { callId: chamadaPublicada.call.id, message: "Quero participar." },
        { ...aluno, name: "Ana Aluna" }
      )
    ).resolves.toEqual({ success: true, applicationId: 90 });

    await expect(
      revisarInscricaoChamada(
        { applicationId: 90, approved: true, note: "Perfil aderente" },
        professor
      )
    ).resolves.toEqual({ success: true });

    await expect(
      revisarInscricaoChamada(
        { applicationId: 90, approved: false, note: "Prioridade para outro edital" },
        professor
      )
    ).resolves.toEqual({ success: true });

    repos.getCallById.mockResolvedValueOnce({
      call: { ...chamadaPublicada.call, status: "rascunho" },
    });
    await expect(obterChamada(chamadaPublicada.call.id, aluno)).rejects.toThrow(
      "Esta chamada ainda não está pública."
    );

    repos.hasExistingCallApplication.mockResolvedValueOnce(true);
    await expect(
      inscreverAlunoNaChamada({ callId: chamadaPublicada.call.id }, aluno)
    ).rejects.toThrow("Você já demonstrou interesse nesta chamada.");

    expect(repos.createCallApplication).toHaveBeenCalledWith(
      expect.objectContaining({
        callId: chamadaPublicada.call.id,
        userId: aluno.id,
        status: "enviada",
      }),
      "tx"
    );
    expect(repos.updateCallApplication).toHaveBeenCalledWith(
      90,
      expect.objectContaining({
        status: "aprovada",
        reviewedBy: professor.id,
      }),
      "tx"
    );
  });

  it("controla proposta do aluno do rascunho à revisão professoral", async () => {
    repos.createStudentProject.mockResolvedValue(70);
    repos.getStudentProjectById
      .mockResolvedValueOnce(propostaAlunoRascunho)
      .mockResolvedValueOnce(propostaAlunoPendente)
      .mockResolvedValueOnce(propostaAlunoPendente)
      .mockResolvedValueOnce(propostaAlunoRascunho);
    repos.getStudentProjectsByStudent.mockResolvedValue([propostaAlunoRascunho]);
    repos.getPendingStudentProjects.mockResolvedValue([propostaAlunoPendente]);
    repos.createProject.mockResolvedValue(95);

    await expect(
      criarPropostaAluno(
        {
          title: "Sensor inteligente",
          description: "Proposta de pesquisa aplicada para laboratório.",
          thematicArea: "Tecnologia",
          tags: ["IoT", "Pesquisa"],
          suggestedMaxMembers: 4,
        },
        professor
      )
    ).rejects.toThrow("Apenas alunos podem propor projetos");

    await expect(
      criarPropostaAluno(
        {
          title: "Sensor inteligente",
          description: "Proposta de pesquisa aplicada para laboratório.",
          thematicArea: "Tecnologia",
          tags: ["IoT", "Pesquisa"],
          suggestedMaxMembers: 4,
        },
        aluno
      )
    ).resolves.toMatchObject({ success: true, studentProjectId: 70 });

    await expect(submeterPropostaAluno(70, aluno)).resolves.toMatchObject({
      success: true,
    });
    await expect(listarMinhasPropostas(aluno)).resolves.toEqual([
      propostaAlunoRascunho,
    ]);
    await expect(listarPropostasPendentesParaRevisao()).resolves.toEqual([
      propostaAlunoPendente,
    ]);

    await expect(
      revisarPropostaAluno(
        {
          studentProjectId: 70,
          approved: false,
          rejectionReason: "Detalhe melhor a metodologia.",
          becomeAdvisor: false,
          maxMembers: 4,
        },
        professor
      )
    ).resolves.toEqual({ success: true, message: "Proposta rejeitada" });

    await expect(
      revisarPropostaAluno(
        {
          studentProjectId: 70,
          approved: true,
          becomeAdvisor: true,
          maxMembers: 4,
        },
        professor
      )
    ).resolves.toEqual({
      success: true,
      message: "Proposta aprovada e projeto oficial criado. Você é o orientador!",
      linkedProjectId: 95,
    });

    await expect(excluirRascunhoPropostaAluno(70, aluno)).resolves.toEqual({
      success: true,
    });

    expect(repos.createStudentProject).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: aluno.id,
        status: "rascunho",
        tags: JSON.stringify(["IoT", "Pesquisa"]),
      }),
      "tx"
    );
    expect(repos.addProjectMember).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 95,
        userId: aluno.id,
        memberRole: "proponente",
      }),
      "tx"
    );
    expect(repos.deleteStudentProject).toHaveBeenCalledWith(70, "tx");
  });

  it("mantém administração delegada aos repositórios com auditoria", async () => {
    repos.getAllUsers.mockResolvedValue({ data: [usuarioCompleto], pagination: {} });
    repos.getProjects.mockResolvedValue({ data: [projeto.project], pagination: {} });

    await expect(listarUsuariosAdministracao()).resolves.toEqual({
      data: [usuarioCompleto],
      pagination: {},
    });
    await expect(
      alterarPapelUsuarioAdministracao(aluno.id, "professor", admin)
    ).resolves.toEqual({ success: true });
    await expect(listarProjetosAdministracao()).resolves.toEqual({
      data: [projeto.project],
      pagination: {},
    });

    expect(repos.updateUserRole).toHaveBeenCalledWith(
      aluno.id,
      "professor",
      "tx"
    );
    expect(repos.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "user",
        action: "usuario.alterou_papel",
        actorId: admin.id,
      }),
      "tx"
    );
    expect(repos.getProjects).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      includePrivate: true,
    });
  });

  it("cobre anexos e relatórios acadêmicos da fase 4", async () => {
    const anexo = {
      id: 1,
      projectId: projeto.project.id,
      title: "Plano de trabalho",
      fileName: "plano.pdf",
    };
    const relatorio = {
      id: 2,
      projectId: projeto.project.id,
      title: "Relatório parcial",
      dueDate: "2026-01-01",
      status: "pendente" as const,
      submittedBy: aluno.id,
    };

    repos.getProjectById.mockResolvedValue(projeto);
    repos.isProjectMember.mockResolvedValue(true);
    repos.getProjectAttachments.mockResolvedValue([anexo]);
    repos.getProjectAttachmentById.mockResolvedValue(anexo);
    repos.getProjectReports.mockResolvedValue([relatorio]);
    repos.getProjectReportById.mockResolvedValue(relatorio);
    repos.isProjectReviewer.mockResolvedValue(false);

    await expect(
      listarAnexosProjeto(projeto.project.id, alunoFase4)
    ).resolves.toEqual([anexo]);
    await expect(
      criarAnexoProjeto(
        {
          projectId: projeto.project.id,
          kind: "plano",
          title: "Plano de trabalho",
          fileName: "plano.pdf",
          contentType: "application/pdf",
          fileSize: 1200,
          fileData: "base64",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(baixarAnexoProjeto(anexo.id, alunoFase4)).resolves.toEqual(
      anexo
    );
    await expect(removerAnexoProjeto(anexo.id, professorFase4)).resolves.toEqual({
      success: true,
    });

    await expect(
      listarRelatoriosProjeto(projeto.project.id, alunoFase4)
    ).resolves.toEqual([expect.objectContaining({ status: "atrasado" })]);
    await expect(
      criarRelatorioProjeto(
        {
          projectId: projeto.project.id,
          kind: "parcial",
          title: "Relatório parcial",
          dueDate: "2026-12-01",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(
      enviarRelatorioProjeto(
        { id: relatorio.id, content: "Resultados iniciais consolidados." },
        alunoFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(
      avaliarRelatorioProjeto(
        {
          id: relatorio.id,
          status: "revisao",
          reviewNote: "Inclua evidências da coleta.",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });

    expect(repos.createProjectAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "plano",
        uploadedBy: professor.id,
      }),
      "tx"
    );
    expect(repos.updateProjectReport).toHaveBeenCalledWith(
      relatorio.id,
      expect.objectContaining({
        status: "enviado",
        submittedBy: aluno.id,
      }),
      "tx"
    );
    expect(repos.createReviewComment).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "report",
        visibility: "aluno",
      }),
      "tx"
    );
  });

  it("cobre descoberta, convites, comentários, avaliadores e grupos da fase 4", async () => {
    const convite = {
      invitation: {
        id: 5,
        projectId: projeto.project.id,
        invitedBy: professor.id,
        invitedUserId: aluno.id,
        invitedEmail: alunoFase4.email,
        status: "pendente",
      },
      project: projeto.project,
    };

    repos.getProjectById.mockResolvedValue(projeto);
    repos.getProjectMatchesForUser.mockReturnValue([{ projectId: projeto.project.id }]);
    repos.searchProjectsAdvanced.mockResolvedValue({ data: [projeto], pagination: {} });
    repos.getPublicResearchers.mockResolvedValue([
      { user: usuarioCompleto, projectCount: 2 },
    ]);
    repos.getPublicResearcherProfile.mockResolvedValue({
      user: usuarioCompleto,
      skills: [{ name: "React" }],
      projects: [projeto.project],
      groups: [{ name: "LMPP" }],
    });
    repos.getUserByEmail.mockResolvedValue(usuarioCompleto);
    repos.getProjectInvitations.mockResolvedValue([convite]);
    repos.getUserProjectInvitations.mockReturnValue([convite]);
    repos.getProjectInvitationById.mockResolvedValue(convite);
    repos.isProjectMember.mockResolvedValue(false);
    repos.countProjectMembers.mockResolvedValue(1);
    repos.getReviewComments.mockReturnValue([{ id: 1, message: "Parecer" }]);
    repos.getUserById.mockResolvedValue({
      ...usuarioCompleto,
      id: professor.id,
      role: "professor" as const,
    });
    repos.getProjectReviewers.mockResolvedValue([{ reviewerId: professor.id }]);
    repos.createResearchGroup.mockResolvedValue(8);
    repos.getResearchGroups.mockReturnValue([{ id: 8, name: "LMPP" }]);

    await expect(listarCompatibilidades(alunoFase4)).toEqual([
      { projectId: projeto.project.id },
    ]);
    await expect(buscarProjetosAvancado({ limit: 10 }, professorFase4)).resolves.toEqual({
      data: [projeto],
      pagination: {},
    });
    await expect(listarPesquisadoresPublicos("ana")).resolves.toEqual([
      expect.objectContaining({ projectCount: 2 }),
    ]);
    await expect(obterPesquisadorPublico(aluno.id)).resolves.toMatchObject({
      projects: [projeto.project],
      groups: [{ name: "LMPP" }],
    });

    await expect(
      convidarAlunoParaProjeto(
        {
          projectId: projeto.project.id,
          email: alunoFase4.email,
          message: "Venha compor a equipe.",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(
      listarConvitesProjeto(projeto.project.id, professorFase4)
    ).resolves.toEqual([convite]);
    await expect(listarMeusConvites(alunoFase4)).toEqual([convite]);
    await expect(
      responderConviteProjeto({ id: convite.invitation.id, accept: true }, alunoFase4)
    ).resolves.toEqual({ success: true });

    await expect(
      adicionarComentarioRevisao(
        {
          entity: "project",
          entityId: projeto.project.id,
          visibility: "interna",
          message: "Parecer interno.",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(
      listarComentariosRevisao(
        { entity: "project", entityId: projeto.project.id },
        professorFase4
      )
    ).resolves.toEqual([{ id: 1, message: "Parecer" }]);

    await expect(
      atribuirAvaliadorProjeto(
        { projectId: projeto.project.id, reviewerId: professor.id },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(
      listarAvaliadoresProjeto(projeto.project.id, professorFase4)
    ).resolves.toEqual([{ reviewerId: professor.id }]);
    await expect(
      criarGrupoPesquisa(
        {
          name: "LMPP",
          description: "Laboratório de pesquisa aplicada.",
          lineName: "Gestão de PD&I",
          thematicArea: "Tecnologia",
          lineDescription: "Projetos acadêmicos e inovação.",
        },
        professorFase4
      )
    ).resolves.toEqual({ success: true });
    await expect(listarGruposPesquisa()).toEqual([{ id: 8, name: "LMPP" }]);

    expect(repos.createProjectInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: projeto.project.id,
        invitedUserId: aluno.id,
        status: "pendente",
      }),
      "tx"
    );
    expect(repos.updateProjectInvitation).toHaveBeenCalledWith(
      convite.invitation.id,
      expect.objectContaining({ status: "aceito", invitedUserId: aluno.id }),
      "tx"
    );
    expect(repos.assignProjectReviewer).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: projeto.project.id,
        reviewerId: professor.id,
      }),
      "tx"
    );
    expect(repos.createResearchLine).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 8, name: "Gestão de PD&I" }),
      "tx"
    );
  });

  it("gera painéis, exportações, certificados, digest e recuperação de senha", async () => {
    repos.getCoordinationOverview.mockResolvedValue({ totalProjects: 12 });
    repos.getActivityFeed.mockResolvedValue([{ action: "projeto.aprovado" }]);
    repos.searchProjectsAdvanced.mockResolvedValue({
      data: [
        {
          project: {
            ...projeto.project,
            thematicArea: "Tecnologia",
            startDate: "2026-09-04",
            endDate: null,
          },
          owner: { name: "Profa. Maria" },
          memberCount: 3,
        },
      ],
      pagination: {},
    });
    repos.getProjectById.mockResolvedValue({
      project: {
        ...projeto.project,
        thematicArea: "Tecnologia",
        startDate: "2026-09-04",
        endDate: null,
      },
      owner: { name: "Profa. Maria" },
    });
    repos.isProjectMember.mockResolvedValue(true);
    repos.getWeeklyDigestData.mockReturnValue({ projects: 2, tasks: 1 });
    repos.getLatestEmailOutboxFor.mockResolvedValue({ toEmail: alunoFase4.email });
    repos.getUserByEmail.mockResolvedValue(usuarioCompleto);
    repos.getPasswordResetTokenByHash.mockResolvedValue({
      id: 9,
      userId: aluno.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    await expect(obterPainelCoordenacao(professorFase4)).resolves.toEqual({
      overview: { totalProjects: 12 },
      feed: [{ action: "projeto.aprovado" }],
    });

    const csv = await exportarProjetosCsv(professorFase4);
    expect(csv.fileName).toBe("nexus-projetos.csv");
    expect(csv.data).toContain('"Projeto testado"');

    const pdf = await exportarProjetosPdf(professorFase4);
    expect(pdf.contentType).toBe("application/pdf");
    expect(pdf.base64.length).toBeGreaterThan(20);

    const certificado = await gerarCertificadoProjeto(
      projeto.project.id,
      alunoFase4
    );
    expect(certificado.fileName).toBe("certificado-projeto-10.pdf");

    await expect(gerarPreviaDigest(alunoFase4)).toEqual({ projects: 2, tasks: 1 });
    await expect(atualizarPreferenciaDigest(true, alunoFase4)).resolves.toEqual({
      success: true,
    });
    await expect(
      obterUltimoEmailRecuperacao(alunoFase4.email, professorFase4)
    ).resolves.toEqual({ toEmail: alunoFase4.email });

    await expect(
      solicitarRecuperacaoSenha(" ALUNO@FATEC.SP.GOV.BR ")
    ).resolves.toMatchObject({ success: true });
    await expect(
      redefinirSenha("token-valido", "NovaSenhaForte1!")
    ).resolves.toEqual({ success: true });

    expect(repos.createPasswordResetToken).toHaveBeenCalledWith(
      expect.objectContaining({ userId: aluno.id }),
      "tx"
    );
    expect(repos.createEmailOutbox).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: "aluno@fatec.sp.gov.br",
        subject: "Recuperação de senha - Nexus Academic",
      }),
      "tx"
    );
    expect(repos.updateUser).toHaveBeenCalledWith(
      aluno.id,
      expect.objectContaining({
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
      "tx"
    );
    expect(repos.markPasswordResetTokenUsed).toHaveBeenCalledWith(9, "tx");
  });
});
