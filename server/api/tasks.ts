import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import {
  isProjectOwnerOrAdmin,
  requireProject,
  requireProjectManager,
  requireProjectParticipant,
} from "../_core/authz";
import { id, trimmed, dateStr, toIso } from "./_shared";
import {
  createNotification,
  createProjectTask,
  deleteProjectTask,
  getProjectTasks,
  getTaskById,
  isProjectMember,
  updateProjectTask,
} from "../db";

// ─── Project Tasks ────────────────────────────────────────────────────────────
async function requireTask(taskId: number) {
  const task = await getTaskById(taskId);
  if (!task)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Tarefa não encontrada",
    });
  return task;
}

export const projectTasksRouter = router({
  list: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectParticipant(ctx.user, input.projectId);
      return getProjectTasks(input.projectId);
    }),

  create: protectedProcedure
    .input(
      z.object({
        projectId: id,
        title: trimmed(3, 255),
        description: z.string().trim().max(2000).optional(),
        assignedTo: id.optional(),
        dueDate: dateStr.optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const project = await requireProjectManager(ctx.user, input.projectId);
      if (
        input.assignedTo &&
        input.assignedTo !== project.project.ownerId &&
        !(await isProjectMember(input.projectId, input.assignedTo))
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A tarefa só pode ser atribuída a membros do projeto.",
        });
      }

      await createProjectTask({
        projectId: input.projectId,
        title: input.title,
        description: input.description,
        assignedTo: input.assignedTo,
        dueDate: input.dueDate ? toIso(input.dueDate) : undefined,
        createdBy: ctx.user.id,
        status: "pendente",
      });

      if (input.assignedTo && input.assignedTo !== ctx.user.id) {
        await createNotification({
          userId: input.assignedTo,
          title: "Nova Tarefa Atribuída",
          message: `Você foi atribuído à tarefa "${input.title}" no projeto "${project.project.title}".`,
          link: `/projetos/${project.project.id}`,
        });
      }
      return { success: true };
    }),

  /** Responsável pelo projeto, admin ou a pessoa a quem a tarefa foi atribuída. */
  updateStatus: protectedProcedure
    .input(
      z.object({
        id,
        status: z.enum(["pendente", "em_andamento", "concluido"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const task = await requireTask(input.id);
      const project = await requireProject(task.projectId);
      if (
        !isProjectOwnerOrAdmin(ctx.user, project) &&
        task.assignedTo !== ctx.user.id
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Você não pode alterar esta tarefa.",
        });
      }
      await updateProjectTask(input.id, { status: input.status });
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const task = await requireTask(input.id);
      await requireProjectManager(ctx.user, task.projectId);
      await deleteProjectTask(input.id);
      return { success: true };
    }),
});
