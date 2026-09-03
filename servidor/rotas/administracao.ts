import { z } from "zod";
import { adminProcedure, router } from "../_core/trpc";
import {
  alterarPapelUsuarioAdministracao,
  listarProjetosAdministracao,
  listarUsuariosAdministracao,
} from "../dominio/administracao/servico";

export const adminRouter = router({
  users: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      return listarUsuariosAdministracao(input.page, input.limit);
    }),

  updateUserRole: adminProcedure
    .input(
      z.object({
        userId: z.number(),
        role: z.enum(["aluno", "professor", "admin"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return alterarPapelUsuarioAdministracao(input.userId, input.role, ctx.user);
    }),

  allProjects: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      return listarProjetosAdministracao(input.page, input.limit);
    }),
});
