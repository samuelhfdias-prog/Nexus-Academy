import type { UserRole } from "../../../compartilhado/tipos/projetos";
import {
  createAuditLog,
  getAllUsers,
  getProjects,
  updateUserRole,
  withTransaction,
} from "../../repositorios";

type UsuarioAdministracao = {
  id: number;
  role: UserRole;
};

export async function listarUsuariosAdministracao(page = 1, limit = 20) {
  return getAllUsers(page, limit);
}

export async function alterarPapelUsuarioAdministracao(
  userId: number,
  role: UserRole,
  administrador: UsuarioAdministracao
) {
  await withTransaction(async tx => {
    await updateUserRole(userId, role, tx);
    await createAuditLog(
      {
        entity: "user",
        entityId: userId,
        action: "usuario.alterou_papel",
        actorId: administrador.id,
        payload: JSON.stringify({ role }),
      },
      tx
    );
  });

  return { success: true };
}

export async function listarProjetosAdministracao(page = 1, limit = 20) {
  return getProjects({
    page,
    limit,
    includePrivate: true,
  });
}
