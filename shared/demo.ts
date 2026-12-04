/**
 * Contas do modo demonstração (deploy serverless efêmero). A senha padrão é
 * pública de propósito: só vale para dados de exemplo, recriados a cada
 * inicialização. Defina DEMO_PASSWORD para usar outra.
 */
export const DEMO_DEFAULT_PASSWORD = "demonstracao nexus academic";
export const DEMO_EMAIL_DOMAIN = "demo.nexus";
export const DEMO_ACCOUNTS = [
  {
    role: "admin",
    email: `admin@${DEMO_EMAIL_DOMAIN}`,
    label: "Administração",
  },
  {
    role: "professor",
    email: `professora@${DEMO_EMAIL_DOMAIN}`,
    label: "Professora",
  },
  { role: "aluno", email: `aluno@${DEMO_EMAIL_DOMAIN}`, label: "Aluno" },
] as const;
