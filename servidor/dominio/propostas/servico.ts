import { TRPCError } from "@trpc/server";
import type { UserRole } from "../../../compartilhado/tipos/projetos";
import {
  canReviewProposal,
  canSubmitStudentProject,
} from "../../_core/policy";
import {
  addProjectMember,
  createAuditLog,
  createNotification,
  createProject,
  createStudentProject,
  deleteStudentProject,
  getPendingStudentProjects,
  getStudentProjectById,
  getStudentProjectsByStudent,
  updateStudentProject,
  withTransaction,
} from "../../repositorios";

type UsuarioComPapel = {
  id: number;
  role: UserRole;
};

export type CriarPropostaAlunoInput = {
  title: string;
  description: string;
  thematicArea: string;
  tags?: string[];
  suggestedMaxMembers: number;
};

export type RevisarPropostaAlunoInput = {
  studentProjectId: number;
  approved: boolean;
  rejectionReason?: string | undefined;
  becomeAdvisor: boolean;
  maxMembers: number;
};

export async function criarPropostaAluno(
  input: CriarPropostaAlunoInput,
  aluno: UsuarioComPapel
) {
  if (aluno.role !== "aluno") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas alunos podem propor projetos",
    });
  }

  const studentProjectId = await withTransaction(async tx => {
    const createdId = await createStudentProject(
      {
        title: input.title,
        description: input.description,
        thematicArea: input.thematicArea,
        studentId: aluno.id,
        tags: input.tags ? JSON.stringify(input.tags) : undefined,
        suggestedMaxMembers: input.suggestedMaxMembers,
        status: "rascunho",
      },
      tx
    );

    await createAuditLog(
      {
        entity: "student_project",
        entityId: createdId,
        action: "proposta.criada",
        actorId: aluno.id,
      },
      tx
    );

    return createdId;
  });

  return {
    success: true,
    message:
      "Proposta criada como rascunho. Submeta para revisão quando estiver pronto.",
    studentProjectId,
  };
}

