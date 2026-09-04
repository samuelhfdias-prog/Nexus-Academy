import { z } from "zod";
import { THEMATIC_AREAS } from "../const";

export const CALL_CATEGORIES = [
  "bolsa",
  "evento",
  "vaga",
  "edital",
  "oficina",
] as const;

export const CALL_STATUSES = ["rascunho", "publicado", "encerrado"] as const;

export const CALL_APPLICATION_STATUSES = [
  "enviada",
  "em_analise",
  "aprovada",
  "rejeitada",
] as const;

export type CallCategory = (typeof CALL_CATEGORIES)[number];
export type CallStatus = (typeof CALL_STATUSES)[number];
export type CallApplicationStatus = (typeof CALL_APPLICATION_STATUSES)[number];

const AreaTematicaSchema = z.enum(
  THEMATIC_AREAS as unknown as [string, ...string[]]
);

const DateStringSchema = z.string().min(1, "Informe uma data válida");

const PeriodSchema = z
  .object({
    startsAt: DateStringSchema,
    endsAt: DateStringSchema,
  })
  .refine(data => new Date(data.startsAt) <= new Date(data.endsAt), {
    message: "A data final deve ser posterior ao início da chamada",
    path: ["endsAt"],
  });

const CallFieldsSchema = z.object({
  title: z
    .string()
    .min(3, "Título deve ter no mínimo 3 caracteres")
    .max(180, "Título deve ter no máximo 180 caracteres")
    .trim(),
  summary: z
    .string()
    .min(10, "Resumo deve ter no mínimo 10 caracteres")
    .max(280, "Resumo deve ter no máximo 280 caracteres")
    .trim(),
  description: z
    .string()
    .min(20, "Descrição deve ter no mínimo 20 caracteres")
    .max(5000, "Descrição deve ter no máximo 5000 caracteres")
    .trim(),
  category: z.enum(CALL_CATEGORIES),
  status: z.enum(CALL_STATUSES).default("publicado"),
  thematicArea: AreaTematicaSchema.optional().nullable(),
  submissionUrl: z
    .string()
    .url("Informe uma URL válida")
    .optional()
    .or(z.literal("")),
  contactEmail: z
    .string()
    .email("Informe um e-mail válido")
    .optional()
    .or(z.literal("")),
  maxSlots: z.number().int().positive().max(500).optional().nullable(),
});

export const CreateCallInputSchema = CallFieldsSchema.and(PeriodSchema);

export type CreateCallInput = z.infer<typeof CreateCallInputSchema>;

export const UpdateCallInputSchema = CallFieldsSchema.partial().extend({
  id: z.number().int().positive("ID da chamada inválido"),
  startsAt: DateStringSchema.optional(),
  endsAt: DateStringSchema.optional(),
});

export type UpdateCallInput = z.infer<typeof UpdateCallInputSchema>;

export const ListCallsQuerySchema = z.object({
  category: z.enum(CALL_CATEGORIES).optional(),
  status: z.enum(CALL_STATUSES).optional(),
  thematicArea: AreaTematicaSchema.optional(),
  search: z.string().max(120).optional(),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(50).default(12),
});

export type ListCallsQuery = z.infer<typeof ListCallsQuerySchema>;

export const ApplyToCallSchema = z.object({
  callId: z.number().int().positive("ID da chamada inválido"),
  message: z
    .string()
    .max(600, "Mensagem deve ter no máximo 600 caracteres")
    .optional(),
});

export const ReviewCallApplicationSchema = z.object({
  applicationId: z.number().int().positive("ID da inscrição inválido"),
  approved: z.boolean(),
  note: z.string().max(600, "Observação deve ter no máximo 600 caracteres").optional(),
});
