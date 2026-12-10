/** Catálogo das ações registradas na trilha de auditoria (rótulos da UI). */
export const AUDIT_ACTIONS = {
  "auth.login": "Entrou no sistema",
  "auth.login_failed": "Tentativa de login falhou",
  "auth.logout": "Saiu do sistema",
  "auth.register": "Criou a conta",
  "auth.password_reset": "Redefiniu a senha",
  "admin.role_changed": "Alterou o papel de um usuário",
  "admin.reset_link_created": "Gerou link de redefinição de senha",
  "admin.audit_exported": "Exportou a trilha de auditoria",
  "privacy.policy_accepted": "Declarou ciência da Política de Privacidade",
  "privacy.data_exported": "Baixou os próprios dados",
  "privacy.account_deleted": "Eliminou a própria conta",
  "privacy.retention_run": "Executou a rotina de retenção",
  "project.approved": "Aprovou um projeto",
  "project.rejected": "Rejeitou um projeto",
  "project.deleted": "Excluiu um projeto",
  "project.member_added": "Adicionou membro a um projeto",
  "project.member_removed": "Removeu membro de um projeto",
  "request.reviewed": "Analisou pedido de participação",
  "student_project.reviewed": "Analisou proposta de aluno",
  "time_entry.reviewed": "Analisou registro de horas",
  "finance.budget_set": "Definiu o orçamento",
  "finance.expense_created": "Lançou um gasto",
  "finance.expense_updated": "Alterou um gasto",
  "finance.expense_deleted": "Excluiu um gasto",
  "report.issued": "Emitiu comprovante de participação",
  "report.revoked": "Revogou comprovante de participação",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;
export const AUDIT_ACTION_KEYS = Object.keys(AUDIT_ACTIONS) as [
  AuditAction,
  ...AuditAction[],
];
