export { COOKIE_NAME } from "@shared/const";

/**
 * Página de login. A autenticação é local (e-mail e senha).
 *
 * Antes, esta função montava uma URL do OAuth do Manus com
 * `new URL(`${VITE_OAUTH_PORTAL_URL}/app-auth`)`: sem a variável definida,
 * lançava "Invalid URL" e derrubava TODAS as páginas (a Navbar usa useAuth).
 */
export const LOGIN_PATH = "/login";
export const getLoginUrl = () => LOGIN_PATH;

/**
 * Destino seguro após o login. Aceita apenas caminhos internos ("/algo").
 * Recusa "//host", "/\\host" e URLs absolutas, que levariam a outro site
 * (open redirect).
 */
export function safeNextPath(
  raw: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (
    !raw ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\")
  )
    return fallback;
  if (raw === LOGIN_PATH || raw.startsWith(`${LOGIN_PATH}?`)) return fallback;
  return raw;
}

/** URL de login que volta para `path` depois de autenticar. */
export function loginUrlWithNext(path: string) {
  return path && path !== "/"
    ? `${LOGIN_PATH}?next=${encodeURIComponent(path)}`
    : LOGIN_PATH;
}
