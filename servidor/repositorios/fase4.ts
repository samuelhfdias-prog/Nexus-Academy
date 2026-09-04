import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import {
  auditLog,
  callApplications,
  calls,
  emailOutbox,
  InsertEmailOutbox,
  InsertProjectAttachment,
  InsertProjectInvitation,
  InsertProjectReport,
  InsertProjectReviewer,
  InsertResearchGroup,
  InsertResearchLine,
  InsertReviewComment,
  notifications,
  passwordResetTokens,
  projectAttachments,
  projectInvitations,
  projectMembers,
  projectReports,
  projectReviewers,
  projectSkills,
  projectTags,
  projects,
  researchGroups,
  researchLines,
  reviewComments,
  skills,
  studentProjects,
  tags,
  userSkills,
  users,
} from "../../drizzle/schema";
import { DbExecutor, getDb } from "./base";

async function getExecutor(executor?: DbExecutor): Promise<DbExecutor> {
  return executor ?? getDb();
}

function requireInsertedId(row: { id: number } | undefined, entityName: string) {
  if (!row?.id) throw new Error(`Failed to create ${entityName}`);
  return row.id;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function getUserByEmail(email: string, executor?: DbExecutor) {
  const db = await getExecutor(executor);
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);

  return user ?? null;
}

export async function createProjectAttachment(
  data: InsertProjectAttachment,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(projectAttachments)
    .values(data)
    .returning({ id: projectAttachments.id });

  return requireInsertedId(created, "project attachment");
}

export async function getProjectAttachmentById(id: number) {
  const db = await getDb();
  const [attachment] = await db
    .select()
    .from(projectAttachments)
    .where(and(eq(projectAttachments.id, id), isNull(projectAttachments.deletedAt)))
    .limit(1);

  return attachment ?? null;
}

export async function getProjectAttachments(projectId: number) {
  const db = await getDb();
  return db
    .select({
      attachment: projectAttachments,
      uploader: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(projectAttachments)
    .innerJoin(users, eq(projectAttachments.uploadedBy, users.id))
    .where(
      and(
        eq(projectAttachments.projectId, projectId),
        isNull(projectAttachments.deletedAt)
      )
    )
    .orderBy(desc(projectAttachments.createdAt));
}

export async function deleteProjectAttachment(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(projectAttachments)
    .set({ deletedAt: new Date().toISOString() })
    .where(eq(projectAttachments.id, id));
}

export async function createProjectReport(
  data: InsertProjectReport,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(projectReports)
    .values(data)
    .returning({ id: projectReports.id });

  return requireInsertedId(created, "project report");
}

export async function getProjectReportById(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [report] = await db
    .select()
    .from(projectReports)
    .where(and(eq(projectReports.id, id), isNull(projectReports.deletedAt)))
    .limit(1);

  return report ?? null;
}

export async function getProjectReports(projectId: number) {
  const db = await getDb();
  return db
    .select()
    .from(projectReports)
    .where(and(eq(projectReports.projectId, projectId), isNull(projectReports.deletedAt)))
    .orderBy(projectReports.dueDate, desc(projectReports.createdAt));
}

export async function updateProjectReport(
  id: number,
  data: Partial<InsertProjectReport>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(projectReports)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projectReports.id, id));
}

export async function createPasswordResetToken(
  data: {
    userId: number;
    tokenHash: string;
    expiresAt: string;
  },
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(passwordResetTokens)
    .values(data)
    .returning({ id: passwordResetTokens.id });

  return requireInsertedId(created, "password reset token");
}

export async function getPasswordResetTokenByHash(
  tokenHash: string,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [token] = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, tokenHash))
    .limit(1);

  return token ?? null;
}

export async function markPasswordResetTokenUsed(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date().toISOString() })
    .where(eq(passwordResetTokens.id, id));
}

export async function createEmailOutbox(
  data: InsertEmailOutbox,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(emailOutbox)
    .values(data)
    .returning({ id: emailOutbox.id });

  return requireInsertedId(created, "email outbox");
}

export async function getLatestEmailOutboxFor(email: string) {
  const db = await getDb();
  const [message] = await db
    .select()
    .from(emailOutbox)
    .where(eq(emailOutbox.toEmail, normalizeEmail(email)))
    .orderBy(desc(emailOutbox.createdAt))
    .limit(1);

  return message ?? null;
}

