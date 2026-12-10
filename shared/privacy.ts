/**
 * Regras de privacidade (LGPD) compartilhadas por servidor e cliente.
 *
 * Ao mudar o texto da política de forma relevante, aumente a versão: quem
 * declarou ciência de uma versão anterior volta a ver o aviso.
 */
export const PRIVACY_POLICY_VERSION = "2026-12-10";

/** Prazos de guarda aplicados pela rotina de retenção (em dias). */
export const RETENTION_DAYS = {
  /** IP dos registros de acesso: Marco Civil, art. 15 (6 meses). */
  auditIp: 183,
  /** Linhas da trilha de auditoria (gatilho do banco usa o mesmo prazo). */
  auditRows: 5 * 365,
  /** Notificações já lidas. */
  notificationsRead: 180,
  /** Qualquer notificação. */
  notificationsAll: 365,
  /** Pedidos de participação recusados ou cancelados. */
  closedRequests: 365,
  /** Tokens de redefinição de senha vencidos ou usados. */
  resetTokens: 7,
} as const;

/** Texto exibido no lugar do nome de quem eliminou a conta. */
export const DELETED_USER_NAME = "Usuário removido";
