import type { CookieOptions, Request } from "express";

/** Duração da sessão: 7 dias, renovada automaticamente com o uso (sliding). */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Renova o token quando restar menos que esta fração da validade. */
export const SESSION_RENEW_THRESHOLD_MS = SESSION_TTL_MS / 2;

function isSecureRequest(req: Request) {
  if (req.protocol === "https") return true;

  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;

  const protoList = Array.isArray(forwardedProto)
    ? forwardedProto
    : forwardedProto.split(",");
  return protoList.some(proto => proto.trim().toLowerCase() === "https");
}

/**
 * Atributos do cookie de sessão.
 * - httpOnly: inacessível a JavaScript (mitiga roubo via XSS).
 * - sameSite "lax": o cookie não acompanha POSTs vindos de outros sites (CSRF).
 *   Antes era "none" em HTTPS, o que não era necessário para um app same-origin.
 * - secure: apenas por HTTPS (exceto em localhost/http de desenvolvimento).
 */
export function getSessionCookieOptions(
  req: Request
): Pick<CookieOptions, "httpOnly" | "path" | "sameSite" | "secure"> {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: isSecureRequest(req),
  };
}
