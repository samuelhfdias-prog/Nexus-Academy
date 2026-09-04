import { z } from "zod";
import { THEMATIC_AREAS } from "../const";

export const ATTACHMENT_KINDS = ["plano", "relatorio", "entrega", "outro"] as const;
export const REPORT_KINDS = ["parcial", "final"] as const;
export const REPORT_STATUSES = [
  "pendente",
  "enviado",
  "aprovado",
  "revisao",
  "atrasado",
] as const;
export const REVIEW_ENTITIES = [
  "project",
  "student_project",
  "report",
  "call_application",
] as const;

const AreaTematicaSchema = z.enum(
  THEMATIC_AREAS as unknown as [string, ...string[]]
);

const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data no formato AAAA-MM-DD");

export const CreateAttachmentSchema = z.object({
  projectId: z.number().int().positive("Projeto inválido"),
  kind: z.enum(ATTACHMENT_KINDS),
  title: z.string().min(3).max(180).trim(),
  fileName: z.string().min(3).max(255).trim(),
  contentType: z.string().min(3).max(120).trim(),
  fileSize: z.number().int().min(0).max(8 * 1024 * 1024),
  fileData: z.string().min(4, "Arquivo inválido"),
});

export const CreateReportSchema = z.object({
  projectId: z.number().int().positive("Projeto inválido"),
  kind: z.enum(REPORT_KINDS),
  title: z.string().min(3).max(180).trim(),
  dueDate: DateStringSchema,
});

export const SubmitReportSchema = z.object({
  id: z.number().int().positive("Relatório inválido"),
  content: z.string().min(10).max(8000).trim(),
});

export const ReviewReportSchema = z.object({
  id: z.number().int().positive("Relatório inválido"),
  status: z.enum(["aprovado", "revisao"]),
  reviewNote: z.string().min(3).max(1000).trim(),
});

export const PasswordRecoveryRequestSchema = z.object({
  email: z.string().email("Informe um e-mail válido").max(320),
});

export const PasswordResetSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(128),
});

export const InviteStudentSchema = z.object({
  projectId: z.number().int().positive("Projeto inválido"),
  email: z.string().email("Informe um e-mail válido").max(320),
  message: z.string().max(600).optional(),
});

export const RespondInvitationSchema = z.object({
  id: z.number().int().positive("Convite inválido"),
  accept: z.boolean(),
});

export const ReviewCommentSchema = z.object({
  entity: z.enum(REVIEW_ENTITIES),
  entityId: z.number().int().positive("Item inválido"),
  visibility: z.enum(["interna", "aluno"]).default("aluno"),
  message: z.string().min(3).max(1200).trim(),
});

export const AssignReviewerSchema = z.object({
  projectId: z.number().int().positive("Projeto inválido"),
  reviewerId: z.number().int().positive("Avaliador inválido"),
});

export const CreateResearchGroupSchema = z.object({
  name: z.string().min(3).max(180).trim(),
  description: z.string().max(1200).optional(),
  coordinatorId: z.number().int().positive().optional(),
  lineName: z.string().min(3).max(180).trim(),
  thematicArea: AreaTematicaSchema,
  lineDescription: z.string().max(1200).optional(),
});

export const AdvancedProjectSearchSchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(["ativo", "concluido", "em_pausa", "todos"]).optional(),
  thematicArea: AreaTematicaSchema.optional(),
  skillId: z.number().int().positive().optional(),
  tag: z.string().max(80).optional(),
  periodStart: DateStringSchema.optional(),
  periodEnd: DateStringSchema.optional(),
  advisorId: z.number().int().positive().optional(),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(50).default(12),
});

export type CreateAttachmentInput = z.infer<typeof CreateAttachmentSchema>;
export type CreateReportInput = z.infer<typeof CreateReportSchema>;
export type SubmitReportInput = z.infer<typeof SubmitReportSchema>;
export type ReviewReportInput = z.infer<typeof ReviewReportSchema>;
export type AdvancedProjectSearchInput = z.infer<typeof AdvancedProjectSearchSchema>;
