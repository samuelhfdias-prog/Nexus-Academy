import { TRPCError } from "@trpc/server";
import { createHash, randomBytes } from "node:crypto";
import { toPublicUser } from "../../../compartilhado/dto/user";
import type {
  AdvancedProjectSearchInput,
  CreateAttachmentInput,
  CreateReportInput,
  ReviewReportInput,
  SubmitReportInput,
} from "../../../compartilhado/esquemas/fase4";
import type { UserRole } from "../../../compartilhado/tipos/projetos";
import {
  canEditProject,
  canReadProject,
  isProfessorOrAdmin,
} from "../../_core/policy";
import { hashPassword, validatePasswordStrength } from "../../auth-local";
import {
  addProjectMember,
  assignProjectReviewer,
  countProjectMembers,
  createAuditLog,
  createEmailOutbox,
  createPasswordResetToken,
  createProjectAttachment,
  createProjectInvitation,
  createProjectReport,
  createResearchGroup,
  createResearchLine,
  createReviewComment,
  createNotification,
  deleteProjectAttachment,
  getActivityFeed,
  getCoordinationOverview,
  getLatestEmailOutboxFor,
  getPasswordResetTokenByHash,
  getProjectAttachmentById,
  getProjectAttachments,
  getProjectById,
  getProjectInvitationById,
  getProjectInvitations,
  getProjectMatchesForUser,
  getProjectReportById,
  getProjectReports,
  getProjectReviewers,
  getPublicResearcherProfile,
  getPublicResearchers,
  getResearchGroups,
  getReviewComments,
  getUserByEmail,
  getUserById,
  getUserProjectInvitations,
  getWeeklyDigestData,
  isProjectMember,
  isProjectReviewer,
  markPasswordResetTokenUsed,
  searchProjectsAdvanced,
  updateProjectInvitation,
  updateProjectReport,
  updateUser,
  withTransaction,
} from "../../repositorios";

type UsuarioFase4 = {
  id: number;
  role: UserRole;
  email: string | null;
  name: string | null;
};

async function obterProjetoOuFalhar(projectId: number) {
  const project = await getProjectById(projectId);
  if (!project) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Projeto não encontrado." });
  }

  return project;
}

async function podeLerProjeto(projectId: number, usuario: UsuarioFase4) {
  const project = await obterProjetoOuFalhar(projectId);
  const isMember = await isProjectMember(projectId, usuario.id);
  if (!canReadProject(usuario, project.project, isMember ? [usuario.id] : [])) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não tem permissão para ver este projeto.",
    });
  }

  return { project, isMember };
}

async function garantirGestorProjeto(projectId: number, usuario: UsuarioFase4) {
  const project = await obterProjetoOuFalhar(projectId);
  if (!canEditProject(usuario, project.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas o responsável pelo projeto ou administrador pode alterar este bloco.",
    });
  }

  return project;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function escapeCsv(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function removePdfUnsafe(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[\\()]/g, "\\$&");
}

