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
