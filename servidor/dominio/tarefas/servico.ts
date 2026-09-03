import { TRPCError } from "@trpc/server";
import type { UserRole } from "../../../compartilhado/tipos/projetos";
import { canEditProject } from "../../_core/policy";
import {
  createAuditLog,
  createNotification,
  createProjectTask,
  deleteProjectTask,
  getProjectById,
  getProjectTaskById,
  getProjectTasks,
  isProjectMember,
  updateProjectTask,
  withTransaction,
} from "../../repositorios";

type UsuarioTarefa = {
  id: number;
  role: UserRole;
};

export async function listarTarefasProjeto(
  projectId: number,
  usuario: UsuarioTarefa
) {
  const project = await getProjectById(projectId);
  if (!project) throw new TRPCError({ code: "NOT_FOUND" });

  const isMember = await isProjectMember(projectId, usuario.id);
  if (!isMember && !canEditProject(usuario, project.project)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  return getProjectTasks(projectId);
}

export async function criarTarefaProjeto(
  input: {
    projectId: number;
    title: string;
    description?: string | undefined;
    assignedTo?: number | undefined;
    dueDate?: string | undefined;
  },
  usuario: UsuarioTarefa
) {
  const project = await getProjectById(input.projectId);
  if (!project) throw new TRPCError({ code: "NOT_FOUND" });

  if (!canEditProject(usuario, project.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas o dono do projeto pode criar tarefas",
    });
  }

  await withTransaction(async tx => {
    await createProjectTask(
      {
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        assignedTo: input.assignedTo,
        dueDate: input.dueDate ? new Date(input.dueDate).toISOString() : undefined,
        createdBy: usuario.id,
        status: "pendente",
      },
      tx
    );

    if (input.assignedTo && input.assignedTo !== usuario.id) {
      await createNotification(
        {
          userId: input.assignedTo,
          title: "Nova Tarefa Atribuída",
          message: `Você foi atribuído à tarefa "${input.title}" no projeto "${project.project.title}".`,
        },
        tx
      );
    }
  });

  return { success: true };
}

export async function atualizarStatusTarefaProjeto(
  id: number,
  status: "pendente" | "em_andamento" | "concluido",
  usuario: UsuarioTarefa
) {
  const task = await getProjectTaskById(id);
  if (!task) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Tarefa não encontrada",
    });
  }

  const project = await getProjectById(task.projectId);
  if (!project) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Projeto não encontrado",
    });
  }

  const isMember = await isProjectMember(task.projectId, usuario.id);
  const isAssignee = task.assignedTo === usuario.id;
  if (!isMember && !isAssignee && !canEditProject(usuario, project.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não tem permissão para alterar esta tarefa.",
    });
  }

  await updateProjectTask(id, { status });
  return { success: true };
}

export async function excluirTarefaProjeto(id: number, usuario: UsuarioTarefa) {
  const task = await getProjectTaskById(id);
  if (!task) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Tarefa não encontrada",
    });
  }

  const project = await getProjectById(task.projectId);
  if (!project) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Projeto não encontrado",
    });
  }

  if (task.createdBy !== usuario.id && !canEditProject(usuario, project.project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Você não tem permissão para excluir esta tarefa.",
    });
  }

  await withTransaction(async tx => {
    await deleteProjectTask(id, tx);
    await createAuditLog(
      {
        entity: "project_task",
        entityId: id,
        action: "tarefa.excluida",
        actorId: usuario.id,
        payload: JSON.stringify({ projectId: task.projectId }),
      },
      tx
    );
  });

  return { success: true };
}
