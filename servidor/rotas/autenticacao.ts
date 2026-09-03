import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@compartilhado/const";
import { toPublicUser } from "@compartilhado/dto/user";
import { getSessionCookieOptions } from "../_core/cookies";
import { sdk } from "../_core/sdk";
import { publicProcedure, router } from "../_core/trpc";
import {
  loginUser,
  registerUser,
  validatePasswordStrength,
} from "../auth-local";

export const authRouter = router({
  me: publicProcedure.query(opts =>
    opts.ctx.user ? toPublicUser(opts.ctx.user) : null
  ),

  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),

  login: publicProcedure
    .input(
      z.object({
        email: z.string().email("Email inválido").max(320),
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

      const sessionToken = await sdk.createSessionToken(result.user.openId, {
        name: result.user.name || "Usuário",
      });

      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });

      return {
        success: true as const,
        user: {
          id: result.user.id,
          openId: result.user.openId,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        },
      };
    }),

  register: publicProcedure
    .input(
      z.object({
        email: z.string().email("Email inválido").max(320),
        password: z
          .string()
          .min(8, "Senha deve ter pelo menos 8 caracteres")
          .max(128),
        name: z
          .string()
          .min(2, "Nome deve ter pelo menos 2 caracteres")
          .max(255),
        role: z.enum(["aluno", "professor"]).default("aluno"),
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
        input.role,
        input.birthDate
      );

      if (!result.success || !result.user) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: result.error ?? "Não foi possível criar a conta.",
        });
      }

      const sessionToken = await sdk.createSessionToken(result.user.openId, {
        name: result.user.name || "Usuário",
      });

      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });

      return {
        success: true as const,
        user: {
          id: result.user.id,
          openId: result.user.openId,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        },
      };
    }),

  checkPasswordStrength: publicProcedure
    .input(z.object({ password: z.string().max(128) }))
    .mutation(({ input }) => validatePasswordStrength(input.password)),
});
