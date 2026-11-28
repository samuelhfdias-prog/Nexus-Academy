import { COOKIE_NAME } from "@shared/const";
import { ForbiddenError } from "@shared/_core/errors";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { SESSION_TTL_MS } from "./cookies";
import { ENV } from "./env";

export type SessionPayload = {
  openId: string;
  appId: string;
  /** sessionVersion do usuário no momento da emissão. */
  sv: number;
  /** Expiração (epoch em segundos). */
  exp: number;
};

type SessionUser = Pick<User, "openId" | "sessionVersion">;

/**
 * Sessões locais assinadas (JWT HS256 em cookie httpOnly).
 *
 * Revogação: cada token carrega o `sessionVersion` do usuário. Logout, troca de
 * papel ou de senha incrementam esse número no banco e todos os tokens antigos
 * passam a ser rejeitados — algo impossível com o JWT de 1 ano anterior.
 *
 * O fluxo OAuth/"cron" herdado do template Manus foi removido: dependia de um
 * servidor externo não configurado e ampliava a superfície de ataque.
 */
class SessionService {
  private secret() {
    return new TextEncoder().encode(ENV.cookieSecret);
  }

  async createSessionToken(
    user: SessionUser,
    ttlMs: number = SESSION_TTL_MS
  ): Promise<string> {
    const exp = Math.floor((Date.now() + ttlMs) / 1000);
    return new SignJWT({
      openId: user.openId,
      appId: ENV.appId,
      sv: user.sessionVersion ?? 0,
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(this.secret());
  }

  async verifySession(
    token: string | undefined | null
  ): Promise<SessionPayload | null> {
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, this.secret(), {
        algorithms: ["HS256"],
      });
      const { openId, appId, sv, exp } = payload as Record<string, unknown>;
      if (typeof openId !== "string" || !openId) return null;
      if (appId !== ENV.appId) return null;
      if (typeof sv !== "number" || typeof exp !== "number") return null;
      return { openId, appId, sv, exp };
    } catch {
      return null;
    }
  }

  readToken(req: Pick<Request, "headers">): string | undefined {
    const header = req.headers?.cookie;
    if (!header) return undefined;
    return parseCookieHeader(header)[COOKIE_NAME];
  }

  /** Autentica e devolve também a sessão (usada para renovação deslizante). */
  async authenticate(
    req: Pick<Request, "headers">
  ): Promise<{ user: User; session: SessionPayload }> {
    const session = await this.verifySession(this.readToken(req));
    if (!session) throw ForbiddenError("Sessão inválida");

    const user = await db.getUserByOpenId(session.openId);
    if (!user) throw ForbiddenError("Usuário não encontrado");
    if ((user.sessionVersion ?? 0) !== session.sv)
      throw ForbiddenError("Sessão revogada");

    return { user, session };
  }

  async authenticateRequest(req: Pick<Request, "headers">): Promise<User> {
    return (await this.authenticate(req)).user;
  }
}

export const sdk = new SessionService();
