import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { requireProjectManager } from "../_core/authz";
import { id } from "./_shared";
import {
  recommendProjectsFor,
  recommendStudentsFor,
} from "../services/recommendationService";

export const recommendationsRouter = router({
  /** Projetos abertos que combinam com o perfil de quem pergunta. */
  projectsForMe: protectedProcedure.query(({ ctx }) =>
    recommendProjectsFor(ctx.user)
  ),

  /** Alunos com perfil para um projeto: só o responsável e admins veem. */
  studentsForProject: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ input, ctx }) => {
      await requireProjectManager(ctx.user, input.projectId);
      return recommendStudentsFor(input.projectId);
    }),
});
