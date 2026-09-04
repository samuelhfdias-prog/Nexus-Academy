import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../../drizzle/schema";
import {
  InsertUser,
  InsertProject,
  InsertSkill,
  InsertUserSkill,
  InsertProjectSkill,
  InsertProjectMember,
  InsertParticipationRequest,
  InsertProjectTimeline,
  InsertStudentProject,
  InsertNotification,
  InsertProjectTask,
  InsertAuditLog,
  InsertCall,
  InsertCallApplication,
  User,
  auditLog,
  callApplications,
  calls,
  participationRequests,
  notifications,
  projectMembers,
  projectSkills,
  projectTags,
  projectTimeline,
  projectTasks,
  projects,
  skills,
  studentProjects,
  tags,
  userSkills,
  users,
} from "../../drizzle/schema";
import { ENV } from "../_core/env";
import { logger } from "../_core/logger";

type AppDatabase = ReturnType<typeof drizzle<typeof schema>>;
export type DbExecutor = Pick<
  AppDatabase,
  "delete" | "insert" | "select" | "update"
>;

export class DatabaseUnavailableError extends Error {
  constructor(cause: unknown) {
    super("Database connection failed", { cause });
    this.name = "DatabaseUnavailableError";
  }
}

let _db: AppDatabase | null = null;
let _dbUrl: string | null = null;
let _projectSearchIndexReadyForUrl: string | null = null;
let _projectSearchIndexUnavailableForUrl: string | null = null;

function closeCachedDb() {
  try {
    _db?.$client.close();
  } catch (error) {
    logger.warn({ error }, "Falha ao fechar cliente de banco em cache");
  }
}

export async function getDb(): Promise<AppDatabase> {
  const databaseUrl = process.env.DATABASE_URL || "file:./sqlite.db";

  if (!_db || _dbUrl !== databaseUrl) {
    if (_db && _dbUrl !== databaseUrl) {
      closeCachedDb();
    }

    try {
      const client = createClient({ url: databaseUrl });
      _db = drizzle(client, { schema });
      _dbUrl = databaseUrl;
    } catch (error) {
      logger.error({
        databaseUrl,
        error,
      }, "Falha ao conectar ao banco");
      _db = null;
      _dbUrl = null;
      throw new DatabaseUnavailableError(error);
    }
  }

  return _db;
}

export async function withTransaction<T>(
  work: (tx: DbExecutor) => Promise<T>
): Promise<T> {
  const db = await getDb();
  return db.transaction(async tx => work(tx as DbExecutor));
}

async function getExecutor(executor?: DbExecutor): Promise<DbExecutor> {
  return executor ?? getDb();
}

function requireInsertedId(
  row: { id: number } | undefined,
  entityName: string
): number {
  if (!row?.id) {
    throw new Error(`Failed to create ${entityName}`);
  }
  return row.id;
}

function normalizeTagName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function parseProjectTagNames(rawTags: string | null | undefined): string[] {
  if (!rawTags) return [];

  try {
    const parsed: unknown = JSON.parse(rawTags);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((tag): tag is string => typeof tag === "string")
        .map(tag => tag.trim())
        .filter(Boolean)
        .slice(0, 20);
    }
  } catch {
    // Campo legado: aceita lista separada por vírgula quando não vier como JSON.
  }

  return rawTags
    .split(",")
    .map(tag => tag.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function buildProjectFtsQuery(search: string): string | null {
  const terms = search
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 8);

  if (terms.length === 0) {
    return null;
  }

  return terms.map(term => `${term}*`).join(" AND ");
}

