import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { SKILL_CATEGORIES } from "@shared/const";
import {
  adminProcedure,
  professorProcedure,
  protectedProcedure,
  publicProcedure,
  router,
} from "../_core/trpc";
import { id, trimmed } from "./_shared";
import {
  addUserSkill,
  createSkill,
  deleteSkill,
  getAllSkills,
  getUserSkills,
  removeUserSkill,
} from "../db";

// ─── Skills ───────────────────────────────────────────────────────────────────
export const skillsRouter = router({
  list: publicProcedure.query(() => getAllSkills()),

  create: professorProcedure
    .input(
      z.object({
        name: trimmed(1, 100),
        category: z
          .enum(SKILL_CATEGORIES as unknown as [string, ...string[]])
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        await createSkill(input);
      } catch {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Já existe uma competência com este nome.",
        });
      }
      return { success: true };
    }),

  /** Competências são globais: só admin remove (afeta perfis e projetos de todos). */
  delete: adminProcedure
    .input(z.object({ skillId: id }))
    .mutation(async ({ input }) => {
      await deleteSkill(input.skillId);
      return { success: true };
    }),

  mySkills: protectedProcedure.query(({ ctx }) => getUserSkills(ctx.user.id)),

  addToProfile: protectedProcedure
    .input(
      z.object({
        skillId: id,
        level: z
          .enum(["basico", "intermediario", "avancado"])
          .default("basico"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await addUserSkill({
        userId: ctx.user.id,
        skillId: input.skillId,
        level: input.level,
      });
      return { success: true };
    }),

  removeFromProfile: protectedProcedure
    .input(z.object({ skillId: id }))
    .mutation(async ({ input, ctx }) => {
      await removeUserSkill(ctx.user.id, input.skillId);
      return { success: true };
    }),
});
