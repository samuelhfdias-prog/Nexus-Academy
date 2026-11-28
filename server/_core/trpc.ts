import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { ENV } from "./env";
import { clientIp, hit } from "./rateLimit";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  /**
   * Em produção, erros internos não vazam detalhes (SQL, caminhos, stack).
   * Erros de negócio (BAD_REQUEST, FORBIDDEN…) mantêm a mensagem para a UI.
   */
  errorFormatter({ shape, error }) {
    if (!ENV.isProduction) return shape;
    const isInternal = error.code === "INTERNAL_SERVER_ERROR";
    if (isInternal) console.error("[tRPC] Internal error:", error.cause ?? error);
    return {
      ...shape,
      message: isInternal ? "Erro interno. Tente novamente mais tarde." : shape.message,
      data: { ...shape.data, stack: undefined },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

/** Professores e administradores. */
export const professorProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "professor" && ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas professores e administradores podem realizar esta ação." });
  }
  return next();
});

/** Somente administradores. */
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
  }
  return next();
});

/**
 * Limita chamadas por IP a uma procedure (ex.: login, cadastro).
 * Complementa o bloqueio por conta: impede que um único IP teste muitas
 * senhas em contas diferentes.
 */
export function rateLimit(name: string, max: number, windowMs: number) {
  return t.middleware(({ ctx, next }) => {
    const key = `${name}:${clientIp(ctx.req)}`;
    if (!hit(key, max, windowMs)) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Muitas tentativas. Aguarde um minuto e tente novamente.",
      });
    }
    return next();
  });
}
