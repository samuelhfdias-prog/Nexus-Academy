import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { COOKIE_NAME } from "../compartilhado/const";
import type { TrpcContext } from "./_core/context";

// ─── Mock DB helpers ──────────────────────────────────────────────────────────
vi.mock("./repositorios", () => ({
  getProjects: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  getProjectById: vi.fn().mockResolvedValue(null),
  createProject: vi.fn().mockResolvedValue(1),
  updateProject: vi.fn().mockResolvedValue(undefined),
  deleteProject: vi.fn().mockResolvedValue(undefined),
  getProjectMembers: vi.fn().mockResolvedValue([]),
  countProjectMembers: vi.fn().mockResolvedValue(0),
  getProjectSkills: vi.fn().mockResolvedValue([]),
  getProjectTimeline: vi.fn().mockResolvedValue([]),
  getUserProjects: vi.fn().mockResolvedValue({ owned: [], memberOf: [] }),
  addProjectMember: vi.fn().mockResolvedValue(undefined),
  removeProjectMember: vi.fn().mockResolvedValue(undefined),
  addProjectSkill: vi.fn().mockResolvedValue(undefined),
  removeProjectSkill: vi.fn().mockResolvedValue(undefined),
  addTimelineEvent: vi.fn().mockResolvedValue(undefined),
  createParticipationRequest: vi.fn().mockResolvedValue(undefined),
  getParticipationRequests: vi.fn().mockResolvedValue([]),
  getParticipationRequestById: vi.fn().mockResolvedValue(null),
  getUserParticipationRequests: vi.fn().mockResolvedValue([]),
  getAllPendingRequests: vi.fn().mockResolvedValue([]),
  updateParticipationRequest: vi.fn().mockResolvedValue(undefined),
  isProjectMember: vi.fn().mockResolvedValue(false),
  hasExistingRequest: vi.fn().mockResolvedValue(false),
  getAllSkills: vi.fn().mockResolvedValue([]),
  createSkill: vi.fn().mockResolvedValue(undefined),
  getUserSkills: vi.fn().mockResolvedValue([]),
  addUserSkill: vi.fn().mockResolvedValue(undefined),
  removeUserSkill: vi.fn().mockResolvedValue(undefined),
  createStudentProject: vi.fn().mockResolvedValue(1),
  deleteStudentProject: vi.fn().mockResolvedValue(undefined),
  getPendingStudentProjects: vi.fn().mockResolvedValue([]),
  getStudentProjectById: vi.fn().mockResolvedValue(null),
  getStudentProjectsByStudent: vi.fn().mockResolvedValue([]),
  getDashboardStats: vi.fn().mockResolvedValue({
    totalProjects: 0,
    activeProjects: 0,
    totalMembers: 0,
    totalSkills: 0,
    byArea: [],
    byStatus: [],
    recentProjects: [],
  }),
  getUserById: vi.fn().mockResolvedValue(null),
  getAllUsers: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  updateUser: vi.fn().mockResolvedValue(undefined),
  updateUserRole: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined),
  createNotification: vi.fn().mockResolvedValue(1),
  getUserNotifications: vi.fn().mockResolvedValue([]),
  markNotificationsRead: vi.fn().mockResolvedValue(undefined),
  createAuditLog: vi.fn().mockResolvedValue(1),
  getCalls: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  getCallById: vi.fn().mockResolvedValue(null),
  createCall: vi.fn().mockResolvedValue(1),
  updateCall: vi.fn().mockResolvedValue(undefined),
  deleteCall: vi.fn().mockResolvedValue(undefined),
  createCallApplication: vi.fn().mockResolvedValue(1),
  hasExistingCallApplication: vi.fn().mockResolvedValue(false),
  getCallApplicationById: vi.fn().mockResolvedValue(null),
  getCallApplications: vi.fn().mockResolvedValue([]),
  getUserCallApplications: vi.fn().mockResolvedValue([]),
  countCallApplications: vi.fn().mockResolvedValue(0),
  updateCallApplication: vi.fn().mockResolvedValue(undefined),
  getUserByEmail: vi.fn().mockResolvedValue(null),
  createProjectAttachment: vi.fn().mockResolvedValue(1),
  getProjectAttachmentById: vi.fn().mockResolvedValue(null),
  getProjectAttachments: vi.fn().mockResolvedValue([]),
  deleteProjectAttachment: vi.fn().mockResolvedValue(undefined),
  createProjectReport: vi.fn().mockResolvedValue(1),
  getProjectReportById: vi.fn().mockResolvedValue(null),
  getProjectReports: vi.fn().mockResolvedValue([]),
  updateProjectReport: vi.fn().mockResolvedValue(undefined),
  createPasswordResetToken: vi.fn().mockResolvedValue(1),
  getPasswordResetTokenByHash: vi.fn().mockResolvedValue(null),
  markPasswordResetTokenUsed: vi.fn().mockResolvedValue(undefined),
  createEmailOutbox: vi.fn().mockResolvedValue(1),
  getLatestEmailOutboxFor: vi.fn().mockResolvedValue(null),
  getProjectMatchesForUser: vi.fn().mockResolvedValue([]),
  searchProjectsAdvanced: vi.fn().mockResolvedValue({ data: [], total: 0 }),
  getPublicResearchers: vi.fn().mockResolvedValue([]),
  getPublicResearcherProfile: vi.fn().mockResolvedValue(null),
  createProjectInvitation: vi.fn().mockResolvedValue(1),
  getProjectInvitationById: vi.fn().mockResolvedValue(null),
  getProjectInvitations: vi.fn().mockResolvedValue([]),
  getUserProjectInvitations: vi.fn().mockResolvedValue([]),
  updateProjectInvitation: vi.fn().mockResolvedValue(undefined),
  createReviewComment: vi.fn().mockResolvedValue(1),
  getReviewComments: vi.fn().mockResolvedValue([]),
  assignProjectReviewer: vi.fn().mockResolvedValue(undefined),
  getProjectReviewers: vi.fn().mockResolvedValue([]),
  isProjectReviewer: vi.fn().mockResolvedValue(false),
  createResearchGroup: vi.fn().mockResolvedValue(1),
  createResearchLine: vi.fn().mockResolvedValue(1),
  getResearchGroups: vi.fn().mockResolvedValue([]),
  getCoordinationOverview: vi.fn().mockResolvedValue({
    totalProjects: 0,
    activeProjects: 0,
    pendingReports: 0,
    lateReports: 0,
    pendingInvitations: 0,
    pendingApplications: 0,
    pendingProposals: 0,
    upcomingReports: [],
    callsSummary: [],
  }),
  getActivityFeed: vi.fn().mockResolvedValue([]),
  getWeeklyDigestData: vi.fn().mockResolvedValue({
    recentNotifications: [],
    myProjects: [],
  }),
  deleteParticipationRequest: vi.fn().mockResolvedValue(undefined),
  getProjectTasks: vi.fn().mockResolvedValue([]),
  getProjectTaskById: vi.fn().mockResolvedValue(null),
  createProjectTask: vi.fn().mockResolvedValue(1),
  updateProjectTask: vi.fn().mockResolvedValue(undefined),
  deleteProjectTask: vi.fn().mockResolvedValue(undefined),
  withTransaction: vi.fn(work => work({})),
  getDb: vi.fn().mockResolvedValue(null),
}));

