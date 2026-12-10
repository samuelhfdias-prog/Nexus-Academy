import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const timestampNow = () =>
  text("createdAt")
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull();
const timestampUpdate = () =>
  text("updatedAt")
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull();

/** CHECK que restringe uma coluna de texto a um conjunto fixo de valores. */
const oneOf = (name: string, column: unknown, values: readonly string[]) =>
  check(
    name,
    sql`${column} IN (${sql.raw(values.map(v => `'${v}'`).join(", "))})`
  );

export const ROLES = ["aluno", "professor", "admin"] as const;
export const PROJECT_STATUS = ["ativo", "concluido", "em_pausa"] as const;
export const APPROVAL_STATUS = [
  "rascunho",
  "pendente_aprovacao",
  "aprovado",
  "rejeitado",
] as const;
export const REQUEST_STATUS = ["pendente", "aprovado", "rejeitado"] as const;
export const TASK_STATUS = ["pendente", "em_andamento", "concluido"] as const;
export const EXPENSE_CATEGORIES = [
  "material",
  "equipamento",
  "software",
  "servicos",
  "viagem",
  "bolsa",
  "outros",
] as const;
export const TIME_ENTRY_STATUS = ["pendente", "aprovado", "rejeitado"] as const;
/** Teto de horas registráveis por pessoa em um mesmo dia (todos os projetos). */
export const MAX_MINUTES_PER_DAY = 16 * 60;
export const SKILL_LEVELS = ["basico", "intermediario", "avancado"] as const;
export const EVENT_TYPES = [
  "marco",
  "entrega",
  "reuniao",
  "publicacao",
  "outro",
] as const;

