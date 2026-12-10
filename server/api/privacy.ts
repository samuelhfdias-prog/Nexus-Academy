import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { PRIVACY_POLICY_VERSION, RETENTION_DAYS } from "@shared/privacy";
import {
  protectedProcedure,
  publicProcedure,
  rateLimit,
  router,
} from "../_core/trpc";
import { getSessionCookieOptions } from "../_core/cookies";
import { ENV } from "../_core/env";
import { recordPrivacyAcceptance } from "../db";
import { auditCtx } from "../services/auditService";
import { deleteMyAccount, exportMyData } from "../services/privacyService";

// ─── Privacidade (LGPD) ───────────────────────────────────────────────────────
export const privacyRouter = router({
  /** Dados públicos da política: versão, controlador, encarregado, prazos. */
  info: publicProcedure.query(() => ({
    version: PRIVACY_POLICY_VERSION,
    controller: ENV.privacy.controller,
    dpoName: ENV.privacy.dpoName,
    dpoEmail: ENV.privacy.dpoEmail,
    retentionDays: RETENTION_DAYS,
  })),

  /** Situação do usuário: precisa declarar ciência da versão atual? */
  status: protectedProcedure.query(({ ctx }) => ({
    version: PRIVACY_POLICY_VERSION,
    acceptedVersion: ctx.user.privacyVersion,
    acceptedAt: ctx.user.privacyAcceptedAt,
    needsAcceptance: ctx.user.privacyVersion !== PRIVACY_POLICY_VERSION,
  })),

  accept: protectedProcedure
    .input(z.object({ version: z.string().max(20) }))
    .mutation(async ({ input, ctx }) => {
      if (input.version !== PRIVACY_POLICY_VERSION)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "A política mudou. Recarregue a página e leia a versão atual.",
        });
      await recordPrivacyAcceptance(ctx.user.id, PRIVACY_POLICY_VERSION);
      await auditCtx(ctx, "privacy.policy_accepted", {
        meta: { version: PRIVACY_POLICY_VERSION },
      });
      return { success: true as const };
    }),

  /** Acesso e portabilidade (art. 18, II e V). Mutation: fica na auditoria. */
  exportMyData: protectedProcedure
    .use(rateLimit("privacy-export", 5, 60 * 60_000))
    .mutation(async ({ ctx }) => {
      const data = await exportMyData(ctx.user);
      await auditCtx(ctx, "privacy.data_exported");
      return data;
    }),

  /** Eliminação (art. 18, VI): anonimiza a conta e encerra a sessão. */
  deleteAccount: protectedProcedure
    .use(rateLimit("privacy-delete", 5, 15 * 60_000))
    .input(
      z.object({
        password: z.string().min(1).max(128),
        confirm: z.literal("EXCLUIR", {
          message: "Digite EXCLUIR para confirmar.",
        }),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const summary = await deleteMyAccount(ctx.user, input.password, {
        actorId: ctx.user.id,
        req: ctx.req,
      });
      ctx.res.clearCookie(COOKIE_NAME, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: -1,
      });
      return { success: true as const, summary };
    }),
});
