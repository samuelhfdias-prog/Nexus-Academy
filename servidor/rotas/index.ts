import { systemRouter } from "../_core/systemRouter";
import { router } from "../_core/trpc";
import { adminRouter } from "./administracao";
import { projectApprovalRouter } from "./aprovacao-projetos";
import { authRouter } from "./autenticacao";
import { callsRouter } from "./chamadas";
import { dashboardRouter } from "./indicadores";
import { fase4Router } from "./fase4";
import { notificationsRouter } from "./notificacoes";
import { profileRouter } from "./perfil";
import { projectsRouter } from "./projetos";
import { skillsRouter } from "./competencias";
import { studentProjectsRouter } from "./propostas-alunos";
import { requestsRouter } from "./solicitacoes";
import { projectTasksRouter } from "./tarefas-projetos";

export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  calls: callsRouter,
  projects: projectsRouter,
  projectApproval: projectApprovalRouter,
  studentProjects: studentProjectsRouter,
  requests: requestsRouter,
  projectTasks: projectTasksRouter,
  skills: skillsRouter,
  dashboard: dashboardRouter,
  phase4: fase4Router,
  profile: profileRouter,
  admin: adminRouter,
  notifications: notificationsRouter,
});

export type AppRouter = typeof appRouter;
