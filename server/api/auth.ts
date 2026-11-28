import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "../_core/cookies";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@shared/password";
import { publicProcedure, rateLimit, router } from "../_core/trpc";
import { toSelfUser } from "../_core/userDto";
import { loginUser, registerUser } from "../auth-local";
import { sdk } from "../_core/sdk";
import {
  requestPasswordReset,
  resetPassword,
} from "../services/passwordResetService";
import { trimmed, setSessionCookie } from "./_shared";
import { bumpSessionVersion } from "../db";

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authRouter = router({
  /** Dados do usuário logado — nunca a linha crua (sem hash nem contadores). */
  me: publicProcedure.query(({ ctx }) =>
    ctx.user ? toSelfUser(ctx.user) : null
  ),

  /** Encerra a sessão e revoga TODOS os tokens emitidos para o usuário. */
  logout: publicProcedure.mutation(async ({ ctx }) => {
    if (ctx.user) await bumpSessionVersion(ctx.user.id);
    ctx.res.clearCookie(COOKIE_NAME, {
      ...getSessionCookieOptions(ctx.req),
      maxAge: -1,
    });
    return { success: true } as const;
  }),

  login: publicProcedure
    .use(rateLimit("login", 10, 60_000))
    .input(
      z.object({
        email: z.string().trim().email("Email inválido").max(320),
        password: z.string().min(1, "Senha obrigatória").max(128),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const result = await loginUser(input.email, input.password);
      if (!result.success || !result.user) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: result.error ?? "Credenciais inválidas.",
        });
      }
      setSessionCookie(ctx, await sdk.createSessionToken(result.user));
      return { success: true as const, user: toSelfUser(result.user) };
    }),

  /** Cadastro público: sempre cria "aluno". Papéis maiores só via admin. */
  register: publicProcedure
    .use(rateLimit("register", 5, 10 * 60_000))
    .input(
      z.object({
        email: z.string().trim().email("Email inválido").max(320),
        password: z
          .string()
          .min(
            PASSWORD_MIN_LENGTH,
            `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres`
          )
          .max(PASSWORD_MAX_LENGTH),
        name: trimmed(2, 255),
        birthDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato inválido. Use AAAA-MM-DD")
          .optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const result = await registerUser(
        input.email,
        input.password,
        input.name,
        input.birthDate
      );
      if (!result.success || !result.user) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: result.error ?? "Não foi possível criar a conta.",
        });
      }
      setSessionCookie(ctx, await sdk.createSessionToken(result.user));
      return { success: true as const, user: toSelfUser(result.user) };
    }),

  /**
   * Pede o link de redefinição. Resposta SEMPRE igual (não revela se o e-mail
   * existe). Limitado por IP para não virar ferramenta de spam.
   */
  requestPasswordReset: publicProcedure
    .use(rateLimit("pwreset-request", 5, 15 * 60_000))
    .input(
      z.object({ email: z.string().trim().email("Email inválido").max(320) })
    )
    .mutation(async ({ input }) => {
      await requestPasswordReset(input.email);
      return {
        success: true as const,
        message:
          "Se houver uma conta com este e-mail, enviaremos um link para redefinir a senha.",
      };
    }),

  resetPassword: publicProcedure
    .use(rateLimit("pwreset-confirm", 10, 15 * 60_000))
    .input(
      z.object({
        token: z.string().min(20).max(200),
        password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
      })
    )
    .mutation(async ({ input }) => {
      await resetPassword(input.token, input.password);
      return { success: true as const };
    }),
});