// ─── Context Factories ────────────────────────────────────────────────────────
function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUserContext(role: "aluno" | "professor" | "admin" = "aluno"): {
  ctx: TrpcContext;
  clearedCookies: { name: string; options: Record<string, unknown> }[];
} {
  const clearedCookies: { name: string; options: Record<string, unknown> }[] =
    [];
  const ctx: TrpcContext = {
    user: {
      id: 1,
      openId: "test-user",
      email: "test@fatec.sp.gov.br",
      name: "Test User",
      loginMethod: "manus",
      role,
      bio: null,
      avatarUrl: null,
      institution: null,
      course: null,
      semester: null,
      birthDate: null,
      passwordHash: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastFailedLogin: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastSignedIn: new Date().toISOString(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, options: Record<string, unknown>) => {
        clearedCookies.push({ name, options });
      },
    } as unknown as TrpcContext["res"],
  };
  return { ctx, clearedCookies };
}

// ─── Auth Tests ───────────────────────────────────────────────────────────────
describe("auth", () => {
  it("me → returns null when not authenticated", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });

  it("me → returns user when authenticated", async () => {
    const { ctx } = createUserContext("aluno");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).not.toBeNull();
    expect(result?.role).toBe("aluno");
  });

  it("me → não retorna dados internos de autenticação", async () => {
    const { ctx } = createUserContext("aluno");
    if (!ctx.user) throw new Error("Contexto de teste sem usuário");
    ctx.user.passwordHash = "$2b$12$hash-sensivel";
    ctx.user.failedLoginAttempts = 4;
    ctx.user.lockedUntil = new Date();
    ctx.user.lastFailedLogin = new Date();

    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();

    expect(result).not.toBeNull();
    expect(result).not.toHaveProperty("passwordHash");
    expect(result).not.toHaveProperty("failedLoginAttempts");
    expect(result).not.toHaveProperty("lockedUntil");
    expect(result).not.toHaveProperty("lastFailedLogin");
  });

  it("logout → clears session cookie and returns success", async () => {
    const { ctx, clearedCookies } = createUserContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
    expect(clearedCookies[0]?.options).toMatchObject({
      maxAge: -1,
      httpOnly: true,
      path: "/",
    });
  });
});

