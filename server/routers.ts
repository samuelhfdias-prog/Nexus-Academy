/**
 * Router raiz da API tRPC. Cada domínio vive em server/api/<domínio>.ts;
 * este arquivo apenas os agrega (e o tipo AppRouter é usado pelo cliente).
 */
import { systemRouter } from "./_core/systemRouter";
import { router } from "./_core/trpc";
import { authRouter } from "./api/auth";
import { projectsRouter } from "./api/projects";
import { projectApprovalRouter } from "./api/approval";
import { requestsRouter } from "./api/requests";
import { skillsRouter } from "./api/skills";
import { dashboardRouter } from "./api/dashboard";
import { profileRouter } from "./api/profile";
import { studentProjectsRouter } from "./api/studentProjects";
import { adminRouter } from "./api/admin";
import { notificationsRouter } from "./api/notifications";
import { projectTasksRouter } from "./api/tasks";
import { financeRouter } from "./api/finance";
import { timeEntriesRouter } from "./api/timeEntries";
import { reportsRouter } from "./api/reports";
import { privacyRouter } from "./api/privacy";
import { recommendationsRouter } from "./api/recommendations";
import { indicatorsRouter } from "./api/indicators";

export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  projects: projectsRouter,
  projectApproval: projectApprovalRouter,
  studentProjects: studentProjectsRouter,
  requests: requestsRouter,
  projectTasks: projectTasksRouter,
  skills: skillsRouter,
  dashboard: dashboardRouter,
  profile: profileRouter,
  admin: adminRouter,
  notifications: notificationsRouter,
  finance: financeRouter,
  timeEntries: timeEntriesRouter,
  reports: reportsRouter,
  privacy: privacyRouter,
  recommendations: recommendationsRouter,
  indicators: indicatorsRouter,
});

export type AppRouter = typeof appRouter;
