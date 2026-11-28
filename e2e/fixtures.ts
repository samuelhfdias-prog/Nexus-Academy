/** Dados fixos do ambiente E2E (criados por e2e/prepare-db.ts). */
export const E2E_PORT = 4173;
export const BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

export const ADMIN = {
  email: "admin@e2e.dev",
  password: "senha forte do administrador e2e",
  name: "Admin E2E",
};
export const PROFESSOR = {
  email: "prof@e2e.dev",
  password: "senha forte do professor e2e",
  name: "Professora E2E",
};
export const PROJECT_TITLE = "Rede de sensores para a horta comunitária";
