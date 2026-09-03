import { protectedProcedure, router } from "../_core/trpc";
import { obterEstatisticasPainel } from "../dominio/indicadores/servico";

export const dashboardRouter = router({
  stats: protectedProcedure.query(async ({ ctx }) =>
    obterEstatisticasPainel(ctx.user)
  ),
});
