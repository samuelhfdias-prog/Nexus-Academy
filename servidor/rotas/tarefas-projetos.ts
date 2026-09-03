import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  atualizarStatusTarefaProjeto,
  criarTarefaProjeto,
  excluirTarefaProjeto,
  listarTarefasProjeto,
} from "../dominio/tarefas/servico";

export const projectTasksRouter = router({
  list: protectedProcedure
    .input(z.object({ projectId: z.number() }))
    .query(async ({ input, ctx }) =>
      listarTarefasProjeto(input.projectId, ctx.user)
    ),

  create: protectedProcedure
    .input(
      z.object({
        projectId: z.number(),
        title: z.string().min(3),
        description: z.string().optional(),
        assignedTo: z.number().optional(),
        dueDate: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => criarTarefaProjeto(input, ctx.user)),

  updateStatus: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["pendente", "em_andamento", "concluido"]),
      })
    )
    .mutation(async ({ input, ctx }) =>
      atualizarStatusTarefaProjeto(input.id, input.status, ctx.user)
    ),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) =>
      excluirTarefaProjeto(input.id, ctx.user)
    ),
});
