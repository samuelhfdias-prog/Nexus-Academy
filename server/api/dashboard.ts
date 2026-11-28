import { protectedProcedure, router } from "../_core/trpc";
import { isAdmin } from "../_core/authz";
import { getDashboardStats } from "../db";

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardRouter = router({
  /** Admin vê tudo; demais usuários, apenas projetos públicos e aprovados. */
  stats: protectedProcedure.query(({ ctx }) =>
    getDashboardStats(isAdmin(ctx.user))
  ),
});
