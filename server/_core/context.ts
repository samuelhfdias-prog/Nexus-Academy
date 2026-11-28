import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { COOKIE_NAME } from "@shared/const";
import type { User } from "../../drizzle/schema";
import {
  getSessionCookieOptions,
  SESSION_RENEW_THRESHOLD_MS,
  SESSION_TTL_MS,
} from "./cookies";
import { sdk } from "./sdk";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    const { user: authed, session } = await sdk.authenticate(opts.req);
    user = authed;

    // Renovação deslizante: se faltar menos da metade da validade, emite novo token.
    const msLeft = session.exp * 1000 - Date.now();
    if (msLeft < SESSION_RENEW_THRESHOLD_MS) {
      const token = await sdk.createSessionToken(authed);
      opts.res.cookie(COOKIE_NAME, token, {
        ...getSessionCookieOptions(opts.req),
        maxAge: SESSION_TTL_MS,
      });
    }
  } catch {
    // Autenticação é opcional para procedures públicas.
    user = null;
  }

  return { req: opts.req, res: opts.res, user };
}
