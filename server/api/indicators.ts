import { professorProcedure, router } from "../_core/trpc";
import { buildIndicators } from "../services/indicatorService";

export const indicatorsRouter = router({
  /**
   * Painel de indicadores. Admin vê a instituição inteira; professor vê só
   * os projetos que coordena. Alunos não têm acesso.
   */
  overview: professorProcedure.query(({ ctx }) => buildIndicators(ctx.user)),
});
