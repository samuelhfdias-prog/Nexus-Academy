import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const timestampNow = () =>
  text("createdAt")
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
    .notNull();
const timestampUpdate = () =>
  text("updatedAt")
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
    .notNull();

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
    orcid: text("orcid"),
    lattesUrl: text("lattesUrl"),
    researchGateUrl: text("researchGateUrl"),
    publicProfile: integer("publicProfile", { mode: "boolean" })
      .default(true)
      .notNull(),
    weeklyDigestEnabled: integer("weeklyDigestEnabled", { mode: "boolean" })
      .default(true)
      .notNull(),
    lastDigestSentAt: text("lastDigestSentAt"),
    // ─── Autenticação Local (Segurança) ───
    passwordHash: text("passwordHash"), // bcrypt hash - NUNCA texto puro
    failedLoginAttempts: integer("failedLoginAttempts", { mode: "number" })
      .default(0)
      .notNull(),
    lockedUntil: integer("lockedUntil", { mode: "timestamp" }),
    lastFailedLogin: integer("lastFailedLogin", { mode: "timestamp" }),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
    lastSignedIn: text("lastSignedIn")
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .notNull(),
  },
  t => [
    uniqueIndex("users_email_unique")
      .on(t.email)
      .where(sql`${t.email} IS NOT NULL`),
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

// ─── Tags ────────────────────────────────────────────────────────────────────
export const tags = sqliteTable(
  "tags",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    normalizedName: text("normalizedName").notNull().unique(),
    createdAt: timestampNow(),
  },
  t => [
    uniqueIndex("tags_normalized_name_unique").on(t.normalizedName),
    index("tags_name_idx").on(t.name),
  ]
);

export type Tag = typeof tags.$inferSelect;
export type InsertTag = typeof tags.$inferInsert;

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
    deletedAt: text("deletedAt"),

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
    index("projects_lookup_idx").on(
      t.approvalStatus,
      t.isPublic,
      t.status,
      t.createdAt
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
    deletedAt: text("deletedAt"),

    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("student_projects_student_idx").on(t.studentId),
    index("student_projects_status_idx").on(t.status),
    index("student_projects_area_idx").on(t.thematicArea),
    index("student_projects_reviewed_by_idx").on(t.reviewedBy),
    index("student_projects_linked_idx").on(t.linkedProjectId),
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

// ─── Tags de Projetos ────────────────────────────────────────────────────────
export const projectTags = sqliteTable(
  "project_tags",
  {
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    tagId: integer("tagId", { mode: "number" })
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
    createdAt: timestampNow(),
  },
  t => [
    index("project_tags_project_idx").on(t.projectId),
    index("project_tags_tag_idx").on(t.tagId),
    uniqueIndex("project_tags_project_tag_unique").on(t.projectId, t.tagId),
  ]
);

export type ProjectTag = typeof projectTags.$inferSelect;
export type InsertProjectTag = typeof projectTags.$inferInsert;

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
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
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
    uniqueIndex("participation_requests_pending_unique")
      .on(t.projectId, t.userId)
      .where(sql`${t.status} = 'pendente'`),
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
  t => [index("project_timeline_project_idx").on(t.projectId)]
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
    createdAt: timestampNow(),
  },
  t => [index("notifications_user_idx").on(t.userId)]
);

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

// ─── Auditoria ───────────────────────────────────────────────────────────────
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    entity: text("entity").notNull(),
    entityId: integer("entityId", { mode: "number" }),
    action: text("action").notNull(),
    actorId: integer("actorId", { mode: "number" }).references(() => users.id, {
      onDelete: "set null",
    }),
    payload: text("payload"),
    createdAt: timestampNow(),
  },
  t => [
    index("audit_log_entity_idx").on(t.entity, t.entityId),
    index("audit_log_actor_idx").on(t.actorId),
    index("audit_log_created_at_idx").on(t.createdAt),
  ]
);

export type AuditLog = typeof auditLog.$inferSelect;
export type InsertAuditLog = typeof auditLog.$inferInsert;

