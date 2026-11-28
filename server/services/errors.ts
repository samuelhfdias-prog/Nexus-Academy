export type DomainErrorCode =
  | "BAD_REQUEST"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT";

/**
 * Erro de regra de negócio lançado pelos serviços. Os serviços não dependem do
 * tRPC: o middleware em server/_core/trpc.ts converte DomainError em TRPCError
 * com o mesmo código e mensagem.
 */
export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    message: string
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const notFound = (msg: string) => new DomainError("NOT_FOUND", msg);
export const conflict = (msg: string) => new DomainError("CONFLICT", msg);
export const forbidden = (msg: string) => new DomainError("FORBIDDEN", msg);
export const badRequest = (msg: string) => new DomainError("BAD_REQUEST", msg);
