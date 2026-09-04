import { TRPCError } from "@trpc/server";
import type { ApprovalStatus } from "../../../compartilhado/tipos/projetos";
import { assertCanEditProject, canReadProject } from "../../_core/policy";
import {
  addProjectMember,
  addProjectSkill,
  addTimelineEvent,
  countProjectMembers,
  createAuditLog,
  createNotification,
  createProject,
  deleteProject,
  getProjects,
  getProjectById,
  getProjectMembers,
  getProjectSkills,
  getProjectTimeline,
  getUserProjects,
  isProjectMember,
  removeProjectMember,
  removeProjectSkill,
  updateProject,
  withTransaction,
} from "../../repositorios";

type UsuarioProjeto = {
  id: number;
  role: "aluno" | "professor" | "admin";
};

type UsuarioProjetoOpcional = UsuarioProjeto | null | undefined;

export type ListarProjetosInput = NonNullable<Parameters<typeof getProjects>[0]>;

export type CriarProjetoInput = {
  title: string;
  description: string;
  thematicArea: string;
  status: "ativo" | "concluido" | "em_pausa";
  startDate: string;
  endDate?: string | undefined;
  maxMembers: number;
  isPublic: boolean;
  tags?: string | undefined;
  skillIds?: number[] | undefined;
};

export type AtualizarProjetoInput = {
  id: number;
  title?: string | undefined;
  description?: string | undefined;
  thematicArea?: string | undefined;
  status?: "ativo" | "concluido" | "em_pausa" | undefined;
  endDate?: string | undefined;
  maxMembers?: number | undefined;
  isPublic?: boolean | undefined;
  tags?: string | undefined;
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

function exigirProjetoEncontrado<T>(projeto: T | null | undefined): T {
  if (!projeto) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Projeto não encontrado",
    });
  }

  return projeto;
}

function exigirStatusProjeto(
  statusAtual: ApprovalStatus,
  statusEsperado: ApprovalStatus,
  mensagem: string
) {
  if (statusAtual !== statusEsperado) {
    throw new TRPCError({
      code: "CONFLICT",
      message: mensagem,
    });
  }
}

export async function submeterProjetoParaAprovacao(
  projectId: number,
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));
  assertCanEditProject(usuario, project.project);

  exigirStatusProjeto(
    project.project.approvalStatus,
    "rascunho",
    `Projeto já foi ${project.project.approvalStatus}`
  );

  await withTransaction(async tx => {
    await updateProject(
      projectId,
      {
        approvalStatus: "pendente_aprovacao",
        submittedAt: new Date().toISOString(),
      },
      tx
    );
    await createAuditLog(
      {
        entity: "project",
        entityId: projectId,
        action: "projeto.submetido",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true, message: "Projeto submetido para aprovação" };
}

export async function aprovarProjeto(
  projectId: number,
  revisor: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));

  exigirStatusProjeto(
    project.project.approvalStatus,
    "pendente_aprovacao",
    `Projeto não está em estado pendente. Estado: ${project.project.approvalStatus}`
  );

  await withTransaction(async tx => {
    await updateProject(
      projectId,
      {
        approvalStatus: "aprovado",
        reviewedBy: revisor.id,
        reviewedAt: new Date().toISOString(),
        rejectionReason: null,
      },
      tx
    );

    await createNotification(
      {
        userId: project.project.ownerId,
        title: "Projeto Aprovado",
        message: `O projeto "${project.project.title}" foi aprovado e já pode receber participantes.`,
      },
      tx
    );

    await createAuditLog(
      {
        entity: "project",
        entityId: projectId,
        action: "projeto.aprovado",
        actorId: revisor.id,
      },
      tx
    );
  });

  return { success: true, message: "Projeto aprovado com sucesso" };
}

