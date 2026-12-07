import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { DomainError } from "../services/errors";
import { ENV } from "./env";
import { logger } from "./logger";
import { clientIp, consume } from "./rateLimit";
import { isPublicDemo, maskForeignPersonalData } from "./demoGuard";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  /**
   * Em produção, erros internos não vazam detalhes (SQL, caminhos, stack).
   * Erros de negócio (BAD_REQUEST, FORBIDDEN…) mantêm a mensagem para a UI.
   */
  errorFormatter({ shape, error }) {
    if (!ENV.isProduction) return shape;
    const isInternal = error.code === "INTERNAL_SERVER_ERROR";
    if (isInternal)
      logger.error(
        { err: error.cause ?? error },
        "Erro interno em procedure tRPC"
      );
    return {
      ...shape,
      message: isInternal
        ? "Erro interno. Tente novamente mais tarde."
        : shape.message,
      data: { ...shape.data, stack: undefined },
    };
  },
});

export const router = t.router;

/**
 * Converte DomainError (lançado pelos serviços) no TRPCError equivalente.
 * Os serviços ficam independentes do tRPC e os códigos HTTP continuam corretos.
 */
const mapDomainErrors = t.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok && result.error.cause instanceof DomainError) {
    const cause = result.error.cause;
    throw new TRPCError({ code: cause.code, message: cause.message, cause });
  }
  return result;
});

/** Demo pública: mascara dados pessoais de terceiros em TODAS as respostas. */
const demoPrivacy = t.middleware(async ({ ctx, next }) => {
  const result = await next();
  if (result.ok && isPublicDemo()) {
    return {
      ...result,
      data: maskForeignPersonalData(result.data, ctx.user?.email ?? undefined),
    };
  }
  return result;
});

export const publicProcedure = t.procedure
  .use(mapDomainErrors)
  .use(demoPrivacy);

const requireUser = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = publicProcedure.use(requireUser);

/** Professores e administradores. */
export const professorProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "professor" && ctx.user.role !== "admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas professores e administradores podem realizar esta ação.",
    });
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
  return t.middleware(async ({ ctx, next }) => {
    const key = `${name}:${clientIp(ctx.req)}`;
    if (!(await consume(key, max, windowMs))) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Muitas tentativas. Aguarde um minuto e tente novamente.",
      });
    }
    return next();
  });
}
