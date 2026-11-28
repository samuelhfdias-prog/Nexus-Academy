import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { id } from "./_shared";
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../db";

// ─── Notifications ────────────────────────────────────────────────────────────
export const notificationsRouter = router({
  /** Paginação por cursor: passe `nextCursor` da página anterior. */
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().int().min(1).max(50).default(20),
        cursor: id.optional(),
      })
    )
    .query(({ input, ctx }) =>
      listNotifications(ctx.user.id, input.limit, input.cursor)
    ),

  unreadCount: protectedProcedure.query(({ ctx }) =>
    countUnreadNotifications(ctx.user.id)
  ),

  markAsRead: protectedProcedure
    .input(z.object({ id }))
    .mutation(async ({ input, ctx }) => {
      const ok = await markNotificationRead(ctx.user.id, input.id);
      if (!ok)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Notificação não encontrada",
        });
      return { success: true };
    }),

  markAllAsRead: protectedProcedure.mutation(async ({ ctx }) => {
    await markAllNotificationsRead(ctx.user.id);
    return { success: true };
  }),
});
