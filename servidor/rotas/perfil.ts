import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  atualizarPerfilUsuario,
  obterPerfilUsuario,
} from "../dominio/perfil/servico";

export const profileRouter = router({
  get: protectedProcedure
    .input(z.object({ userId: z.number().optional() }))
    .query(async ({ input, ctx }) =>
      obterPerfilUsuario(input.userId ?? ctx.user.id)
    ),

  update: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255).optional(),
        bio: z.string().max(500).optional(),
        institution: z.string().max(255).optional(),
        course: z.string().max(255).optional(),
        semester: z.number().min(1).max(12).optional(),
        birthDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato inválido. Use AAAA-MM-DD")
          .optional()
          .nullable(),
        orcid: z.string().max(32).optional().nullable(),
        lattesUrl: z.string().url("Informe uma URL válida").optional().nullable().or(z.literal("")),
        researchGateUrl: z.string().url("Informe uma URL válida").optional().nullable().or(z.literal("")),
        publicProfile: z.boolean().optional(),
        weeklyDigestEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) =>
      atualizarPerfilUsuario(ctx.user.id, input)
    ),
});
