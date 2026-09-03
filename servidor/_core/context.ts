import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { getCorrelationIdFromRequest } from "./logger";
import { sdk } from "./sdk";

export type TrpcContext = {
  correlationId?: string;
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null;
  const correlationId = getCorrelationIdFromRequest(opts.req);
  opts.res.setHeader("x-correlation-id", correlationId);

  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    correlationId,
    req: opts.req,
    res: opts.res,
    user,
  };
}
