import type { UserRole } from "../../../compartilhado/tipos/projetos";
import { getAllUsers, getProjects, updateUserRole } from "../../repositorios";

export async function listarUsuariosAdministracao(page = 1, limit = 20) {
  return getAllUsers(page, limit);
}

export async function alterarPapelUsuarioAdministracao(
  userId: number,
  role: UserRole
) {
  await updateUserRole(userId, role);
  return { success: true };
}

export async function listarProjetosAdministracao(page = 1, limit = 20) {
  return getProjects({
    page,
    limit,
    includePrivate: true,
  });
}
