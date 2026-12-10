import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { toPublicUser, toSelfUser } from "../_core/userDto";
import { id, trimmed } from "./_shared";
import {
  getUserById,
  getUserProjects,
  getUserSkills,
  shareAnyProject,
  updateUser,
} from "../db";

// ─── Profile ──────────────────────────────────────────────────────────────────
export const profileRouter = router({
  get: protectedProcedure
    .input(z.object({ userId: id.optional() }))
    .query(async ({ input, ctx }) => {
      const userId = input.userId ?? ctx.user.id;
      const isSelf = userId === ctx.user.id;
      const user = isSelf ? ctx.user : await getUserById(userId);
      if (!user)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado",
        });
      // Sem isto, qualquer conta recém-criada (o cadastro é aberto) percorria
      // os IDs e copiava nome, curso, bio e competências de todos os alunos.
      // Perfil de terceiro: professores/admins, perfis de docentes, ou quem
      // trabalha junto em algum projeto.
      if (!isSelf) {
        const staff = (r: string) => r === "professor" || r === "admin";
        const allowed =
          staff(ctx.user.role) ||
          staff(user.role) ||
          (await shareAnyProject(ctx.user.id, userId));
        if (!allowed)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Usuário não encontrado",
          });
      }

      const [skills, projects] = await Promise.all([
        getUserSkills(userId),
        getUserProjects(userId, !isSelf),
      ]);
      // União discriminada: e-mail e nascimento só existem quando isSelf === true.
      return isSelf
        ? { isSelf: true as const, user: toSelfUser(user), skills, projects }
        : {
            isSelf: false as const,
            user: toPublicUser(user),
            skills,
            projects,
          };
    }),

  update: protectedProcedure
    .input(
      z.object({
        name: trimmed(1, 255).optional(),
        bio: z.string().trim().max(500).optional(),
        institution: z.string().trim().max(255).optional(),
        course: z.string().trim().max(255).optional(),
        semester: z.number().int().min(1).max(12).optional(),
        birthDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato inválido. Use AAAA-MM-DD")
          .optional()
          .nullable(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await updateUser(ctx.user.id, input);
      return { success: true };
    }),
});