async function ensureProjectSearchIndex(db: AppDatabase): Promise<boolean> {
  const databaseUrl = _dbUrl ?? "default";

  if (_projectSearchIndexReadyForUrl === databaseUrl) {
    return true;
  }

  if (_projectSearchIndexUnavailableForUrl === databaseUrl) {
    return false;
  }

  const statements = [
    `CREATE VIRTUAL TABLE IF NOT EXISTS projects_fts USING fts5(
      title,
      description,
      tags,
      content='projects',
      content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    )`,
    `CREATE TRIGGER IF NOT EXISTS projects_fts_ai AFTER INSERT ON projects BEGIN
      INSERT INTO projects_fts(rowid, title, description, tags)
      VALUES (new.id, new.title, new.description, coalesce(new.tags, ''));
    END`,
    `CREATE TRIGGER IF NOT EXISTS projects_fts_ad AFTER DELETE ON projects BEGIN
      INSERT INTO projects_fts(projects_fts, rowid, title, description, tags)
      VALUES('delete', old.id, old.title, old.description, coalesce(old.tags, ''));
    END`,
    `CREATE TRIGGER IF NOT EXISTS projects_fts_au AFTER UPDATE ON projects BEGIN
      INSERT INTO projects_fts(projects_fts, rowid, title, description, tags)
      VALUES('delete', old.id, old.title, old.description, coalesce(old.tags, ''));
      INSERT INTO projects_fts(rowid, title, description, tags)
      VALUES (new.id, new.title, new.description, coalesce(new.tags, ''));
    END`,
    `INSERT INTO projects_fts(projects_fts) VALUES('rebuild')`,
  ];

  try {
    for (const statement of statements) {
      await db.run(sql.raw(statement));
    }
    _projectSearchIndexReadyForUrl = databaseUrl;
    return true;
  } catch (error) {
    logger.warn({ error }, "FTS5 indisponível; usando fallback com LIKE");
    _projectSearchIndexUnavailableForUrl = databaseUrl;
    return false;
  }
}

export function resetDbForTests() {
  closeCachedDb();
  _db = null;
  _dbUrl = null;
  _projectSearchIndexReadyForUrl = null;
  _projectSearchIndexUnavailableForUrl = null;
}

export async function syncProjectTags(
  projectId: number,
  tagNames: string[],
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const uniqueTags = Array.from(
    new Map(tagNames.map(tag => [normalizeTagName(tag), tag.trim()])).entries()
  ).filter(([normalizedName]) => normalizedName.length > 0);

  await db.delete(projectTags).where(eq(projectTags.projectId, projectId));

  for (const [normalizedName, name] of uniqueTags) {
    await db
      .insert(tags)
      .values({ name, normalizedName })
      .onConflictDoNothing({ target: tags.normalizedName });

    const [savedTag] = await db
      .select({ id: tags.id })
      .from(tags)
      .where(eq(tags.normalizedName, normalizedName))
      .limit(1);

    if (savedTag) {
      await db
        .insert(projectTags)
        .values({ projectId, tagId: savedTag.id })
        .onConflictDoNothing({
          target: [projectTags.projectId, projectTags.tagId],
        });
    }
  }
}

