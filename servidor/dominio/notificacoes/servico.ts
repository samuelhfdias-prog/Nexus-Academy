import {
  getUserNotifications,
  markNotificationsRead,
} from "../../repositorios";

export async function listarNotificacoesDoUsuario(userId: number) {
  return getUserNotifications(userId);
}

export async function marcarNotificacoesComoLidas(userId: number) {
  await markNotificationsRead(userId);
  return { success: true };
}