// ─── Projects Tests ───────────────────────────────────────────────────────────
describe("projects", () => {
  it("list → returns empty list for public access", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.projects.list({});
    expect(result).toEqual({ data: [], total: 0 });
  });

  it("byId → throws NOT_FOUND for non-existent project", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.projects.byId({ id: 9999 })).rejects.toThrow(
      "Projeto não encontrado"
    );
  });

  it("create → throws FORBIDDEN for aluno role", async () => {
    const { ctx } = createUserContext("aluno");
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.projects.create({
        title: "Test Project",
        description: "Test description for project",
        thematicArea: "Inteligência Artificial",
        startDate: "2026-01-01",
      })
    ).rejects.toThrow();
  });

  it("create → succeeds for professor role", async () => {
    const { ctx } = createUserContext("professor");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.projects.create({
      title: "Test Project",
      description: "Test description for project",
      thematicArea: "Inteligência Artificial",
      startDate: "2026-01-01",
    });
    expect(result.success).toBe(true);
  });

  it("create → succeeds for admin role", async () => {
    const { ctx } = createUserContext("admin");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.projects.create({
      title: "Admin Project",
      description: "Admin project description here",
      thematicArea: "Ciência de Dados",
      startDate: "2026-02-01",
    });
    expect(result.success).toBe(true);
  });
});

// ─── Skills Tests ─────────────────────────────────────────────────────────────
describe("skills", () => {
  it("list → accessible publicly", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.skills.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("create → throws FORBIDDEN for aluno", async () => {
    const { ctx } = createUserContext("aluno");
    const caller = appRouter.createCaller(ctx);
    await expect(caller.skills.create({ name: "Python" })).rejects.toThrow();
  });

  it("create → succeeds for professor", async () => {
    const { ctx } = createUserContext("professor");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.skills.create({
      name: "Python",
      category: "Programação",
    });
    expect(result.success).toBe(true);
  });
});

// ─── Dashboard Tests ──────────────────────────────────────────────────────────
describe("dashboard", () => {
  it("stats → requires authentication", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.dashboard.stats()).rejects.toThrow();
  });

  it("stats → returns stats for authenticated user", async () => {
    const { ctx } = createUserContext("aluno");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.dashboard.stats();
    expect(result).toHaveProperty("totalProjects");
    expect(result).toHaveProperty("activeProjects");
    expect(result).toHaveProperty("totalMembers");
    expect(result).toHaveProperty("byArea");
    expect(result).toHaveProperty("byStatus");
  });
});

// ─── Admin Tests ──────────────────────────────────────────────────────────────
describe("admin", () => {
  it("users → throws FORBIDDEN for aluno", async () => {
    const { ctx } = createUserContext("aluno");
    const caller = appRouter.createCaller(ctx);
    await expect(caller.admin.users({ page: 1, limit: 20 })).rejects.toThrow();
  });

  it("users → accessible for admin", async () => {
    const { ctx } = createUserContext("admin");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.users({ page: 1, limit: 20 });
    expect(result).toHaveProperty("data");
    expect(result).toHaveProperty("total");
  });

  it("updateUserRole → throws FORBIDDEN for non-admin", async () => {
    const { ctx } = createUserContext("professor");
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.admin.updateUserRole({ userId: 2, role: "admin" })
    ).rejects.toThrow();
  });

  it("updateUserRole → succeeds for admin", async () => {
    const { ctx } = createUserContext("admin");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.admin.updateUserRole({
      userId: 2,
      role: "professor",
    });
    expect(result.success).toBe(true);
  });
});

// ─── Requests Tests ───────────────────────────────────────────────────────────
describe("requests", () => {
  it("allPending → throws FORBIDDEN for non-admin", async () => {
    const { ctx } = createUserContext("professor");
    const caller = appRouter.createCaller(ctx);
    await expect(caller.requests.allPending()).rejects.toThrow();
  });

  it("allPending → accessible for admin", async () => {
    const { ctx } = createUserContext("admin");
    const caller = appRouter.createCaller(ctx);
    const result = await caller.requests.allPending();
    expect(Array.isArray(result)).toBe(true);
  });
});
