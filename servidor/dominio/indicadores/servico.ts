import type { UserRole } from "../../../compartilhado/tipos/projetos";
import { getDashboardStats } from "../../repositorios";

type UsuarioPainel = {
  id: number;
  role: UserRole;
};

export async function obterEstatisticasPainel(usuario: UsuarioPainel) {
  return getDashboardStats(usuario);
}