export async function createAuditLog(
  data: InsertAuditLog,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(auditLog)
    .values(data)
    .returning({ id: auditLog.id });
  return requireInsertedId(created, "audit log");
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const fields = [
    "name",
    "email",
    "loginMethod",
    "bio",
    "avatarUrl",
    "institution",
    "course",
    "semester",
  ] as const;
  for (const field of fields) {
    const value = user[field as keyof InsertUser];
    if (value !== undefined) {
      (values as Record<string, unknown>)[field] = value ?? null;
      updateSet[field] = value ?? null;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }

  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date().toISOString();
  if (Object.keys(updateSet).length === 0)
    updateSet.lastSignedIn = new Date().toISOString();

  await db
    .insert(users)
    .values(values)
    .onConflictDoUpdate({ target: users.openId, set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function updateUser(
  id: number,
  data: Partial<InsertUser>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(users)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(users.id, id));
}

export async function getAllUsers(page = 1, limit = 20) {
  const db = await getDb();
  const offset = (page - 1) * limit;
  const data = await db
    .select()
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset(offset);
  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  return { data, total: Number(total?.count ?? 0) };
}

export async function updateUserRole(
  id: number,
  role: "aluno" | "professor" | "admin",
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(users)
    .set({ role, updatedAt: new Date().toISOString() })
    .where(eq(users.id, id));
}

export async function getAllSkills() {
  const db = await getDb();
  return db.select().from(skills).orderBy(skills.name);
}

export async function createSkill(data: InsertSkill, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(skills)
    .values(data)
    .returning({ id: skills.id });
  return requireInsertedId(created, "skill");
}

export async function deleteSkill(skillId: number) {
  await withTransaction(async tx => {
    await tx.delete(userSkills).where(eq(userSkills.skillId, skillId));
    await tx.delete(projectSkills).where(eq(projectSkills.skillId, skillId));
    await tx.delete(skills).where(eq(skills.id, skillId));
  });
}

export async function getUserSkills(userId: number) {
  const db = await getDb();
  return db
    .select({ userSkill: userSkills, skill: skills })
    .from(userSkills)
    .innerJoin(skills, eq(userSkills.skillId, skills.id))
    .where(eq(userSkills.userId, userId));
}

export async function addUserSkill(data: InsertUserSkill) {
  const db = await getDb();
  const existing = await db
    .select()
    .from(userSkills)
    .where(
      and(
        eq(userSkills.userId, data.userId),
        eq(userSkills.skillId, data.skillId)
      )
    )
    .limit(1);
  const [existingSkill] = existing;
  if (existingSkill) {
    await db
      .update(userSkills)
      .set({ level: data.level })
      .where(eq(userSkills.id, existingSkill.id));
  } else {
    await db.insert(userSkills).values(data);
  }
}

export async function removeUserSkill(userId: number, skillId: number) {
  const db = await getDb();
  await db
    .delete(userSkills)
    .where(and(eq(userSkills.userId, userId), eq(userSkills.skillId, skillId)));
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export async function getProjects(filters?: {
  status?: string;
  thematicArea?: string;
  search?: string;
  page?: number;
  limit?: number;
  includePrivate?: boolean;
  approvalStatus?:
    | "rascunho"
    | "pendente_aprovacao"
    | "aprovado"
    | "rejeitado"
    | "todos";
}) {
  const db = await getDb();

  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 12;
  const offset = (page - 1) * limit;

  const conditions = [isNull(projects.deletedAt)];
  if (filters?.status && filters.status !== "todos") {
    conditions.push(
      eq(projects.status, filters.status as "ativo" | "concluido" | "em_pausa")
    );
  }
  if (filters?.thematicArea && filters.thematicArea !== "todas") {
    conditions.push(eq(projects.thematicArea, filters.thematicArea));
  }
  if (filters?.approvalStatus && filters.approvalStatus !== "todos") {
    conditions.push(eq(projects.approvalStatus, filters.approvalStatus));
  }
  const ftsQuery = filters?.search ? buildProjectFtsQuery(filters.search) : null;
  if (ftsQuery) {
    if (await ensureProjectSearchIndex(db)) {
      conditions.push(
        sql`${projects.id} IN (SELECT rowid FROM projects_fts WHERE projects_fts MATCH ${ftsQuery})`
      );
    } else {
      const likeTerm = `%${filters?.search?.trim().toLowerCase()}%`;
      conditions.push(
        or(
          sql`lower(${projects.title}) LIKE ${likeTerm}`,
          sql`lower(${projects.description}) LIKE ${likeTerm}`,
          sql`lower(coalesce(${projects.tags}, '')) LIKE ${likeTerm}`
        ) ?? sql`1 = 1`
      );
    }
  }

  // Se não estivermos forçando a inclusão de privados/pausados (ex: admin), esconder
  if (!filters?.includePrivate) {
    conditions.push(eq(projects.isPublic, true));
    conditions.push(eq(projects.approvalStatus, "aprovado"));
    // Se não filtrar por status específico que mostre pausados, oculta pausados
    if (filters?.status !== "em_pausa") {
      conditions.push(
        or(eq(projects.status, "ativo"), eq(projects.status, "concluido")) ??
          sql`1 = 1`
      );
    }
  }

  const whereClause = and(...conditions) ?? isNull(projects.deletedAt);

  const data = await db
    .select({
      project: projects,
      owner: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
      memberCount: sql<number>`(SELECT count(*) FROM ${projectMembers} WHERE ${projectMembers.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(whereClause)
    .orderBy(desc(projects.createdAt), desc(projects.id))
    .limit(limit)
    .offset(offset);

  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(whereClause);

  return { data, total: Number(total?.count ?? 0) };
}

export async function getProjectById(id: number) {
  const db = await getDb();
  const result = await db
    .select({
      project: projects,
      owner: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .limit(1);
  return result[0] ?? null;
}

export async function createProject(
  data: InsertProject,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(projects)
    .values(data)
    .returning({ id: projects.id });
  const projectId = requireInsertedId(created, "project");

  if (data.tags !== undefined) {
    await syncProjectTags(projectId, parseProjectTagNames(data.tags), db);
  }

  return projectId;
}

export async function updateProject(
  id: number,
  data: Partial<InsertProject>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(projects)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, id));

  if (data.tags !== undefined) {
    await syncProjectTags(id, parseProjectTagNames(data.tags), db);
  }
}

export async function deleteProject(id: number, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  await db
    .update(projects)
    .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(projects.id, id));
}

export async function getProjectMembers(projectId: number) {
  const db = await getDb();
  return db
    .select({
      member: projectMembers,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(projectMembers)
    .innerJoin(users, eq(projectMembers.userId, users.id))
    .where(eq(projectMembers.projectId, projectId));
}

export async function countProjectMembers(
  projectId: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));

  return Number(total?.count ?? 0);
}

export async function addProjectMember(
  data: InsertProjectMember,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db.insert(projectMembers).values(data);
}

export async function removeProjectMember(
  projectId: number,
  userId: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .delete(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    );
}

export async function isProjectMember(
  projectId: number,
  userId: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const result = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    )
    .limit(1);
  return result.length > 0;
}

export async function getProjectSkills(projectId: number) {
  const db = await getDb();
  return db
    .select({ projectSkill: projectSkills, skill: skills })
    .from(projectSkills)
    .innerJoin(skills, eq(projectSkills.skillId, skills.id))
    .where(eq(projectSkills.projectId, projectId));
}

export async function addProjectSkill(
  data: InsertProjectSkill,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db.insert(projectSkills).values(data);
}

export async function removeProjectSkill(projectId: number, skillId: number) {
  const db = await getDb();
  await db
    .delete(projectSkills)
    .where(
      and(
        eq(projectSkills.projectId, projectId),
        eq(projectSkills.skillId, skillId)
      )
    );
}

// ─── Participation Requests ───────────────────────────────────────────────────

export async function createParticipationRequest(
  data: InsertParticipationRequest,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(participationRequests)
    .values(data)
    .returning({ id: participationRequests.id });
  return requireInsertedId(created, "participation request");
}

export async function getParticipationRequests(projectId: number) {
  const db = await getDb();
  return db
    .select({
      request: participationRequests,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
    })
    .from(participationRequests)
    .innerJoin(users, eq(participationRequests.userId, users.id))
    .where(eq(participationRequests.projectId, projectId))
    .orderBy(desc(participationRequests.createdAt));
}

export async function getUserParticipationRequests(userId: number) {
  const db = await getDb();
  return db
    .select({
      request: participationRequests,
      project: {
        id: projects.id,
        title: projects.title,
        status: projects.status,
      },
    })
    .from(participationRequests)
    .innerJoin(projects, eq(participationRequests.projectId, projects.id))
    .where(
      and(eq(participationRequests.userId, userId), isNull(projects.deletedAt))
    )
    .orderBy(desc(participationRequests.createdAt));
}

export async function getAllPendingRequests() {
  const db = await getDb();
  return db
    .select({
      request: participationRequests,
      user: { id: users.id, name: users.name, email: users.email },
      project: { id: projects.id, title: projects.title },
    })
    .from(participationRequests)
    .innerJoin(users, eq(participationRequests.userId, users.id))
    .innerJoin(projects, eq(participationRequests.projectId, projects.id))
    .where(
      and(eq(participationRequests.status, "pendente"), isNull(projects.deletedAt))
    )
    .orderBy(desc(participationRequests.createdAt));
}

export async function updateParticipationRequest(
  id: number,
  status: "aprovado" | "rejeitado",
  reviewedBy: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(participationRequests)
    .set({ status, reviewedBy, reviewedAt: new Date().toISOString() })
    .where(eq(participationRequests.id, id));
}

export async function getParticipationRequestById(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const result = await db
    .select({
      request: participationRequests,
      project: {
        id: projects.id,
        title: projects.title,
        ownerId: projects.ownerId,
      },
      user: { id: users.id, name: users.name, email: users.email },
    })
    .from(participationRequests)
    .innerJoin(projects, eq(participationRequests.projectId, projects.id))
    .innerJoin(users, eq(participationRequests.userId, users.id))
    .where(eq(participationRequests.id, id))
    .limit(1);
  return result[0] ?? null;
}

export async function hasExistingRequest(projectId: number, userId: number) {
  const db = await getDb();
  const result = await db
    .select({ id: participationRequests.id })
    .from(participationRequests)
    .where(
      and(
        eq(participationRequests.projectId, projectId),
        eq(participationRequests.userId, userId),
        eq(participationRequests.status, "pendente")
      )
    )
    .limit(1);
  return result.length > 0;
}

export async function deleteParticipationRequest(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .delete(participationRequests)
    .where(eq(participationRequests.id, id));
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

export async function getProjectTimeline(projectId: number) {
  const db = await getDb();
  return db
    .select({
      event: projectTimeline,
      createdBy: { id: users.id, name: users.name },
    })
    .from(projectTimeline)
    .innerJoin(users, eq(projectTimeline.createdBy, users.id))
    .where(eq(projectTimeline.projectId, projectId))
    .orderBy(projectTimeline.eventDate);
}

export async function addTimelineEvent(
  data: InsertProjectTimeline,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db.insert(projectTimeline).values(data);
}

// ─── Project Tasks ────────────────────────────────────────────────────────────

export async function getProjectTasks(projectId: number) {
  const db = await getDb();
  return (
    db
      .select({
        task: projectTasks,
        assignee: {
          id: users.id,
          name: users.name,
          avatarUrl: users.avatarUrl,
        },
        creator: { id: users.id, name: users.name },
      })
      .from(projectTasks)
      .leftJoin(users, eq(projectTasks.assignedTo, users.id))
      // We can just join twice or query separately. Since drizzle handles it:
      // Actually we only need assignee mostly. Let's just join assignee.
      .where(and(eq(projectTasks.projectId, projectId), isNull(projectTasks.deletedAt)))
      .orderBy(desc(projectTasks.createdAt))
  );
}

export async function getProjectTaskById(id: number) {
  const db = await getDb();
  const result = await db
    .select({ task: projectTasks })
    .from(projectTasks)
    .where(and(eq(projectTasks.id, id), isNull(projectTasks.deletedAt)))
    .limit(1);
  return result[0]?.task ?? null;
}

export async function createProjectTask(
  data: InsertProjectTask,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(projectTasks)
    .values(data)
    .returning({ id: projectTasks.id });
  return requireInsertedId(created, "project task");
}

export async function updateProjectTask(
  id: number,
  data: Partial<InsertProjectTask>
) {
  const db = await getDb();
  await db
    .update(projectTasks)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projectTasks.id, id));
}

export async function deleteProjectTask(id: number, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  await db
    .update(projectTasks)
    .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(projectTasks.id, id));
}

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

type DashboardScopeUser = Pick<User, "id" | "role">;

function publicDashboardProjectCondition() {
  return and(
    isNull(projects.deletedAt),
    eq(projects.isPublic, true),
    eq(projects.approvalStatus, "aprovado"),
    or(eq(projects.status, "ativo"), eq(projects.status, "concluido"))
  );
}

function dashboardProjectScope(user: DashboardScopeUser) {
  if (user.role === "admin") {
    return isNull(projects.deletedAt);
  }

  const publicProjects = publicDashboardProjectCondition();

  if (user.role === "professor") {
    return or(publicProjects, eq(projects.ownerId, user.id));
  }

  return or(
    publicProjects,
    eq(projects.ownerId, user.id),
    sql`${projects.id} IN (
      SELECT ${projectMembers.projectId}
      FROM ${projectMembers}
      WHERE ${projectMembers.userId} = ${user.id}
    )`
  );
}

export async function getDashboardStats(user: DashboardScopeUser) {
  const db = await getDb();
  const projectScope = dashboardProjectScope(user);

  const [totalProjects] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(projectScope);
  const [activeProjects] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(
      projectScope
        ? and(projectScope, eq(projects.status, "ativo"))
        : eq(projects.status, "ativo")
    );
  const [totalMembers] =
    user.role === "admin"
      ? await db.select({ count: sql<number>`count(*)` }).from(users)
      : await db
          .select({
            count: sql<number>`count(distinct ${projectMembers.userId})`,
          })
          .from(projectMembers)
          .innerJoin(projects, eq(projectMembers.projectId, projects.id))
          .where(projectScope);
  const [totalSkills] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skills);

  const byArea = await db
    .select({ area: projects.thematicArea, count: sql<number>`count(*)` })
    .from(projects)
    .where(projectScope)
    .groupBy(projects.thematicArea)
    .orderBy(desc(sql<number>`count(*)`));

  const byStatus = await db
    .select({ status: projects.status, count: sql<number>`count(*)` })
    .from(projects)
    .where(projectScope)
    .groupBy(projects.status);

  const recentProjects = await db
    .select({
      project: projects,
      owner: { id: users.id, name: users.name },
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(projectScope)
    .orderBy(desc(projects.createdAt))
    .limit(5);

  return {
    totalProjects: Number(totalProjects?.count ?? 0),
    activeProjects: Number(activeProjects?.count ?? 0),
    totalMembers: Number(totalMembers?.count ?? 0),
    totalSkills: Number(totalSkills?.count ?? 0),
    byArea: byArea.map(r => ({ area: r.area, count: Number(r.count) })),
    byStatus: byStatus.map(r => ({ status: r.status, count: Number(r.count) })),
    recentProjects,
  };
}

export async function getUserProjects(userId: number) {
  const db = await getDb();

  const owned = await db
    .select({ project: projects })
    .from(projects)
    .where(and(eq(projects.ownerId, userId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt));

  const memberOf = await db
    .select({ project: projects })
    .from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(and(eq(projectMembers.userId, userId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt));

  return {
    owned: owned.map(r => r.project),
    memberOf: memberOf.map(r => r.project),
  };
}

// ─── Student Projects ──────────────────────────────────────────────────────────

export async function createStudentProject(
  data: InsertStudentProject,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(studentProjects)
    .values(data)
    .returning({ id: studentProjects.id });
  return requireInsertedId(created, "student project");
}

export async function getStudentProjectById(id: number) {
  const db = await getDb();
  const result = await db
    .select({
      project: studentProjects,
      student: {
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(and(eq(studentProjects.id, id), isNull(studentProjects.deletedAt)))
    .limit(1);
  return result[0] ?? null;
}

export async function getStudentProjectsByStudent(studentId: number) {
  const db = await getDb();
  return db
    .select({ project: studentProjects })
    .from(studentProjects)
    .where(and(eq(studentProjects.studentId, studentId), isNull(studentProjects.deletedAt)))
    .orderBy(desc(studentProjects.createdAt));
}

export async function getStudentProjectsByStatus(
  status: "rascunho" | "pendente_aprovacao" | "aprovado" | "rejeitado"
) {
  const db = await getDb();
  return db
    .select({
      project: studentProjects,
      student: { id: users.id, name: users.name, email: users.email },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(and(eq(studentProjects.status, status), isNull(studentProjects.deletedAt)))
    .orderBy(desc(studentProjects.createdAt));
}

export async function getPendingStudentProjects() {
  const db = await getDb();
  return db
    .select({
      project: studentProjects,
      student: { id: users.id, name: users.name, email: users.email },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(
      and(
        eq(studentProjects.status, "pendente_aprovacao"),
        isNull(studentProjects.deletedAt)
      )
    )
    .orderBy(desc(studentProjects.createdAt));
}

export async function updateStudentProject(
  id: number,
  data: Partial<InsertStudentProject>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(studentProjects)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(studentProjects.id, id));
}

export async function deleteStudentProject(id: number, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  await db
    .update(studentProjects)
    .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(studentProjects.id, id));
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function createNotification(
  data: InsertNotification,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(notifications)
    .values(data)
    .returning({ id: notifications.id });
  return requireInsertedId(created, "notification");
}

export async function getUserNotifications(userId: number) {
  const db = await getDb();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt));
}

export async function markNotificationsRead(userId: number) {
  const db = await getDb();
  await db
    .update(notifications)
    .set({ read: true })
    .where(eq(notifications.userId, userId));
}

// ─── Calls (Editais e Chamadas) ───────────────────────────────────────────────

type CallCategory = "bolsa" | "evento" | "vaga" | "edital" | "oficina";
type CallStatus = "rascunho" | "publicado" | "encerrado";
type CallApplicationStatus =
  | "enviada"
  | "em_analise"
  | "aprovada"
  | "rejeitada";

export async function getCalls(filters?: {
  category?: CallCategory | undefined;
  status?: CallStatus | undefined;
  thematicArea?: string | undefined;
  search?: string | undefined;
  createdBy?: number | undefined;
  publicOnly?: boolean | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}) {
  const db = await getDb();
  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 12;
  const conditions = [isNull(calls.deletedAt)];

  if (filters?.publicOnly) {
    conditions.push(eq(calls.status, "publicado"));
  } else if (filters?.status) {
    conditions.push(eq(calls.status, filters.status));
  }

  if (filters?.category) {
    conditions.push(eq(calls.category, filters.category));
  }

  if (filters?.thematicArea) {
    conditions.push(eq(calls.thematicArea, filters.thematicArea));
  }

  if (filters?.createdBy) {
    conditions.push(eq(calls.createdBy, filters.createdBy));
  }

  const search = filters?.search?.trim().toLowerCase();
  if (search) {
    const likeTerm = `%${search}%`;
    const searchCondition = or(
      sql`lower(${calls.title}) LIKE ${likeTerm}`,
      sql`lower(${calls.summary}) LIKE ${likeTerm}`,
      sql`lower(${calls.description}) LIKE ${likeTerm}`
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const whereClause = and(...conditions) ?? isNull(calls.deletedAt);
  const data = await db
    .select({
      call: calls,
      creator: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(calls)
    .leftJoin(users, eq(calls.createdBy, users.id))
    .where(whereClause)
    .orderBy(desc(calls.startsAt), desc(calls.id))
    .limit(limit)
    .offset((page - 1) * limit);

  const [totalRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(calls)
    .where(whereClause);

  return { data, total: totalRow?.count ?? 0 };
}

export async function getCallById(id: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      call: calls,
      creator: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(calls)
    .leftJoin(users, eq(calls.createdBy, users.id))
    .where(and(eq(calls.id, id), isNull(calls.deletedAt)))
    .limit(1);

  return row ?? null;
}

export async function createCall(data: InsertCall, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(calls)
    .values(data)
    .returning({ id: calls.id });
  return requireInsertedId(created, "call");
}

export async function updateCall(
  id: number,
  data: Partial<InsertCall>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(calls)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(calls.id, id));
}

export async function deleteCall(id: number, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  await db
    .update(calls)
    .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(calls.id, id));
}

export async function createCallApplication(
  data: InsertCallApplication,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(callApplications)
    .values(data)
    .returning({ id: callApplications.id });
  return requireInsertedId(created, "call application");
}

export async function hasExistingCallApplication(
  callId: number,
  userId: number
) {
  const db = await getDb();
  const [row] = await db
    .select({ id: callApplications.id })
    .from(callApplications)
    .where(
      and(
        eq(callApplications.callId, callId),
        eq(callApplications.userId, userId)
      )
    )
    .limit(1);

  return Boolean(row);
}

export async function getCallApplicationById(id: number) {
  const db = await getDb();
  const [row] = await db
    .select({
      application: callApplications,
      call: calls,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(callApplications)
    .innerJoin(calls, eq(callApplications.callId, calls.id))
    .innerJoin(users, eq(callApplications.userId, users.id))
    .where(and(eq(callApplications.id, id), isNull(calls.deletedAt)))
    .limit(1);

  return row ?? null;
}

export async function getCallApplications(callId: number) {
  const db = await getDb();
  return db
    .select({
      application: callApplications,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(callApplications)
    .innerJoin(users, eq(callApplications.userId, users.id))
    .where(eq(callApplications.callId, callId))
    .orderBy(desc(callApplications.createdAt));
}

export async function getUserCallApplications(userId: number) {
  const db = await getDb();
  return db
    .select({
      application: callApplications,
      call: calls,
    })
    .from(callApplications)
    .innerJoin(calls, eq(callApplications.callId, calls.id))
    .where(and(eq(callApplications.userId, userId), isNull(calls.deletedAt)))
    .orderBy(desc(callApplications.createdAt));
}

export async function countCallApplications(
  callId: number,
  statuses?: CallApplicationStatus[] | undefined,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const statusFilter = statuses?.length
    ? inArray(callApplications.status, statuses)
    : undefined;
  const whereClause = statusFilter
    ? and(eq(callApplications.callId, callId), statusFilter)
    : eq(callApplications.callId, callId);

  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(callApplications)
    .where(whereClause);

  return row?.count ?? 0;
}

export async function updateCallApplication(
  id: number,
  data: Partial<InsertCallApplication>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(callApplications)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(callApplications.id, id));
}