export async function getProjectMatchesForUser(userId: number) {
  const db = await getDb();
  const userSkillRows = await db
    .select({
      skillId: userSkills.skillId,
      level: userSkills.level,
      skillName: skills.name,
    })
    .from(userSkills)
    .innerJoin(skills, eq(userSkills.skillId, skills.id))
    .where(eq(userSkills.userId, userId));

  const userSkillMap = new Map(
    userSkillRows.map(row => [row.skillId, { name: row.skillName, level: row.level }])
  );

  const projectRows = await db
    .select({
      project: projects,
      owner: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
      memberCount: sql<number>`(SELECT count(*) FROM ${projectMembers} WHERE ${projectMembers.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(
      and(
        isNull(projects.deletedAt),
        eq(projects.isPublic, true),
        eq(projects.approvalStatus, "aprovado"),
        eq(projects.status, "ativo")
      )
    )
    .orderBy(desc(projects.createdAt))
    .limit(60);

  const projectIds = projectRows.map(row => row.project.id);
  const projectSkillRows =
    projectIds.length > 0
      ? await db
          .select({
            projectSkill: projectSkills,
            skill: skills,
          })
          .from(projectSkills)
          .innerJoin(skills, eq(projectSkills.skillId, skills.id))
          .where(inArray(projectSkills.projectId, projectIds))
      : [];

  const skillsByProject = new Map<number, typeof projectSkillRows>();
  for (const row of projectSkillRows) {
    const list = skillsByProject.get(row.projectSkill.projectId) ?? [];
    list.push(row);
    skillsByProject.set(row.projectSkill.projectId, list);
  }

  return projectRows
    .map(row => {
      const projectSkillList = skillsByProject.get(row.project.id) ?? [];
      const matchedSkills = projectSkillList
        .filter(({ projectSkill }) => userSkillMap.has(projectSkill.skillId))
        .map(({ projectSkill, skill }) => ({
          id: skill.id,
          name: skill.name,
          required: projectSkill.required,
          level: userSkillMap.get(projectSkill.skillId)?.level ?? "basico",
        }));
      const missingRequiredSkills = projectSkillList
        .filter(
          ({ projectSkill }) =>
            projectSkill.required && !userSkillMap.has(projectSkill.skillId)
        )
        .map(({ skill }) => ({ id: skill.id, name: skill.name }));
      const requiredCount = projectSkillList.filter(
        ({ projectSkill }) => projectSkill.required
      ).length;
      const weightedTotal = projectSkillList.reduce(
        (sum, { projectSkill }) => sum + (projectSkill.required ? 3 : 1),
        0
      );
      const weightedMatch = matchedSkills.reduce((sum, skill) => {
        const levelBonus =
          skill.level === "avancado" ? 0.75 : skill.level === "intermediario" ? 0.4 : 0;
        return sum + (skill.required ? 3 : 1) + levelBonus;
      }, 0);
      const score =
        weightedTotal === 0
          ? 50
          : Math.min(100, Math.round((weightedMatch / weightedTotal) * 100));
      const requiredCoverage =
        requiredCount === 0
          ? 1
          : (requiredCount - missingRequiredSkills.length) / requiredCount;

      return {
        ...row,
        matchedSkills,
        missingRequiredSkills,
        score: Math.round(score * (0.7 + requiredCoverage * 0.3)),
        scoreLabel:
          score >= 80 && missingRequiredSkills.length === 0
            ? "Alta aderência"
            : score >= 55
              ? "Boa oportunidade"
              : "Pode desenvolver",
        openSlots: Math.max(
          0,
          Number(row.project.maxMembers ?? 10) - Number(row.memberCount ?? 0)
        ),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

export async function searchProjectsAdvanced(filters: {
  search?: string | undefined;
  status?: "ativo" | "concluido" | "em_pausa" | "todos" | undefined;
  thematicArea?: string | undefined;
  skillId?: number | undefined;
  tag?: string | undefined;
  periodStart?: string | undefined;
  periodEnd?: string | undefined;
  advisorId?: number | undefined;
  includePrivate?: boolean | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}) {
  const db = await getDb();
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 12;
  const conditions = [isNull(projects.deletedAt)];

  if (!filters.includePrivate) {
    conditions.push(eq(projects.isPublic, true));
    conditions.push(eq(projects.approvalStatus, "aprovado"));
  }

  if (filters.status && filters.status !== "todos") {
    conditions.push(eq(projects.status, filters.status));
  }

  if (filters.thematicArea && filters.thematicArea !== "todas") {
    conditions.push(eq(projects.thematicArea, filters.thematicArea));
  }

  if (filters.advisorId) {
    conditions.push(eq(projects.ownerId, filters.advisorId));
  }

  if (filters.periodStart) {
    conditions.push(gte(projects.startDate, filters.periodStart));
  }

  if (filters.periodEnd) {
    conditions.push(
      or(isNull(projects.endDate), lte(projects.endDate, filters.periodEnd)) ??
        sql`1 = 1`
    );
  }

  if (filters.skillId) {
    conditions.push(
      sql`${projects.id} IN (
        SELECT ${projectSkills.projectId}
        FROM ${projectSkills}
        WHERE ${projectSkills.skillId} = ${filters.skillId}
      )`
    );
  }

  const normalizedTag = filters.tag?.trim().toLowerCase();
  if (normalizedTag) {
    conditions.push(
      sql`${projects.id} IN (
        SELECT ${projectTags.projectId}
        FROM ${projectTags}
        INNER JOIN ${tags} ON ${projectTags.tagId} = ${tags.id}
        WHERE lower(${tags.name}) LIKE ${`%${normalizedTag}%`}
      )`
    );
  }

  const search = filters.search?.trim().toLowerCase();
  if (search) {
    conditions.push(
      or(
        sql`lower(${projects.title}) LIKE ${`%${search}%`}`,
        sql`lower(${projects.description}) LIKE ${`%${search}%`}`,
        sql`lower(${projects.thematicArea}) LIKE ${`%${search}%`}`
      ) ?? sql`1 = 1`
    );
  }

  const whereClause = and(...conditions) ?? isNull(projects.deletedAt);
  const data = await db
    .select({
      project: projects,
      owner: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
      memberCount: sql<number>`(SELECT count(*) FROM ${projectMembers} WHERE ${projectMembers.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(whereClause)
    .orderBy(desc(projects.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  const [total] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(whereClause);

  return { data, total: Number(total?.count ?? 0) };
}

export async function getPublicResearchers(search?: string | undefined) {
  const db = await getDb();
  const conditions = [
    eq(users.publicProfile, true),
    inArray(users.role, ["professor", "admin"]),
  ];
  const term = search?.trim().toLowerCase();

  if (term) {
    conditions.push(
      or(
        sql`lower(coalesce(${users.name}, '')) LIKE ${`%${term}%`}`,
        sql`lower(coalesce(${users.bio}, '')) LIKE ${`%${term}%`}`,
        sql`lower(coalesce(${users.institution}, '')) LIKE ${`%${term}%`}`,
        sql`lower(coalesce(${users.course}, '')) LIKE ${`%${term}%`}`
      ) ?? sql`1 = 1`
    );
  }

  const researcherRows = await db
    .select({ user: users })
    .from(users)
    .where(and(...conditions))
    .orderBy(users.name);

  const researcherIds = researcherRows.map(row => row.user.id);
  const projectCountRows =
    researcherIds.length > 0
      ? await db
          .select({
            ownerId: projects.ownerId,
            count: sql<number>`count(*)`,
          })
          .from(projects)
          .where(
            and(
              inArray(projects.ownerId, researcherIds),
              eq(projects.isPublic, true),
              eq(projects.approvalStatus, "aprovado"),
              isNull(projects.deletedAt)
            )
          )
          .groupBy(projects.ownerId)
      : [];
  const projectCounts = new Map(
    projectCountRows.map(row => [row.ownerId, Number(row.count ?? 0)])
  );

  return researcherRows.map(row => ({
    user: row.user,
    projectCount: projectCounts.get(row.user.id) ?? 0,
  }));
}

export async function getPublicResearcherProfile(id: number) {
  const db = await getDb();
  const [researcher] = await db
    .select({ user: users })
    .from(users)
    .where(
      and(
        eq(users.id, id),
        eq(users.publicProfile, true),
        inArray(users.role, ["professor", "admin"])
      )
    )
    .limit(1);

  if (!researcher) return null;

  const [skillRows, projectRows, groupRows] = await Promise.all([
    db
      .select({ userSkill: userSkills, skill: skills })
      .from(userSkills)
      .innerJoin(skills, eq(userSkills.skillId, skills.id))
      .where(eq(userSkills.userId, id)),
    db
      .select({ project: projects })
      .from(projects)
      .where(
        and(
          eq(projects.ownerId, id),
          eq(projects.isPublic, true),
          eq(projects.approvalStatus, "aprovado"),
          isNull(projects.deletedAt)
        )
      )
      .orderBy(desc(projects.createdAt)),
    db
      .select({ group: researchGroups })
      .from(researchGroups)
      .where(eq(researchGroups.coordinatorId, id))
      .orderBy(researchGroups.name),
  ]);

  return {
    user: researcher.user,
    skills: skillRows,
    projects: projectRows.map(row => row.project),
    groups: groupRows.map(row => row.group),
  };
}

export async function createProjectInvitation(
  data: InsertProjectInvitation,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(projectInvitations)
    .values({
      ...data,
      invitedEmail: normalizeEmail(data.invitedEmail),
    })
    .returning({ id: projectInvitations.id });

  return requireInsertedId(created, "project invitation");
}

export async function getProjectInvitationById(
  id: number,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [row] = await db
    .select({
      invitation: projectInvitations,
      project: projects,
      inviter: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(projectInvitations)
    .innerJoin(projects, eq(projectInvitations.projectId, projects.id))
    .innerJoin(users, eq(projectInvitations.invitedBy, users.id))
    .where(eq(projectInvitations.id, id))
    .limit(1);

  return row ?? null;
}

export async function getProjectInvitations(projectId: number) {
  const db = await getDb();
  return db
    .select({
      invitation: projectInvitations,
      invitedUser: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(projectInvitations)
    .leftJoin(users, eq(projectInvitations.invitedUserId, users.id))
    .where(eq(projectInvitations.projectId, projectId))
    .orderBy(desc(projectInvitations.createdAt));
}

export async function getUserProjectInvitations(userId: number, email: string | null) {
  const db = await getDb();
  const conditions = [eq(projectInvitations.invitedUserId, userId)];
  if (email) {
    conditions.push(eq(projectInvitations.invitedEmail, normalizeEmail(email)));
  }

  return db
    .select({
      invitation: projectInvitations,
      project: {
        id: projects.id,
        title: projects.title,
        thematicArea: projects.thematicArea,
        status: projects.status,
      },
      inviter: {
        id: users.id,
        name: users.name,
      },
    })
    .from(projectInvitations)
    .innerJoin(projects, eq(projectInvitations.projectId, projects.id))
    .innerJoin(users, eq(projectInvitations.invitedBy, users.id))
    .where(or(...conditions))
    .orderBy(desc(projectInvitations.createdAt));
}

export async function updateProjectInvitation(
  id: number,
  data: Partial<InsertProjectInvitation>,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db.update(projectInvitations).set(data).where(eq(projectInvitations.id, id));
}

export async function createReviewComment(
  data: InsertReviewComment,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(reviewComments)
    .values(data)
    .returning({ id: reviewComments.id });

  return requireInsertedId(created, "review comment");
}

export async function getReviewComments(
  entity: "project" | "student_project" | "report" | "call_application",
  entityId: number,
  includeInternal = false
) {
  const db = await getDb();
  const conditions = [
    eq(reviewComments.entity, entity),
    eq(reviewComments.entityId, entityId),
  ];

  if (!includeInternal) {
    conditions.push(eq(reviewComments.visibility, "aluno"));
  }

  return db
    .select({
      comment: reviewComments,
      author: {
        id: users.id,
        name: users.name,
        role: users.role,
      },
    })
    .from(reviewComments)
    .innerJoin(users, eq(reviewComments.authorId, users.id))
    .where(and(...conditions))
    .orderBy(desc(reviewComments.createdAt));
}

export async function assignProjectReviewer(
  data: InsertProjectReviewer,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  await db
    .insert(projectReviewers)
    .values(data)
    .onConflictDoUpdate({
      target: [projectReviewers.projectId, projectReviewers.reviewerId],
      set: {
        assignedBy: data.assignedBy,
        status: "ativo",
        createdAt: new Date().toISOString(),
      },
    });
}

export async function getProjectReviewers(projectId: number) {
  const db = await getDb();
  return db
    .select({
      reviewer: projectReviewers,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
    })
    .from(projectReviewers)
    .innerJoin(users, eq(projectReviewers.reviewerId, users.id))
    .where(
      and(
        eq(projectReviewers.projectId, projectId),
        eq(projectReviewers.status, "ativo")
      )
    )
    .orderBy(desc(projectReviewers.createdAt));
}

export async function isProjectReviewer(projectId: number, userId: number) {
  const db = await getDb();
  const [row] = await db
    .select({ id: projectReviewers.id })
    .from(projectReviewers)
    .where(
      and(
        eq(projectReviewers.projectId, projectId),
        eq(projectReviewers.reviewerId, userId),
        eq(projectReviewers.status, "ativo")
      )
    )
    .limit(1);

  return Boolean(row);
}

export async function createResearchGroup(
  data: InsertResearchGroup,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(researchGroups)
    .values(data)
    .returning({ id: researchGroups.id });

  return requireInsertedId(created, "research group");
}

export async function createResearchLine(
  data: InsertResearchLine,
  executor?: DbExecutor
) {
  const db = await getExecutor(executor);
  const [created] = await db
    .insert(researchLines)
    .values(data)
    .returning({ id: researchLines.id });

  return requireInsertedId(created, "research line");
}

export async function getResearchGroups() {
  const db = await getDb();
  const groups = await db
    .select({
      group: researchGroups,
      coordinator: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(researchGroups)
    .leftJoin(users, eq(researchGroups.coordinatorId, users.id))
    .orderBy(researchGroups.name);

  const lines = await db
    .select()
    .from(researchLines)
    .orderBy(researchLines.name);

  return groups.map(row => ({
    ...row,
    lines: lines.filter(line => line.groupId === row.group.id),
  }));
}

export async function getCoordinationOverview() {
  const db = await getDb();
  const now = new Date().toISOString().slice(0, 10);
  const [
    totalProjects,
    activeProjects,
    pendingReports,
    lateReports,
    pendingInvitations,
    pendingApplications,
    pendingProposals,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(projects).where(isNull(projects.deletedAt)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(projects)
      .where(and(isNull(projects.deletedAt), eq(projects.status, "ativo"))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(projectReports)
      .where(
        and(
          isNull(projectReports.deletedAt),
          inArray(projectReports.status, ["pendente", "enviado", "revisao"])
        )
      ),
    db
      .select({ count: sql<number>`count(*)` })
      .from(projectReports)
      .where(
        and(
          isNull(projectReports.deletedAt),
          lte(projectReports.dueDate, now),
          inArray(projectReports.status, ["pendente", "enviado", "revisao"])
        )
      ),
    db
      .select({ count: sql<number>`count(*)` })
      .from(projectInvitations)
      .where(eq(projectInvitations.status, "pendente")),
    db
      .select({ count: sql<number>`count(*)` })
      .from(callApplications)
      .where(inArray(callApplications.status, ["enviada", "em_analise"])),
    db
      .select({ count: sql<number>`count(*)` })
      .from(studentProjects)
      .where(
        and(
          isNull(studentProjects.deletedAt),
          eq(studentProjects.status, "pendente_aprovacao")
        )
      ),
  ]);

  const upcomingReports = await db
    .select({
      report: projectReports,
      project: {
        id: projects.id,
        title: projects.title,
      },
    })
    .from(projectReports)
    .innerJoin(projects, eq(projectReports.projectId, projects.id))
    .where(
      and(
        isNull(projectReports.deletedAt),
        inArray(projectReports.status, ["pendente", "enviado", "revisao"])
      )
    )
    .orderBy(projectReports.dueDate)
    .limit(8);

  const callsSummary = await db
    .select({ status: calls.status, count: sql<number>`count(*)` })
    .from(calls)
    .where(isNull(calls.deletedAt))
    .groupBy(calls.status);

  return {
    totalProjects: Number(totalProjects[0]?.count ?? 0),
    activeProjects: Number(activeProjects[0]?.count ?? 0),
    pendingReports: Number(pendingReports[0]?.count ?? 0),
    lateReports: Number(lateReports[0]?.count ?? 0),
    pendingInvitations: Number(pendingInvitations[0]?.count ?? 0),
    pendingApplications: Number(pendingApplications[0]?.count ?? 0),
    pendingProposals: Number(pendingProposals[0]?.count ?? 0),
    upcomingReports,
    callsSummary: callsSummary.map(row => ({
      status: row.status,
      count: Number(row.count ?? 0),
    })),
  };
}

export async function getActivityFeed(limit = 20) {
  const db = await getDb();
  return db
    .select({
      log: auditLog,
      actor: {
        id: users.id,
        name: users.name,
        role: users.role,
      },
    })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.actorId, users.id))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);
}

export async function getWeeklyDigestData(userId: number) {
  const db = await getDb();
  const recentNotifications = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(8);

  const myProjects = await db
    .select({ project: projects })
    .from(projects)
    .where(
      or(
        eq(projects.ownerId, userId),
        sql`${projects.id} IN (
          SELECT ${projectMembers.projectId}
          FROM ${projectMembers}
          WHERE ${projectMembers.userId} = ${userId}
        )`
      )
    )
    .orderBy(desc(projects.updatedAt))
    .limit(8);

  return { recentNotifications, myProjects: myProjects.map(row => row.project) };
}