export async function rejeitarProjeto(
  projectId: number,
  reason: string,
  revisor: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));

  exigirStatusProjeto(
    project.project.approvalStatus,
    "pendente_aprovacao",
    `Projeto não está em estado pendente. Estado: ${project.project.approvalStatus}`
  );

  await withTransaction(async tx => {
    await updateProject(
      projectId,
      {
        approvalStatus: "rejeitado",
        reviewedBy: revisor.id,
        reviewedAt: new Date().toISOString(),
        rejectionReason: reason,
      },
      tx
    );

    await createNotification(
      {
        userId: project.project.ownerId,
        title: "Projeto Rejeitado",
        message: `O projeto "${project.project.title}" foi rejeitado. Motivo: ${reason}`,
      },
      tx
    );

    await createAuditLog(
      {
        entity: "project",
        entityId: projectId,
        action: "projeto.rejeitado",
        actorId: revisor.id,
        payload: JSON.stringify({ reason }),
      },
      tx
    );
  });

  return { success: true, message: "Projeto rejeitado" };
}

export async function devolverProjetoParaEdicao(
  projectId: number,
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));
  assertCanEditProject(usuario, project.project);

  exigirStatusProjeto(
    project.project.approvalStatus,
    "rejeitado",
    `Apenas projetos rejeitados podem ser reenviados. Estado: ${project.project.approvalStatus}`
  );

  await withTransaction(async tx => {
    await updateProject(
      projectId,
      {
        approvalStatus: "rascunho",
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
      },
      tx
    );

    await createNotification(
      {
        userId: project.project.ownerId,
        title: "Projeto Retornado para Edição",
        message: `O projeto "${project.project.title}" voltou para rascunho. Ajuste as informações e envie novamente para análise.`,
      },
      tx
    );

    await createAuditLog(
      {
        entity: "project",
        entityId: projectId,
        action: "projeto.retornado_para_edicao",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true, message: "Projeto retornado para edição" };
}

export async function listarProjetosPendentesAprovacao() {
  const result = await getProjects({
    approvalStatus: "pendente_aprovacao",
    includePrivate: true,
  });

  return result.data;
}

export async function listarProjetos(input: ListarProjetosInput = {}) {
  return getProjects(input);
}

export async function obterDetalhesProjeto(
  projectId: number,
  usuario: UsuarioProjetoOpcional
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));
  const members = await getProjectMembers(projectId);

  if (
    !canReadProject(
      usuario,
      project.project,
      members.map(member => member.user.id)
    )
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Este projeto é privado ou está em pausa.",
    });
  }

  const [skills, timeline] = await Promise.all([
    getProjectSkills(projectId),
    getProjectTimeline(projectId),
  ]);

  return { ...project, members, skills, timeline };
}

export async function criarProjeto(input: CriarProjetoInput, usuario: UsuarioProjeto) {
  const projectId = await withTransaction(async tx => {
    const projectData: Parameters<typeof createProject>[0] = {
      title: input.title,
      description: input.description,
      thematicArea: input.thematicArea,
      approvalStatus: "aprovado",
      status: input.status,
      ownerId: usuario.id,
      startDate: new Date(input.startDate).toISOString(),
      maxMembers: input.maxMembers,
      isPublic: input.isPublic,
    };

    if (input.endDate) {
      projectData.endDate = new Date(input.endDate).toISOString();
    }
    if (input.tags !== undefined) {
      projectData.tags = input.tags;
    }

    const createdProjectId = await createProject(projectData, tx);

    for (const skillId of input.skillIds ?? []) {
      await addProjectSkill(
        { projectId: createdProjectId, skillId, required: true },
        tx
      );
    }

    await createAuditLog(
      {
        entity: "project",
        entityId: createdProjectId,
        action: "projeto.criado",
        actorId: usuario.id,
      },
      tx
    );

    return createdProjectId;
  });

  return { success: true, projectId };
}

export async function atualizarProjeto(
  input: AtualizarProjetoInput,
  usuario: UsuarioProjeto
) {
  const { id, ...data } = input;
  const project = exigirProjetoEncontrado(await getProjectById(id));
  assertCanEditProject(usuario, project.project);

  const updateData = { ...data } as Parameters<typeof updateProject>[1];
  if (data.endDate) {
    updateData.endDate = new Date(data.endDate).toISOString();
  }

  await updateProject(id, updateData);
  return { success: true };
}

export async function excluirProjeto(projectId: number, usuario: UsuarioProjeto) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));
  assertCanEditProject(usuario, project.project);

  await withTransaction(async tx => {
    await deleteProject(projectId, tx);
    await createAuditLog(
      {
        entity: "project",
        entityId: projectId,
        action: "projeto.excluido",
        actorId: usuario.id,
      },
      tx
    );
  });

  return { success: true };
}