// ─── Calls (Editais e Chamadas) ───────────────────────────────────────────────
export const calls = sqliteTable(
  "calls",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    category: text("category")
      .$type<"bolsa" | "evento" | "vaga" | "edital" | "oficina">()
      .notNull(),
    status: text("status")
      .$type<"rascunho" | "publicado" | "encerrado">()
      .default("rascunho")
      .notNull(),
    thematicArea: text("thematicArea"),
    startsAt: text("startsAt").notNull(),
    endsAt: text("endsAt").notNull(),
    submissionUrl: text("submissionUrl"),
    contactEmail: text("contactEmail"),
    maxSlots: integer("maxSlots", { mode: "number" }),
    createdBy: integer("createdBy", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deletedAt: text("deletedAt"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("calls_status_idx").on(t.status),
    index("calls_category_idx").on(t.category),
    index("calls_period_idx").on(t.startsAt, t.endsAt),
    index("calls_created_by_idx").on(t.createdBy),
  ]
);

export type Call = typeof calls.$inferSelect;
export type InsertCall = typeof calls.$inferInsert;

// ─── Call Applications (Interesse do aluno) ──────────────────────────────────
export const callApplications = sqliteTable(
  "call_applications",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    callId: integer("callId", { mode: "number" })
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message"),
    status: text("status")
      .$type<"enviada" | "em_analise" | "aprovada" | "rejeitada">()
      .default("enviada")
      .notNull(),
    reviewNote: text("reviewNote"),
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reviewedAt: text("reviewedAt"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("call_applications_call_idx").on(t.callId),
    index("call_applications_user_idx").on(t.userId),
    index("call_applications_status_idx").on(t.status),
    uniqueIndex("call_applications_call_user_unique").on(t.callId, t.userId),
  ]
);

export type CallApplication = typeof callApplications.$inferSelect;
export type InsertCallApplication = typeof callApplications.$inferInsert;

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
    deletedAt: text("deletedAt"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("project_tasks_project_idx").on(t.projectId),
    index("project_tasks_assigned_idx").on(t.assignedTo),
  ]
);

export type ProjectTask = typeof projectTasks.$inferSelect;
export type InsertProjectTask = typeof projectTasks.$inferInsert;

// ─── Project Attachments (Planos, Relatórios e Entregas) ─────────────────────
export const projectAttachments = sqliteTable(
  "project_attachments",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    uploadedBy: integer("uploadedBy", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind")
      .$type<"plano" | "relatorio" | "entrega" | "outro">()
      .default("outro")
      .notNull(),
    title: text("title").notNull(),
    fileName: text("fileName").notNull(),
    contentType: text("contentType").notNull(),
    fileSize: integer("fileSize", { mode: "number" }).default(0).notNull(),
    fileData: text("fileData").notNull(),
    deletedAt: text("deletedAt"),
    createdAt: timestampNow(),
  },
  t => [
    index("project_attachments_project_idx").on(t.projectId),
    index("project_attachments_kind_idx").on(t.kind),
    index("project_attachments_uploaded_by_idx").on(t.uploadedBy),
  ]
);

export type ProjectAttachment = typeof projectAttachments.$inferSelect;
export type InsertProjectAttachment = typeof projectAttachments.$inferInsert;

