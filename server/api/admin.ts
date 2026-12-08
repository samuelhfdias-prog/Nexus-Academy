import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "../_core/trpc";
import { toAdminUser } from "../_core/userDto";
import { logger } from "../_core/logger";
import { isDemoAccountEmail, isPublicDemo } from "../_core/demoGuard";
import { createResetLinkForUser } from "../services/passwordResetService";
import { id, pagination } from "./_shared";
import {
  bumpSessionVersion,
  countAdmins,
  getAllUsers,
  getProjects,
  getUserById,
  updateUserRole,
} from "../db";

/** Na demo pública, o admin (de senha pública) não age sobre contas reais. */
async function assertDemoMayManage(userId: number) {
  if (!isPublicDemo()) return;
  const target = await getUserById(userId);
  if (target && !isDemoAccountEmail(target.email)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        "Na demonstração pública, só é possível gerenciar as contas de demonstração.",
    });
  }
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export const adminRouter = router({
  users: adminProcedure.input(pagination).query(async ({ input }) => {
    const { data, total } = await getAllUsers(input.page, input.limit);
    return { data: data.map(toAdminUser), total };
  }),

  /** Altera o papel e revoga as sessões do usuário afetado. */
  updateUserRole: adminProcedure
    .input(
      z.object({ userId: id, role: z.enum(["aluno", "professor", "admin"]) })
    )
    .mutation(async ({ input, ctx }) => {
      if (input.userId === ctx.user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Você não pode alterar o próprio papel.",
        });
      }
      await assertDemoMayManage(input.userId);
      const target = await getUserById(input.userId);
      if (!target)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado",
        });
      if (
        target.role === "admin" &&
        input.role !== "admin" &&
        (await countAdmins()) <= 1
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "O sistema precisa de pelo menos um administrador.",
        });
      }
      await updateUserRole(input.userId, input.role);
      await bumpSessionVersion(input.userId);
      return { success: true };
    }),

  /** Gera um link de redefinição para entregar ao usuário (ex.: sem SMTP configurado). */
  createPasswordResetLink: adminProcedure
    .input(z.object({ userId: id }))
    .mutation(async ({ input, ctx }) => {
      await assertDemoMayManage(input.userId);
      const link = await createResetLinkForUser(input.userId);
      logger.info(
        { adminId: ctx.user.id, userId: input.userId },
        "Admin gerou link de redefinição de senha"
      );
      return link;
    }),

  allProjects: adminProcedure.input(pagination).query(({ input }) =>
    getProjects({
      page: input.page,
      limit: input.limit,
      includePrivate: true,
    })
  ),
});