export async function listarMeusProjetos(userId: number) {
  return getUserProjects(userId);
}

export async function adicionarMembroProjeto(
  input: { projectId: number; userId: number; memberRole?: string | undefined },
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(input.projectId));
  assertCanEditProject(usuario, project.project);

  await withTransaction(async tx => {
    await exigirProjetoComVaga(input.projectId, project.project.maxMembers, tx);
    await addProjectMember(
      {
        projectId: input.projectId,
        userId: input.userId,
        memberRole: input.memberRole,
      },
      tx
    );
  });

  return { success: true };
}

export async function removerMembroProjeto(
  input: { projectId: number; userId: number; reason?: string | undefined },
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(input.projectId));
  assertCanEditProject(usuario, project.project);

  await withTransaction(async tx => {
    await removeProjectMember(input.projectId, input.userId, tx);

    await createNotification(
      {
        userId: input.userId,
        title: "Removido do Projeto",
        message:
          `Você foi removido do projeto "${project.project.title}".` +
          (input.reason ? ` Motivo: ${input.reason}` : ""),
      },
      tx
    );
  });

  return { success: true };
}

export async function adicionarCompetenciaProjeto(
  input: { projectId: number; skillId: number; required: boolean },
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(input.projectId));
  assertCanEditProject(usuario, project.project);

  await addProjectSkill({
    projectId: input.projectId,
    skillId: input.skillId,
    required: input.required,
  });

  return { success: true };
}

export async function removerCompetenciaProjeto(
  input: { projectId: number; skillId: number },
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(input.projectId));
  assertCanEditProject(usuario, project.project);
  await removeProjectSkill(input.projectId, input.skillId);
  return { success: true };
}

export async function adicionarEventoCronogramaProjeto(
  input: {
    projectId: number;
    title: string;
    description?: string | undefined;
    eventDate: string;
    eventType: "marco" | "entrega" | "reuniao" | "publicacao" | "outro";
  },
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(input.projectId));
  assertCanEditProject(usuario, project.project);

  await withTransaction(async tx => {
    await addTimelineEvent(
      {
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        eventDate: new Date(input.eventDate).toISOString(),
        eventType: input.eventType,
        createdBy: usuario.id,
      },
      tx
    );
    await createAuditLog(
      {
        entity: "project",
        entityId: input.projectId,
        action: "projeto.diario.registrado",
        actorId: usuario.id,
        payload: JSON.stringify({
          eventType: input.eventType,
          title: input.title,
        }),
      },
      tx
    );
  });

  return { success: true };
}

export async function assumirOrientacaoProjeto(
  projectId: number,
  usuario: UsuarioProjeto
) {
  const project = exigirProjetoEncontrado(await getProjectById(projectId));
  const previousOwnerId = project.project.ownerId;

  if (previousOwnerId !== usuario.id) {
    await withTransaction(async tx => {
      const isMember = await isProjectMember(projectId, previousOwnerId, tx);
      if (!isMember) {
        await addProjectMember(
          {
            projectId,
            userId: previousOwnerId,
            memberRole: "proponente",
          },
          tx
        );
      }

      await updateProject(projectId, { ownerId: usuario.id }, tx);
      await createAuditLog(
        {
          entity: "project",
          entityId: projectId,
          action: "projeto.orientador_alterado",
          actorId: usuario.id,
          payload: JSON.stringify({ previousOwnerId, newOwnerId: usuario.id }),
        },
        tx
      );
    });
  }

  return { success: true };
}

export const rotulosStatusProjeto: Record<ApprovalStatus, string> = {
  rascunho: "Rascunho",
  pendente_aprovacao: "Aguardando aprovação",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado",
};

export const descricoesStatusProjeto: Record<ApprovalStatus, string> = {
  rascunho: "Projeto em edição, ainda invisível para a comunidade.",
  pendente_aprovacao:
    "Projeto enviado para revisão e aguardando parecer de professor ou administrador.",
  aprovado: "Projeto aprovado e pronto para receber participantes.",
  rejeitado: "Projeto devolvido para ajustes antes de nova submissão.",
};