function buildSimplePdf(title: string, lines: string[]) {
  const safeLines = [title, "", ...lines]
    .slice(0, 34)
    .map(line => removePdfUnsafe(line).slice(0, 92));
  const textCommands = safeLines
    .map((line, index) =>
      index === 0 ? `(${line}) Tj` : `0 -18 Td (${line}) Tj`
    )
    .join("\n");
  const stream = `BT
/F1 12 Tf
50 790 Td
${textCommands}
ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "utf8")} >>
stream
${stream}
endstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref
0 ${objects.length + 1}
0000000000 65535 f 
`;
  offsets.slice(1).forEach(offset => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF`;

  return Buffer.from(pdf, "utf8").toString("base64");
}

function toPublicResearcherUser(user: Parameters<typeof toPublicUser>[0]) {
  const publicUser = toPublicUser(user);
  return {
    id: publicUser.id,
    name: publicUser.name,
    email: publicUser.email,
    role: publicUser.role,
    bio: publicUser.bio,
    avatarUrl: publicUser.avatarUrl,
    institution: publicUser.institution,
    course: publicUser.course,
    orcid: publicUser.orcid,
    lattesUrl: publicUser.lattesUrl,
    researchGateUrl: publicUser.researchGateUrl,
  };
}

export async function listarAnexosProjeto(projectId: number, usuario: UsuarioFase4) {
  await podeLerProjeto(projectId, usuario);
  return getProjectAttachments(projectId);
}

export async function criarAnexoProjeto(
  input: CreateAttachmentInput,
  usuario: UsuarioFase4
) {
  const { project, isMember } = await podeLerProjeto(input.projectId, usuario);
  const canManage = canEditProject(usuario, project.project);

  if (!canManage && !isMember) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  if (input.kind === "plano" && !canManage) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Plano do projeto é um documento administrativo.",
    });
  }

  await withTransaction(async tx => {
    await createProjectAttachment(
      {
        projectId: input.projectId,
        uploadedBy: usuario.id,
        kind: input.kind,
        title: input.title,
        fileName: input.fileName,
        contentType: input.contentType,
        fileSize: input.fileSize,
        fileData: input.fileData,
      },
      tx
    );
    await createAuditLog(
      {
        entity: "project",
        entityId: input.projectId,
        action: "fase4.anexo.criado",
        actorId: usuario.id,
        payload: JSON.stringify({ kind: input.kind, title: input.title }),
      },
      tx
    );
  });

  return { success: true };
}

export async function baixarAnexoProjeto(id: number, usuario: UsuarioFase4) {
  const attachment = await getProjectAttachmentById(id);
  if (!attachment) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Anexo não encontrado." });
  }
  await podeLerProjeto(attachment.projectId, usuario);
  return attachment;
}

export async function removerAnexoProjeto(id: number, usuario: UsuarioFase4) {
  const attachment = await getProjectAttachmentById(id);
  if (!attachment) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Anexo não encontrado." });
  }
  const project = await garantirGestorProjeto(attachment.projectId, usuario);
  await withTransaction(async tx => {
    await deleteProjectAttachment(id, tx);
    await createAuditLog(
      {
        entity: "project",
        entityId: project.project.id,
        action: "fase4.anexo.removido",
        actorId: usuario.id,
        payload: JSON.stringify({ attachmentId: id }),
      },
      tx
    );
  });
  return { success: true };
}

export async function listarRelatoriosProjeto(projectId: number, usuario: UsuarioFase4) {
  await podeLerProjeto(projectId, usuario);
  const reports = await getProjectReports(projectId);
  const today = new Date().toISOString().slice(0, 10);
  return reports.map(report => ({
    ...report,
    status:
      report.status === "pendente" && report.dueDate < today
        ? ("atrasado" as const)
        : report.status,
  }));
}

export async function criarRelatorioProjeto(
  input: CreateReportInput,
  usuario: UsuarioFase4
) {
  await garantirGestorProjeto(input.projectId, usuario);
  await withTransaction(async tx => {
    await createProjectReport(
      {
        projectId: input.projectId,
        kind: input.kind,
        title: input.title,
        dueDate: input.dueDate,
        status: "pendente",
      },
      tx
    );
    await createAuditLog(
      {
        entity: "project",
        entityId: input.projectId,
        action: "fase4.relatorio.planejado",
        actorId: usuario.id,
        payload: JSON.stringify({ kind: input.kind, dueDate: input.dueDate }),
      },
      tx
    );
  });
  return { success: true };
}

export async function enviarRelatorioProjeto(
  input: SubmitReportInput,
  usuario: UsuarioFase4
) {
  const report = await getProjectReportById(input.id);
  if (!report) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Relatório não encontrado." });
  }
  const { project, isMember } = await podeLerProjeto(report.projectId, usuario);
  const canManage = canEditProject(usuario, project.project);
  if (!canManage && !isMember) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  await withTransaction(async tx => {
    await updateProjectReport(
      report.id,
      {
        content: input.content,
        status: "enviado",
        submittedBy: usuario.id,
        submittedAt: new Date().toISOString(),
      },
      tx
    );
    if (project.project.ownerId !== usuario.id) {
      await createNotification(
        {
          userId: project.project.ownerId,
          title: "Relatório enviado",
          message: `O relatório "${report.title}" foi enviado no projeto "${project.project.title}".`,
        },
        tx
      );
    }
    await createAuditLog(
      {
        entity: "report",
        entityId: report.id,
        action: "fase4.relatorio.enviado",
        actorId: usuario.id,
        payload: JSON.stringify({ projectId: report.projectId }),
      },
      tx
    );
  });

  return { success: true };
}

export async function avaliarRelatorioProjeto(
  input: ReviewReportInput,
  usuario: UsuarioFase4
) {
  const report = await getProjectReportById(input.id);
  if (!report) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Relatório não encontrado." });
  }
  const project = await obterProjetoOuFalhar(report.projectId);
  const reviewer = await isProjectReviewer(report.projectId, usuario.id);
  if (!canEditProject(usuario, project.project) && !reviewer) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas responsável, admin ou avaliador designado pode emitir parecer.",
    });
  }

  await withTransaction(async tx => {
    await updateProjectReport(
      report.id,
      {
        status: input.status,
        reviewNote: input.reviewNote,
        reviewedBy: usuario.id,
        reviewedAt: new Date().toISOString(),
      },
      tx
    );
    if (report.submittedBy && report.submittedBy !== usuario.id) {
      await createNotification(
        {
          userId: report.submittedBy,
          title: "Parecer do relatório",
          message: `O relatório "${report.title}" recebeu parecer: ${input.status === "aprovado" ? "aprovado" : "ajustes solicitados"}.`,
        },
        tx
      );
    }
    await createReviewComment(
      {
        entity: "report",
        entityId: report.id,
        authorId: usuario.id,
        visibility: "aluno",
        message: input.reviewNote,
      },
      tx
    );
    await createAuditLog(
      {
        entity: "report",
        entityId: report.id,
        action: "fase4.relatorio.avaliado",
        actorId: usuario.id,
        payload: JSON.stringify({ status: input.status }),
      },
      tx
    );
  });

  return { success: true };
}

export async function solicitarRecuperacaoSenha(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await getUserByEmail(normalizedEmail);
  if (!user || !user.email) {
    return { success: true };
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 45).toISOString();
  const resetUrl = `/redefinir-senha?token=${encodeURIComponent(token)}`;

  await withTransaction(async tx => {
    await createPasswordResetToken(
      {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt,
      },
      tx
    );
    await createEmailOutbox(
      {
        toEmail: normalizedEmail,
        subject: "Recuperação de senha - Nexus Academic",
        body: `Olá, ${user.name ?? "pesquisador"}. Use este link para redefinir sua senha: ${resetUrl}. O link expira em 45 minutos.`,
        status: "pendente",
      },
      tx
    );
  });

  return {
    success: true,
    previewToken: process.env.NODE_ENV === "production" ? undefined : token,
  };
}

export async function redefinirSenha(token: string, password: string) {
  const validation = validatePasswordStrength(password);
  if (!validation.isValid) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: validation.errors[0] ?? "Senha não atende aos requisitos.",
    });
  }

  const storedToken = await getPasswordResetTokenByHash(hashToken(token));
  if (
    !storedToken ||
    storedToken.usedAt ||
    new Date(storedToken.expiresAt).getTime() < Date.now()
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Link de recuperação inválido ou expirado.",
    });
  }

  await withTransaction(async tx => {
    await updateUser(
      storedToken.userId,
      {
        passwordHash: await hashPassword(password),
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
      },
      tx
    );
    await markPasswordResetTokenUsed(storedToken.id, tx);
    await createAuditLog(
      {
        entity: "user",
        entityId: storedToken.userId,
        action: "fase4.senha.redefinida",
        actorId: storedToken.userId,
        payload: JSON.stringify({ via: "email" }),
      },
      tx
    );
  });

  return { success: true };
}

export function listarCompatibilidades(usuario: UsuarioFase4) {
  return getProjectMatchesForUser(usuario.id);
}

export async function buscarProjetosAvancado(
  input: AdvancedProjectSearchInput,
  usuario?: UsuarioFase4 | null
) {
  return searchProjectsAdvanced({
    ...input,
    includePrivate: isProfessorOrAdmin(usuario),
  });
}

export async function listarPesquisadoresPublicos(search?: string | undefined) {
  const rows = await getPublicResearchers(search);
  return rows.map(row => ({
    user: toPublicResearcherUser(row.user),
    projectCount: Number(row.projectCount ?? 0),
  }));
}

export async function obterPesquisadorPublico(id: number) {
  const profile = await getPublicResearcherProfile(id);
  if (!profile) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Pesquisador não encontrado ou perfil não publicado.",
    });
  }

  return {
    user: toPublicResearcherUser(profile.user),
    skills: profile.skills,
    projects: profile.projects,
    groups: profile.groups,
  };
}

export async function convidarAlunoParaProjeto(
  input: { projectId: number; email: string; message?: string | undefined },
  usuario: UsuarioFase4
) {
  const project = await garantirGestorProjeto(input.projectId, usuario);
  const invitedUser = await getUserByEmail(input.email);
  await withTransaction(async tx => {
    await createProjectInvitation(
      {
        projectId: input.projectId,
        invitedBy: usuario.id,
        invitedUserId: invitedUser?.id,
        invitedEmail: input.email,
        message: input.message,
        status: "pendente",
      },
      tx
    );
    await createEmailOutbox(
      {
        toEmail: input.email.trim().toLowerCase(),
        subject: `Convite para participar de ${project.project.title}`,
        body: `${usuario.name ?? "Professor"} convidou você para participar do projeto "${project.project.title}".`,
        status: "pendente",
      },
      tx
    );
    if (invitedUser) {
      await createNotification(
        {
          userId: invitedUser.id,
          title: "Convite de projeto",
          message: `Você recebeu um convite para participar de "${project.project.title}".`,
        },
        tx
      );
    }
    await createAuditLog(
      {
        entity: "project",
        entityId: input.projectId,
        action: "fase4.convite.enviado",
        actorId: usuario.id,
        payload: JSON.stringify({ email: input.email }),
      },
      tx
    );
  });

  return { success: true };
}

export async function listarConvitesProjeto(projectId: number, usuario: UsuarioFase4) {
  await garantirGestorProjeto(projectId, usuario);
  return getProjectInvitations(projectId);
}

export function listarMeusConvites(usuario: UsuarioFase4) {
  return getUserProjectInvitations(usuario.id, usuario.email);
}

export async function responderConviteProjeto(
  input: { id: number; accept: boolean },
  usuario: UsuarioFase4
) {
  const invitation = await getProjectInvitationById(input.id);
  if (!invitation) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Convite não encontrado." });
  }
  const emailMatches =
    usuario.email &&
    invitation.invitation.invitedEmail.toLowerCase() === usuario.email.toLowerCase();
  if (invitation.invitation.invitedUserId !== usuario.id && !emailMatches) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  if (invitation.invitation.status !== "pendente") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Este convite já foi respondido.",
    });
  }

  await withTransaction(async tx => {
    await updateProjectInvitation(
      input.id,
      {
        status: input.accept ? "aceito" : "recusado",
        respondedAt: new Date().toISOString(),
        invitedUserId: usuario.id,
      },
      tx
    );

    if (input.accept) {
      const alreadyMember = await isProjectMember(invitation.project.id, usuario.id, tx);
      const memberCount = await countProjectMembers(invitation.project.id, tx);
      if (!alreadyMember) {
        if (memberCount >= Number(invitation.project.maxMembers ?? 10)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "O projeto atingiu o limite de participantes.",
          });
        }
        await addProjectMember(
          {
            projectId: invitation.project.id,
            userId: usuario.id,
            memberRole: "membro",
          },
          tx
        );
      }
    }

    await createNotification(
      {
        userId: invitation.invitation.invitedBy,
        title: "Convite respondido",
        message: `${usuario.name ?? "Aluno"} ${input.accept ? "aceitou" : "recusou"} o convite para "${invitation.project.title}".`,
      },
      tx
    );
    await createAuditLog(
      {
        entity: "project",
        entityId: invitation.project.id,
        action: input.accept ? "fase4.convite.aceito" : "fase4.convite.recusado",
        actorId: usuario.id,
        payload: JSON.stringify({ invitationId: input.id }),
      },
      tx
    );
  });

  return { success: true };
}

export async function adicionarComentarioRevisao(
  input: {
    entity: "project" | "student_project" | "report" | "call_application";
    entityId: number;
    visibility: "interna" | "aluno";
    message: string;
  },
  usuario: UsuarioFase4
) {
  if (input.visibility === "interna" && !isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  await createReviewComment({
    entity: input.entity,
    entityId: input.entityId,
    visibility: input.visibility,
    message: input.message,
    authorId: usuario.id,
  });
  return { success: true };
}

export async function listarComentariosRevisao(
  input: {
    entity: "project" | "student_project" | "report" | "call_application";
    entityId: number;
  },
  usuario: UsuarioFase4
) {
  return getReviewComments(input.entity, input.entityId, isProfessorOrAdmin(usuario));
}

export async function atribuirAvaliadorProjeto(
  input: { projectId: number; reviewerId: number },
  usuario: UsuarioFase4
) {
  await garantirGestorProjeto(input.projectId, usuario);
  const reviewer = await getUserById(input.reviewerId);
  if (!reviewer || !isProfessorOrAdmin(reviewer)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "O avaliador precisa ser professor ou administrador.",
    });
  }

  await withTransaction(async tx => {
    await assignProjectReviewer(
      {
        projectId: input.projectId,
        reviewerId: input.reviewerId,
        assignedBy: usuario.id,
        status: "ativo",
      },
      tx
    );
    await createNotification(
      {
        userId: input.reviewerId,
        title: "Avaliação atribuída",
        message: "Você foi indicado como avaliador de um projeto.",
      },
      tx
    );
  });

  return { success: true };
}

export async function listarAvaliadoresProjeto(
  projectId: number,
  usuario: UsuarioFase4
) {
  await garantirGestorProjeto(projectId, usuario);
  return getProjectReviewers(projectId);
}

export async function criarGrupoPesquisa(
  input: {
    name: string;
    description?: string | undefined;
    coordinatorId?: number | undefined;
    lineName: string;
    thematicArea: string;
    lineDescription?: string | undefined;
  },
  usuario: UsuarioFase4
) {
  if (!isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  await withTransaction(async tx => {
    const groupId = await createResearchGroup(
      {
        name: input.name,
        description: input.description,
        coordinatorId: input.coordinatorId ?? usuario.id,
      },
      tx
    );
    await createResearchLine(
      {
        groupId,
        name: input.lineName,
        thematicArea: input.thematicArea,
        description: input.lineDescription,
      },
      tx
    );
    await createAuditLog(
      {
        entity: "research_group",
        entityId: groupId,
        action: "fase4.grupo.criado",
        actorId: usuario.id,
        payload: JSON.stringify({ lineName: input.lineName }),
      },
      tx
    );
  });

  return { success: true };
}

export function listarGruposPesquisa() {
  return getResearchGroups();
}

export async function obterPainelCoordenacao(usuario: UsuarioFase4) {
  if (!isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  const [overview, feed] = await Promise.all([
    getCoordinationOverview(),
    getActivityFeed(18),
  ]);
  return { overview, feed };
}

export async function exportarProjetosCsv(usuario: UsuarioFase4) {
  if (!isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  const result = await searchProjectsAdvanced({ includePrivate: true, limit: 200 });
  const header = [
    "id",
    "titulo",
    "area",
    "status",
    "aprovacao",
    "responsavel",
    "membros",
    "inicio",
    "fim",
  ];
  const rows = result.data.map(row => [
    row.project.id,
    row.project.title,
    row.project.thematicArea,
    row.project.status,
    row.project.approvalStatus,
    row.owner?.name ?? "",
    row.memberCount ?? 0,
    row.project.startDate,
    row.project.endDate ?? "",
  ]);

  return {
    fileName: "nexus-projetos.csv",
    contentType: "text/csv;charset=utf-8",
    data: [header, ...rows].map(row => row.map(escapeCsv).join(",")).join("\n"),
  };
}

export async function exportarProjetosPdf(usuario: UsuarioFase4) {
  if (!isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  const result = await searchProjectsAdvanced({ includePrivate: true, limit: 24 });
  const lines = result.data.map(
    row =>
      `${row.project.id} - ${row.project.title} | ${row.project.thematicArea} | ${row.project.status}`
  );
  return {
    fileName: "nexus-projetos.pdf",
    contentType: "application/pdf",
    base64: buildSimplePdf("Relatorio de projetos - Nexus Academic", lines),
  };
}

export async function gerarCertificadoProjeto(
  projectId: number,
  usuario: UsuarioFase4
) {
  const { project, isMember } = await podeLerProjeto(projectId, usuario);
  if (!isMember && project.project.ownerId !== usuario.id) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Certificado disponível apenas para integrantes do projeto.",
    });
  }
  const lines = [
    `Certificamos que ${usuario.name ?? "participante"} integrou o projeto ${project.project.title}.`,
    `Area: ${project.project.thematicArea}`,
    `Responsavel: ${project.owner?.name ?? "Nao informado"}`,
    `Periodo: ${project.project.startDate} a ${project.project.endDate ?? "em andamento"}`,
    `Emitido em: ${new Date().toLocaleDateString("pt-BR")}`,
  ];
  return {
    fileName: `certificado-projeto-${projectId}.pdf`,
    contentType: "application/pdf",
    base64: buildSimplePdf("Certificado de participacao", lines),
  };
}

export function gerarPreviaDigest(usuario: UsuarioFase4) {
  return getWeeklyDigestData(usuario.id);
}

export async function atualizarPreferenciaDigest(
  enabled: boolean,
  usuario: UsuarioFase4
) {
  await updateUser(usuario.id, { weeklyDigestEnabled: enabled });
  return { success: true };
}

export async function obterUltimoEmailRecuperacao(email: string, usuario: UsuarioFase4) {
  if (!isProfessorOrAdmin(usuario)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  return getLatestEmailOutboxFor(email);
}