// ─── Project Reports (Parciais e Finais) ─────────────────────────────────────
export const projectReports = sqliteTable(
  "project_reports",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"parcial" | "final">().notNull(),
    title: text("title").notNull(),
    content: text("content"),
    dueDate: text("dueDate").notNull(),
    status: text("status")
      .$type<"pendente" | "enviado" | "aprovado" | "revisao" | "atrasado">()
      .default("pendente")
      .notNull(),
    submittedBy: integer("submittedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    submittedAt: text("submittedAt"),
    reviewedBy: integer("reviewedBy", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reviewedAt: text("reviewedAt"),
    reviewNote: text("reviewNote"),
    deletedAt: text("deletedAt"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("project_reports_project_idx").on(t.projectId),
    index("project_reports_due_idx").on(t.dueDate),
    index("project_reports_status_idx").on(t.status),
  ]
);

export type ProjectReport = typeof projectReports.$inferSelect;
export type InsertProjectReport = typeof projectReports.$inferInsert;

// ─── Password Recovery ───────────────────────────────────────────────────────
export const passwordResetTokens = sqliteTable(
  "password_reset_tokens",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    userId: integer("userId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("tokenHash").notNull().unique(),
    expiresAt: text("expiresAt").notNull(),
    usedAt: text("usedAt"),
    createdAt: timestampNow(),
  },
  t => [
    index("password_reset_user_idx").on(t.userId),
    index("password_reset_expires_idx").on(t.expiresAt),
  ]
);

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokens.$inferInsert;

export const emailOutbox = sqliteTable(
  "email_outbox",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    toEmail: text("toEmail").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status")
      .$type<"pendente" | "enviado" | "falhou">()
      .default("pendente")
      .notNull(),
    sentAt: text("sentAt"),
    createdAt: timestampNow(),
  },
  t => [index("email_outbox_to_idx").on(t.toEmail)]
);

export type EmailOutbox = typeof emailOutbox.$inferSelect;
export type InsertEmailOutbox = typeof emailOutbox.$inferInsert;

// ─── Direct Invitations ──────────────────────────────────────────────────────
export const projectInvitations = sqliteTable(
  "project_invitations",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    invitedBy: integer("invitedBy", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    invitedUserId: integer("invitedUserId", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    invitedEmail: text("invitedEmail").notNull(),
    message: text("message"),
    status: text("status")
      .$type<"pendente" | "aceito" | "recusado" | "cancelado">()
      .default("pendente")
      .notNull(),
    respondedAt: text("respondedAt"),
    createdAt: timestampNow(),
  },
  t => [
    index("project_invitations_project_idx").on(t.projectId),
    index("project_invitations_user_idx").on(t.invitedUserId),
    index("project_invitations_email_idx").on(t.invitedEmail),
  ]
);

export type ProjectInvitation = typeof projectInvitations.$inferSelect;
export type InsertProjectInvitation = typeof projectInvitations.$inferInsert;

// ─── Review Comments and Evaluators ──────────────────────────────────────────
export const reviewComments = sqliteTable(
  "review_comments",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    entity: text("entity")
      .$type<"project" | "student_project" | "report" | "call_application">()
      .notNull(),
    entityId: integer("entityId", { mode: "number" }).notNull(),
    authorId: integer("authorId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    visibility: text("visibility")
      .$type<"interna" | "aluno">()
      .default("aluno")
      .notNull(),
    message: text("message").notNull(),
    createdAt: timestampNow(),
  },
  t => [
    index("review_comments_entity_idx").on(t.entity, t.entityId),
    index("review_comments_author_idx").on(t.authorId),
  ]
);

export type ReviewComment = typeof reviewComments.$inferSelect;
export type InsertReviewComment = typeof reviewComments.$inferInsert;

export const projectReviewers = sqliteTable(
  "project_reviewers",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    projectId: integer("projectId", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    reviewerId: integer("reviewerId", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: integer("assignedBy", { mode: "number" })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").$type<"ativo" | "removido">().default("ativo").notNull(),
    createdAt: timestampNow(),
  },
  t => [
    index("project_reviewers_project_idx").on(t.projectId),
    index("project_reviewers_user_idx").on(t.reviewerId),
    uniqueIndex("project_reviewers_project_user_unique").on(
      t.projectId,
      t.reviewerId
    ),
  ]
);

export type ProjectReviewer = typeof projectReviewers.$inferSelect;
export type InsertProjectReviewer = typeof projectReviewers.$inferInsert;

// ─── Research Groups and Lines ───────────────────────────────────────────────
export const researchGroups = sqliteTable(
  "research_groups",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    description: text("description"),
    coordinatorId: integer("coordinatorId", { mode: "number" }).references(
      () => users.id,
      { onDelete: "set null" }
    ),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("research_groups_name_idx").on(t.name),
    index("research_groups_coordinator_idx").on(t.coordinatorId),
  ]
);

export type ResearchGroup = typeof researchGroups.$inferSelect;
export type InsertResearchGroup = typeof researchGroups.$inferInsert;

export const researchLines = sqliteTable(
  "research_lines",
  {
    id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
    groupId: integer("groupId", { mode: "number" })
      .notNull()
      .references(() => researchGroups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    thematicArea: text("thematicArea").notNull(),
    description: text("description"),
    createdAt: timestampNow(),
    updatedAt: timestampUpdate(),
  },
  t => [
    index("research_lines_group_idx").on(t.groupId),
    index("research_lines_area_idx").on(t.thematicArea),
  ]
);

export type ResearchLine = typeof researchLines.$inferSelect;
export type InsertResearchLine = typeof researchLines.$inferInsert;
