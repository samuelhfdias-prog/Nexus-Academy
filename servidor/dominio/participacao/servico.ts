import { TRPCError } from "@trpc/server";
import type { UserRole } from "../../../compartilhado/tipos/projetos";
import { assertCanEditProject, canEditProject } from "../../_core/policy";
import {
  addProjectMember,
  countProjectMembers,
  createAuditLog,
  createNotification,
  createParticipationRequest,
  deleteParticipationRequest,
  getAllPendingRequests,
  getParticipationRequestById,
  getParticipationRequests,
  getProjectById,
  getProjectMembers,
  getUserParticipationRequests,
  hasExistingRequest,
  isProjectMember,
  updateParticipationRequest,
  withTransaction,
} from "../../repositorios";

type UsuarioParticipacao = {
  id: number;
  role: UserRole;
};

async function exigirProjetoComVaga(
  projectId: number,
  maxMembers: number | null,
  executor?: Parameters<typeof countProjectMembers>[1]
) {
  const limit = maxMembers ?? 10;
  const memberCount = await countProjectMembers(projectId, executor);

  if (memberCount >= limit) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Este projeto já atingiu o limite de participantes.",
    });
  }
}

export async function criarSolicitacaoParticipacao(
  input: { projectId: number; message?: string | undefined },
  usuario: UsuarioParticipacao
) {
  const project = await getProjectById(input.projectId);
  if (!project) throw new TRPCError({ code: "NOT_FOUND" });

  if (project.project.ownerId === usuario.id) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Você já é responsável por este projeto.",
    });
  }

  if (!project.project.isPublic || project.project.status === "em_pausa") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Este projeto não aceita novas solicitações no momento.",
    });
  }

  if (project.project.approvalStatus !== "aprovado") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Este projeto ainda não está aprovado para receber solicitações.",
    });
  }

  const alreadyMember = await isProjectMember(input.projectId, usuario.id);
  if (alreadyMember) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Você já é membro deste projeto",
    });
  }

  const hasRequest = await hasExistingRequest(input.projectId, usuario.id);
  if (hasRequest) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Você já tem uma solicitação pendente",
    });
  }

  const members = await getProjectMembers(input.projectId);
  const maxMembers = project.project.maxMembers ?? 10;
  if (members.length >= maxMembers) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Este projeto já atingiu o limite de participantes.",
    });
  }

  await createParticipationRequest({
    projectId: input.projectId,
    userId: usuario.id,
    message: input.message,
  });

  return { success: true };
}

export async function listarSolicitacoesDoProjeto(
  projectId: number,
  usuario: UsuarioParticipacao
) {
  const project = await getProjectById(projectId);
  if (!project) throw new TRPCError({ code: "NOT_FOUND" });
  assertCanEditProject(usuario, project.project);
  return getParticipationRequests(projectId);
}

export async function listarMinhasSolicitacoes(userId: number) {
  return getUserParticipationRequests(userId);
}

export async function listarSolicitacoesPendentesAdministracao() {
  return getAllPendingRequests();
}

export async function revisarSolicitacaoParticipacao(
  input: {
    id: number;
    status: "aprovado" | "rejeitado";
    projectId: number;
    reason?: string | undefined;
  },
  usuario: UsuarioParticipacao
) {
  const project = await getProjectById(input.projectId);
  if (!project) throw new TRPCError({ code: "NOT_FOUND" });
  assertCanEditProject(usuario, project.project);

  const request = await getParticipationRequestById(input.id);
  if (!request || request.request.projectId !== input.projectId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Solicitação não encontrada",
    });
  }

  await withTransaction(async tx => {
    if (input.status === "aprovado") {
      await exigirProjetoComVaga(input.projectId, project.project.maxMembers, tx);
    }

    await updateParticipationRequest(input.id, input.status, usuario.id, tx);

    if (input.status === "aprovado") {
      await addProjectMember(
        { projectId: input.projectId, userId: request.request.userId },
        tx
      );
      await createNotification(
        {
          userId: request.request.userId,
          title: "Solicitação Aprovada",
          message: `Sua solicitação para participar do projeto "${project.project.title}" foi aprovada!`,
        },
        tx
      );
      await createAuditLog(
        {
          entity: "participation_request",
          entityId: input.id,
          action: "solicitacao.aprovada",
          actorId: usuario.id,
          payload: JSON.stringify({ projectId: input.projectId }),
        },
        tx
      );
    } else {
      await createNotification(
        {
          userId: request.request.userId,
          title: "Solicitação Rejeitada",
          message:
            `Sua solicitação para participar do projeto "${project.project.title}" foi rejeitada.` +
            (input.reason ? ` Motivo: ${input.reason}` : ""),
        },
        tx
      );
      await createAuditLog(
        {
          entity: "participation_request",
          entityId: input.id,
          action: "solicitacao.rejeitada",
          actorId: usuario.id,
          payload: JSON.stringify({
            projectId: input.projectId,
            reason: input.reason ?? null,
          }),
        },
        tx
      );
    }
  });

  return { success: true };
}

export async function excluirSolicitacaoParticipacao(
  id: number,
  usuario: UsuarioParticipacao
) {
  const request = await getParticipationRequestById(id);
  if (!request) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Solicitação não encontrada",
    });
  }

  if (
    request.request.userId !== usuario.id &&
    !canEditProject(usuario, request.project)
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não tem permissão para remover esta solicitação.",
    });
  }

  await withTransaction(async tx => {
    await deleteParticipationRequest(id, tx);
    await createAuditLog(
      {
        entity: "participation_request",
        entityId: id,
        action: "solicitacao.excluida",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true };
}