export async function submeterPropostaAluno(
  studentProjectId: number,
  aluno: UsuarioComPapel
) {
  if (aluno.role !== "aluno") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Sem permissão" });
  }

  const proposal = await getStudentProjectById(studentProjectId);
  if (!proposal) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Proposta não encontrada",
    });
  }

  if (!canSubmitStudentProject(aluno, proposal.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não pode submeter esta proposta",
    });
  }

  if (proposal.project.status !== "rascunho") {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Proposta já está em estado: ${proposal.project.status}`,
    });
  }

  await withTransaction(async tx => {
    await updateStudentProject(
      studentProjectId,
      {
        status: "pendente_aprovacao",
        submittedAt: new Date().toISOString(),
      },
      tx
    );
    await createAuditLog(
      {
        entity: "student_project",
        entityId: studentProjectId,
        action: "proposta.submetida",
        actorId: aluno.id,
      },
      tx
    );
  });

  return {
    success: true,
    message:
      "Proposta enviada para revisão. Aguarde aprovação de um professor.",
  };
}

export async function listarMinhasPropostas(aluno: UsuarioComPapel) {
  if (aluno.role !== "aluno") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Sem permissão" });
  }

  return getStudentProjectsByStudent(aluno.id);
}

export async function listarPropostasPendentesParaRevisao() {
  return getPendingStudentProjects();
}

export async function revisarPropostaAluno(
  input: RevisarPropostaAlunoInput,
  revisor: UsuarioComPapel
) {
  if (!input.approved && !input.rejectionReason) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Motivo de rejeição é obrigatório ao rejeitar uma proposta",
    });
  }

  const proposal = await getStudentProjectById(input.studentProjectId);
  if (!proposal) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Proposta não encontrada",
    });
  }

  if (!canReviewProposal(revisor)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Sem permissão" });
  }

  if (proposal.project.status !== "pendente_aprovacao") {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Proposta não está pendente. Estado atual: ${proposal.project.status}`,
    });
  }

  if (!input.approved) {
    await withTransaction(async tx => {
      await updateStudentProject(
        input.studentProjectId,
        {
          status: "rejeitado",
          reviewedBy: revisor.id,
          reviewedAt: new Date().toISOString(),
          rejectionReason: input.rejectionReason,
        },
        tx
      );

      await createAuditLog(
        {
          entity: "student_project",
          entityId: input.studentProjectId,
          action: "proposta.rejeitada",
          actorId: revisor.id,
          payload: JSON.stringify({ rejectionReason: input.rejectionReason }),
        },
        tx
      );
    });

    return { success: true, message: "Proposta rejeitada" };
  }

  const linkedProjectId = await withTransaction(async tx => {
    const createdProjectId = await createProject(
      {
        title: proposal.project.title,
        description: proposal.project.description,
        thematicArea: proposal.project.thematicArea,
        approvalStatus: "aprovado",
        status: "ativo",
        ownerId: input.becomeAdvisor ? revisor.id : proposal.project.studentId,
        startDate: new Date().toISOString(),
        maxMembers: input.maxMembers,
        isPublic: true,
        tags: proposal.project.tags ?? undefined,
      },
      tx
    );

    if (input.becomeAdvisor) {
      await addProjectMember(
        {
          projectId: createdProjectId,
          userId: proposal.project.studentId,
          memberRole: "proponente",
        },
        tx
      );
    }

    await updateStudentProject(
      input.studentProjectId,
      {
        status: "aprovado",
        reviewedBy: revisor.id,
        reviewedAt: new Date().toISOString(),
        linkedProjectId: createdProjectId,
      },
      tx
    );

    await createNotification(
      {
        userId: proposal.project.studentId,
        title: "Proposta Aprovada",
        message: `Sua proposta "${proposal.project.title}" foi aprovada e virou um projeto oficial.`,
      },
      tx
    );

    await createAuditLog(
      {
        entity: "student_project",
        entityId: input.studentProjectId,
        action: "proposta.aprovada",
        actorId: revisor.id,
        payload: JSON.stringify({ linkedProjectId: createdProjectId }),
      },
      tx
    );

    return createdProjectId;
  });

  return {
    success: true,
    message: input.becomeAdvisor
      ? "Proposta aprovada e projeto oficial criado. Você é o orientador!"
      : "Proposta aprovada e projeto criado para o aluno.",
    linkedProjectId,
  };
}

export async function excluirRascunhoPropostaAluno(
  studentProjectId: number,
  aluno: UsuarioComPapel
) {
  const proposal = await getStudentProjectById(studentProjectId);
  if (!proposal) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  if (!canSubmitStudentProject(aluno, proposal.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não pode excluir esta proposta",
    });
  }

  if (proposal.project.status !== "rascunho") {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Apenas rascunhos podem ser excluídos",
    });
  }

  await withTransaction(async tx => {
    await deleteStudentProject(studentProjectId, tx);
    await createAuditLog(
      {
        entity: "student_project",
        entityId: studentProjectId,
        action: "proposta.excluida",
        actorId: aluno.id,
      },
      tx
    );
  });

  return { success: true };
}

export const rotulosStatusPropostaAluno = {
  rascunho: "Rascunho",
  pendente_aprovacao: "Aguardando Revisão",
  aprovado: "Aprovada",
  rejeitado: "Rejeitada",
};

export const descricoesStatusPropostaAluno = {
  rascunho:
    "Sua proposta está em edição. Você pode editá-la ou submetê-la para revisão.",
  pendente_aprovacao:
    "Sua proposta foi enviada para um professor revisar. Você receberá uma resposta em breve.",
  aprovado: "Parabéns! Sua proposta foi aprovada e um projeto oficial foi criado.",
  rejeitado:
    "Sua proposta foi devolvida para melhorias. Veja o feedback e ressubmeta.",
};