// ─── Users ───────────────────────────────────────────────────────────────────
export const users = sqliteTable(
  "users",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    openId: text("openId").notNull().unique(),
    name: text("name"),
    email: text("email"),
    loginMethod: text("loginMethod"),
    role: text("role")
      .$type<"aluno" | "professor" | "admin">()
      .default("aluno")
      .notNull(),
    bio: text("bio"),
    avatarUrl: text("avatarUrl"),
    institution: text("institution"),
    course: text("course"),
    semester: integer("semester", { mode: "number" }),
    birthDate: text("birthDate"), // ISO date string YYYY-MM-DD
    // ─── Autenticação Local (Segurança) ───
    passwordHash: text("passwordHash"), // bcrypt hash - NUNCA texto puro
    failedLoginAttempts: integer("failedLoginAttempts", { mode: "number" })
      .default(0)
      .notNull(),
    lockedUntil: integer("lockedUntil", { mode: "timestamp" }),
    lastFailedLogin: integer("lastFailedLogin", { mode: "timestamp" }),
    // Incrementado no logout, troca de papel ou de senha: invalida JWTs antigos.
    sessionVersion: integer("sessionVersion", { mode: "number" })
      .default(0)
      .notNull(),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
    lastSignedIn: text("lastSignedIn")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    // ─── LGPD ───
    /** Versão da Política de Privacidade de que o titular declarou ciência. */
    privacyVersion: text("privacyVersion"),
    privacyAcceptedAt: text("privacyAcceptedAt"),
    /** Conta eliminada a pedido do titular: dados pessoais anonimizados. */
    deletedAt: text("deletedAt"),
  },
  t => [
    // E-mail único sem diferenciar maiúsculas (NULL continua permitido para contas sem e-mail).
    uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`),
    oneOf("users_role_check", t.role, ROLES),
  ]
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Skills (Competências) ────────────────────────────────────────────────────
export const skills = sqliteTable("skills", {
  id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  category: text("category"),
  createdAt: timestampNow(),
});

export type Skill = typeof skills.$inferSelect;
export type InsertSkill = typeof skills.$inferInsert;

// ─── User Skills ──────────────────────────────────────────────────────────────
export const userSkills = sqliteTable(
  "user_skills",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skillId: integer("skillId", { mode: "number" })
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    level: text("level")
      .$type<"basico" | "intermediario" | "avancado">()
      .default("basico")
      .notNull(),
    createdAt: timestampNow(),
  },
  t => [
    index("user_skills_user_idx").on(t.userId),
    uniqueIndex("user_skills_user_skill_unique").on(t.userId, t.skillId),
    oneOf("user_skills_level_check", t.level, SKILL_LEVELS),
  ]
);

export type UserSkill = typeof userSkills.$inferSelect;
export type InsertUserSkill = typeof userSkills.$inferInsert;

// ─── Projects (Projetos de Professores / PD&I) ────────────────────────────────
export const projects = sqliteTable(
  "projects",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    thematicArea: text("thematicArea").notNull(),

    // Lifecycle status (ativo, concluído, pausa)
    status: text("status")
      .$type<"ativo" | "concluido" | "em_pausa">()
      .default("ativo")
      .notNull(),

    // Approval workflow status (para professores submeterem e admins aprovarem)
    approvalStatus: text("approvalStatus")
      .$type<"rascunho" | "pendente_aprovacao" | "aprovado" | "rejeitado">()
      .default("rascunho")
      .notNull(),

    ownerId: integer("ownerId", { mode: "number" })
      .notNull()
      .references(() => users.id),
    startDate: text("startDate").notNull(),
    endDate: text("endDate"),
    imageUrl: text("imageUrl"),
    tags: text("tags"), // JSON array stored as text
    maxMembers: integer("maxMembers", { mode: "number" }).default(10),
    isPublic: integer("isPublic", { mode: "boolean" }).default(true).notNull(),

    // Approval tracking
    submittedAt: text("submittedAt"), // When submitted for approval
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reviewedAt: text("reviewedAt"),
    rejectionReason: text("rejectionReason"), // Why was it rejected

    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("projects_owner_idx").on(t.ownerId),
    index("projects_status_idx").on(t.status),
    index("projects_approval_idx").on(t.approvalStatus),
    index("projects_area_idx").on(t.thematicArea),
    index("projects_reviewed_by_idx").on(t.reviewedBy),
    // Listagem pública: filtra por visibilidade/aprovação/status e ordena por data.
    index("projects_listing_idx").on(
      t.isPublic,
      t.approvalStatus,
      t.status,
      t.createdAt
    ),
    oneOf("projects_status_check", t.status, PROJECT_STATUS),
    oneOf("projects_approval_check", t.approvalStatus, APPROVAL_STATUS),
    check(
      "projects_max_members_check",
      sql`${t.maxMembers} IS NULL OR (${t.maxMembers} BETWEEN 1 AND 100)`
    ),
  ]
);

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

// ─── Student Projects (Projetos Propostos por Alunos) ──────────────────────────
/**
 * Projetos criados por alunos que precisam de aprovação de um professor.
 * Uma vez aprovado, um projeto de aluno pode se tornar um projeto oficial.
 * Isso incentiva alunos a proporem ideias de P&I.
 */
export const studentProjects = sqliteTable(
  "student_projects",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    thematicArea: text("thematicArea").notNull(),

    // Aluno propositor
    studentId: integer("studentId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Approval workflow
    status: text("status")
      .$type<"rascunho" | "pendente_aprovacao" | "aprovado" | "rejeitado">()
      .default("rascunho")
      .notNull(),
    submittedAt: text("submittedAt"), // When submitted for review
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ), // Professor que aprovou/rejeitou
    reviewedAt: text("reviewedAt"),
    rejectionReason: text("rejectionReason"),

    // When approved, link to the official project created from this proposal
    linkedProjectId: integer("linkedProjectId", { mode: "number" }).references(
      () => projects.id,
      { onDelete: "set null" }
    ),

    tags: text("tags"), // JSON array
    suggestedMaxMembers: integer("suggestedMaxMembers", {
      mode: "number",
    }).default(5),

    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("student_projects_student_idx").on(t.studentId),
    index("student_projects_status_idx").on(t.status),
    index("student_projects_area_idx").on(t.thematicArea),
    index("student_projects_reviewed_by_idx").on(t.reviewedBy),
    index("student_projects_linked_idx").on(t.linkedProjectId),
    oneOf("student_projects_status_check", t.status, APPROVAL_STATUS),
  ]
);

export type StudentProject = typeof studentProjects.$inferSelect;
export type InsertStudentProject = typeof studentProjects.$inferInsert;

// ─── Project Skills (Demandas) ────────────────────────────────────────────────
export const projectSkills = sqliteTable(
  "project_skills",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    skillId: integer("skillId", { mode: "number" })
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    required: integer("required", { mode: "boolean" }).default(true).notNull(),
    createdAt: timestampNow(),
  },
  t => [
    index("project_skills_project_idx").on(t.projectId),
    uniqueIndex("project_skills_project_skill_unique").on(
      t.projectId,
      t.skillId
    ),
  ]
);

export type ProjectSkill = typeof projectSkills.$inferSelect;
export type InsertProjectSkill = typeof projectSkills.$inferInsert;

// ─── Project Members ──────────────────────────────────────────────────────────
export const projectMembers = sqliteTable(
  "project_members",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    memberRole: text("memberRole").default("membro"),
    joinedAt: text("joinedAt")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  t => [
    index("project_members_project_idx").on(t.projectId),
    index("project_members_user_idx").on(t.userId),
    uniqueIndex("project_members_project_user_unique").on(
      t.projectId,
      t.userId
    ),
  ]
);

export type ProjectMember = typeof projectMembers.$inferSelect;
export type InsertProjectMember = typeof projectMembers.$inferInsert;

// ─── Participation Requests ───────────────────────────────────────────────────
export const participationRequests = sqliteTable(
  "participation_requests",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message"),
    status: text("status")
      .$type<"pendente" | "aprovado" | "rejeitado">()
      .default("pendente")
      .notNull(),
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id
    ),
    reviewedAt: text("reviewedAt"),
    createdAt: timestampNow(),
  },
  t => [
    index("participation_requests_project_idx").on(t.projectId),
    index("participation_requests_user_idx").on(t.userId),
    index("participation_requests_project_status_idx").on(
      t.projectId,
      t.status
    ),
    // No máximo UMA solicitação pendente por usuário e projeto (o histórico pode ter várias).
    uniqueIndex("participation_requests_pending_unique")
      .on(t.projectId, t.userId)
      .where(sql`status = 'pendente'`),
    oneOf("participation_requests_status_check", t.status, REQUEST_STATUS),
  ]
);

export type ParticipationRequest = typeof participationRequests.$inferSelect;
export type InsertParticipationRequest =
  typeof participationRequests.$inferInsert;

// ─── Project Timeline ─────────────────────────────────────────────────────────
export const projectTimeline = sqliteTable(
  "project_timeline",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    eventDate: text("eventDate").notNull(),
    eventType: text("eventType")
      .$type<"marco" | "entrega" | "reuniao" | "publicacao" | "outro">()
      .default("outro")
      .notNull(),
    createdBy: integer("createdBy", { mode: "number" })
      .notNull()
      .references(() => users.id),
    createdAt: timestampNow(),
  },
  t => [
    index("project_timeline_project_idx").on(t.projectId),
    oneOf("project_timeline_type_check", t.eventType, EVENT_TYPES),
  ]
);

export type ProjectTimeline = typeof projectTimeline.$inferSelect;
export type InsertProjectTimeline = typeof projectTimeline.$inferInsert;

// ─── Notifications ────────────────────────────────────────────────────────────
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    message: text("message").notNull(),
    read: integer("read", { mode: "boolean" }).default(false).notNull(),
    /** Caminho interno relacionado (ex.: /projetos/12). Sempre relativo. */
    link: text("link"),
    createdAt: timestampNow(),
  },
  t => [
    index("notifications_user_idx").on(t.userId),
    // Paginação por cursor (id decrescente) e contagem de não lidas por usuário.
    index("notifications_user_id_idx").on(t.userId, t.id),
    index("notifications_user_read_idx").on(t.userId, t.read),
  ]
);

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

// ─── Project Tasks ────────────────────────────────────────────────────────────
export const projectTasks = sqliteTable(
  "project_tasks",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status")
      .$type<"pendente" | "em_andamento" | "concluido">()
      .default("pendente")
      .notNull(),
    assignedTo: integer("assignedTo", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdBy: integer("createdBy", { mode: "number" })
      .notNull()
      .references(() => users.id),
    dueDate: text("dueDate"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("project_tasks_project_idx").on(t.projectId),
    index("project_tasks_assigned_idx").on(t.assignedTo),
    oneOf("project_tasks_status_check", t.status, TASK_STATUS),
  ]
);

export type ProjectTask = typeof projectTasks.$inferSelect;
export type InsertProjectTask = typeof projectTasks.$inferInsert;

// ─── Password Reset Tokens ────────────────────────────────────────────────────
/**
 * Tokens de redefinição de senha. Guarda apenas o SHA-256 do token: quem lê o
 * banco não consegue usar o link. Uso único e validade curta (30 min).
 */
export const passwordResetTokens = sqliteTable(
  "password_reset_tokens",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("tokenHash").notNull().unique(),
    expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
    usedAt: integer("usedAt", { mode: "timestamp" }),
    createdAt: timestampNow(),
  },
  t => [index("password_reset_tokens_user_idx").on(t.userId)]
);

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

// ─── Rate limit compartilhado ─────────────────────────────────────────────────
/**
 * Contadores de rate limit (janela fixa) guardados no banco, para que o limite
 * valha entre várias instâncias (serverless, réplicas). Usado quando o banco é
 * remoto ou RATE_LIMIT_STORE=db; com uma instância e SQLite local, a memória basta.
 */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count", { mode: "number" }).notNull(),
  /** Fim da janela, em ms desde a época. */
  resetAt: integer("resetAt", { mode: "number" }).notNull(),
});

// ─── Financeiro do projeto ────────────────────────────────────────────────────
/** Orçamento previsto (opcional) de um projeto. Valores em centavos. */
export const projectBudgets = sqliteTable(
  "project_budgets",
  {
    projectId: integer("projectId", { mode: "number" })
      .primaryKey()
      .references(() => projects.id, { onDelete: "cascade" }),
    budgetCents: integer("budgetCents", { mode: "number" }).notNull(),
    updatedBy: integer("updatedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    updatedAt: timestampUpdate(),
  },
  t => [check("project_budgets_nonneg", sql`${t.budgetCents} >= 0`)]
);

/** Gastos/custos lançados no projeto. Valores em centavos (inteiros, sem float). */
export const projectExpenses = sqliteTable(
  "project_expenses",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    category: text("category")
      .$type<(typeof EXPENSE_CATEGORIES)[number]>()
      .notNull(),
    description: text("description").notNull(),
    supplier: text("supplier"),
    amountCents: integer("amountCents", { mode: "number" }).notNull(),
    /** Data do gasto (AAAA-MM-DD). */
    spentOn: text("spentOn").notNull(),
    notes: text("notes"),
    /** Nº da nota fiscal, recibo ou outro documento que comprova o gasto. */
    documentNumber: text("documentNumber"),
    /** Link (http/https) para o comprovante digitalizado. */
    receiptUrl: text("receiptUrl"),
    createdBy: integer("createdBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("project_expenses_project_date_idx").on(t.projectId, t.spentOn),
    check("project_expenses_amount_positive", sql`${t.amountCents} > 0`),
    oneOf("project_expenses_category_check", t.category, EXPENSE_CATEGORIES),
  ]
);

export type ProjectExpense = typeof projectExpenses.$inferSelect;
export type InsertProjectExpense = typeof projectExpenses.$inferInsert;

// ─── Horas de dedicação ───────────────────────────────────────────────────────
/**
 * Horas que um participante registra em um projeto. Só entram no relatório de
 * participação depois de aprovadas pelo responsável (quem registra não aprova).
 */
export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: integer("taskId", { mode: "number" }).references(
      () => projectTasks.id,
      { onDelete: "set null" }
    ),
    /** Dia em que o trabalho foi feito (AAAA-MM-DD). */
    workDate: text("workDate").notNull(),
    minutes: integer("minutes", { mode: "number" }).notNull(),
    /** Horário de início (HH:MM, opcional); o fim é início + minutos. */
    startTime: text("startTime"),
    description: text("description").notNull(),
    /** Link (http/https) que comprova a atividade: commit, documento, foto, vídeo. */
    evidenceUrl: text("evidenceUrl"),
    status: text("status")
      .$type<(typeof TIME_ENTRY_STATUS)[number]>()
      .default("pendente")
      .notNull(),
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reviewedAt: text("reviewedAt"),
    reviewNote: text("reviewNote"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("time_entries_project_status_idx").on(t.projectId, t.status),
    index("time_entries_user_date_idx").on(t.userId, t.workDate),
    check(
      "time_entries_minutes_range",
      sql`${t.minutes} BETWEEN 1 AND ${sql.raw(String(MAX_MINUTES_PER_DAY))}`
    ),
    oneOf("time_entries_status_check", t.status, TIME_ENTRY_STATUS),
  ]
);

export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = typeof timeEntries.$inferInsert;

// ─── Relatórios de participação emitidos ──────────────────────────────────────
/**
 * Cada PDF emitido guarda um instantâneo (JSON) e seu SHA-256. A página pública
 * /verificar/:codigo mostra o instantâneo e confere o hash: quem alterar o PDF
 * não consegue alterar o que o servidor devolve.
 */
export const participationReports = sqliteTable(
  "participation_reports",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    code: text("code").notNull().unique(),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    payload: text("payload").notNull(),
    payloadHash: text("payloadHash").notNull(),
    issuedAt: text("issuedAt")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    revokedAt: text("revokedAt"),
  },
  t => [index("participation_reports_user_idx").on(t.userId)]
);

export type ParticipationReport = typeof participationReports.$inferSelect;

// ─── Trilha de auditoria (LGPD art. 37; Marco Civil art. 15) ─────────────────
/**
 * Registro das operações sensíveis: quem fez, o quê, sobre qual recurso e
 * quando. Só IDs e metadados (nunca e-mail, senha ou textos livres).
 * Imutável por gatilhos (0007): só o IP pode ser apagado (retenção) e linhas
 * só saem depois do prazo de guarda.
 */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    at: text("at")
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    actorId: integer("actorId", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetType: text("targetType"),
    targetId: integer("targetId", { mode: "number" }),
    projectId: integer("projectId", { mode: "number" }),
    /** Endereço IP (registro de acesso); apagado ao fim da retenção. */
    ip: text("ip"),
    /** JSON pequeno e sem dados pessoais (ex.: papel anterior e novo). */
    meta: text("meta"),
  },
  t => [
    index("audit_log_at_idx").on(t.at),
    index("audit_log_actor_idx").on(t.actorId, t.at),
    index("audit_log_action_idx").on(t.action, t.at),
  ]
);

export type AuditLog = typeof auditLog.$inferSelect;
