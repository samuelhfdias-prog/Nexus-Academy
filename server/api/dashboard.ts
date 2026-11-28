import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { isAdmin } from "../_core/authz";
import { getDashboardStats, getPublicStats } from "../db";

/** Cache curto: a página inicial é a mais acessada e os números mudam pouco. */
const PUBLIC_STATS_TTL_MS = 60_000;
let publicStatsCache: {
  at: number;
  data: Awaited<ReturnType<typeof getPublicStats>>;
} | null = null;

export function resetPublicStatsCacheForTests() {
  publicStatsCache = null;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardRouter = router({
  /** Admin vê tudo; demais usuários, apenas projetos públicos e aprovados. */
  stats: protectedProcedure.query(({ ctx }) =>
    getDashboardStats(isAdmin(ctx.user))
  ),

  /** Números agregados para visitantes (página inicial). */
  publicStats: publicProcedure.query(async () => {
    if (
      publicStatsCache &&
      Date.now() - publicStatsCache.at < PUBLIC_STATS_TTL_MS
    ) {
      return publicStatsCache.data;
    }
    const data = await getPublicStats();
    publicStatsCache = { at: Date.now(), data };
    return data;
  }),
});
