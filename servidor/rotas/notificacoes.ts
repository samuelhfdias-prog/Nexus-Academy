import { protectedProcedure, router } from "../_core/trpc";
import {
  listarNotificacoesDoUsuario,
  marcarNotificacoesComoLidas,
} from "../dominio/notificacoes/servico";

export const notificationsRouter = router({
  listMine: protectedProcedure.query(async ({ ctx }) =>
    listarNotificacoesDoUsuario(ctx.user.id)
  ),

  markAsRead: protectedProcedure.mutation(async ({ ctx }) =>
    marcarNotificacoesComoLidas(ctx.user.id)
  ),
});
