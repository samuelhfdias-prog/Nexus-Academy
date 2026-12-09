/**
 * Matriz de autorização (especificação executável das permissões).
 *
 * Para cada procedure sensível e cada perfil, verifica se a chamada é
 * permitida ou negada:
 *   - permitido: não pode falhar com UNAUTHORIZED/FORBIDDEN (erros de regra
 *     de negócio, como CONFLICT, contam como "passou pela autorização");
 *   - negado: visitante → UNAUTHORIZED; usuário logado sem permissão → FORBIDDEN.
 *
 * Cada caso recebe dados novos (projeto, membro, tarefa, solicitação…), então a
 * ordem dos testes não importa. Se uma regra de permissão mudar de propósito,
 * atualize a linha correspondente aqui e em docs/decisions.md.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import {
  participationRequests,
  projectMembers,
  projectTasks,
  projects,
  skills,
  studentProjects,
  type User,
} from "../drizzle/schema";
import { todayYmd } from "./api/_shared";
import {
  callerFor,
  createUser,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

const PERSONAS = [
  "visitante",
  "aluno",
  "membro",
  "professor",
  "dono",
  "admin",
] as const;
type Persona = (typeof PERSONAS)[number];

/** Cenário completo e isolado para cada caso. */
async function scenario() {
  const dono = await createUser("professor");
  const professor = await createUser("professor");
  const membro = await createUser("aluno");
  const aluno = await createUser("aluno");
  const admin = await createUser("admin");
  const requester = await createUser("aluno");

  const [p] = await db
    .insert(projects)
    .values({
      title: "Projeto P",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: dono.id,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
      maxMembers: 20,
    })
    .returning();
  // Projeto de aluno (para becomeAdvisor) e projeto pendente (para aprovação).
  const [ps] = await db
    .insert(projects)
    .values({
      title: "Projeto do aluno",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: membro.id,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
    })
    .returning();
  const [pending] = await db
    .insert(projects)
    .values({
      title: "Projeto pendente",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: dono.id,
      startDate: "2026-01-01",
      approvalStatus: "pendente_aprovacao",
    })
    .returning();
  await db
    .insert(projectMembers)
    .values({ projectId: p.id, userId: membro.id });
  const [task] = await db
    .insert(projectTasks)
    .values({
      projectId: p.id,
      title: "Tarefa",
      createdBy: dono.id,
      assignedTo: membro.id,
    })
    .returning();
  const [req] = await db
    .insert(participationRequests)
    .values({ projectId: p.id, userId: requester.id, status: "pendente" })
    .returning();
  const [skill] = await db
    .insert(skills)
    .values({ name: `skill-${Math.random()}` })
    .returning();
  const [proposal] = await db
    .insert(studentProjects)
    .values({
      title: "Proposta",
      description: "Descrição da proposta de aluno",
      thematicArea: "IoT",
      studentId: requester.id,
      status: "pendente_aprovacao",
    })
    .returning();

  const users: Record<Persona, User | null> = {
    visitante: null,
    aluno,
    membro,
    professor,
    dono,
    admin,
  };
  return {
    users,
    p,
    ps,
    pending,
    task,
    req,
    skill,
    proposal,
    membro,
    requester,
  };
}
type Scenario = Awaited<ReturnType<typeof scenario>>;
type Caller = Awaited<ReturnType<typeof callerFor>>;

type Case = {
  name: string;
  allowed: readonly Persona[];
  call: (c: Caller, s: Scenario) => Promise<unknown>;
};

const AUTH = ["aluno", "membro", "professor", "dono", "admin"] as const;
const STAFF = ["professor", "dono", "admin"] as const;
const MANAGER = ["dono", "admin"] as const;

const CASES: Case[] = [
  // Projetos
  {
    name: "projects.create",
    allowed: STAFF,
    call: c =>
      c.projects.create({
        title: "Novo projeto",
        description: "Descrição longa o bastante",
        thematicArea: "IoT",
        startDate: "2026-02-01",
      }),
  },
  {
    name: "projects.update",
    allowed: MANAGER,
    call: (c, s) => c.projects.update({ id: s.p.id, title: "Título alterado" }),
  },
  {
    name: "projects.delete",
    allowed: MANAGER,
    call: (c, s) => c.projects.delete({ id: s.p.id }),
  },
  {
    name: "projects.addMember",
    allowed: MANAGER,
    call: (c, s) =>
      c.projects.addMember({ projectId: s.p.id, userId: s.requester.id }),
  },
  {
    name: "projects.removeMember",
    allowed: MANAGER,
    call: (c, s) =>
      c.projects.removeMember({ projectId: s.p.id, userId: s.membro.id }),
  },
  {
    name: "projects.addSkill",
    allowed: MANAGER,
    call: (c, s) =>
      c.projects.addSkill({ projectId: s.p.id, skillId: s.skill.id }),
  },
  {
    name: "projects.removeSkill",
    allowed: MANAGER,
    call: (c, s) =>
      c.projects.removeSkill({ projectId: s.p.id, skillId: s.skill.id }),
  },
  {
    name: "projects.addTimelineEvent",
    allowed: MANAGER,
    call: (c, s) =>
      c.projects.addTimelineEvent({
        projectId: s.p.id,
        title: "Marco",
        eventDate: "2026-03-01",
      }),
  },
  {
    name: "projects.becomeAdvisor (projeto de aluno)",
    allowed: STAFF,
    call: (c, s) => c.projects.becomeAdvisor({ projectId: s.ps.id }),
  },
  {
    name: "projects.becomeAdvisor (projeto de professor)",
    allowed: ["dono"],
    call: (c, s) => c.projects.becomeAdvisor({ projectId: s.p.id }),
  },

  // Aprovação de projetos
  {
    name: "projectApproval.submit",
    allowed: MANAGER,
    call: (c, s) => c.projectApproval.submit({ projectId: s.p.id }),
  },
  {
    name: "projectApproval.approve",
    allowed: ["admin"],
    call: (c, s) => c.projectApproval.approve({ projectId: s.pending.id }),
  },
  {
    name: "projectApproval.reject",
    allowed: ["admin"],
    call: (c, s) =>
      c.projectApproval.reject({
        projectId: s.pending.id,
        reason: "Motivo detalhado",
      }),
  },
  {
    name: "projectApproval.listPending",
    allowed: ["admin"],
    call: c => c.projectApproval.listPending(),
  },

  // Solicitações de participação
  {
    name: "requests.create",
    allowed: AUTH,
    call: (c, s) => c.requests.create({ projectId: s.p.id }),
  },
  {
    name: "requests.listByProject",
    allowed: MANAGER,
    call: (c, s) => c.requests.listByProject({ projectId: s.p.id }),
  },
  {
    name: "requests.review",
    allowed: MANAGER,
    call: (c, s) =>
      c.requests.review({
        id: s.req.id,
        projectId: s.p.id,
        status: "rejeitado",
      }),
  },
  {
    name: "requests.delete",
    allowed: MANAGER,
    call: (c, s) => c.requests.delete({ id: s.req.id }),
  },
  {
    name: "requests.allPending",
    allowed: ["admin"],
    call: c => c.requests.allPending(),
  },

  // Tarefas
  {
    name: "projectTasks.list",
    allowed: ["membro", "dono", "admin"],
    call: (c, s) => c.projectTasks.list({ projectId: s.p.id }),
  },
  {
    name: "projectTasks.create",
    allowed: MANAGER,
    call: (c, s) =>
      c.projectTasks.create({ projectId: s.p.id, title: "Nova tarefa" }),
  },
  {
    name: "projectTasks.updateStatus",
    allowed: ["membro", "dono", "admin"],
    call: (c, s) =>
      c.projectTasks.updateStatus({ id: s.task.id, status: "concluido" }),
  },
  {
    name: "projectTasks.delete",
    allowed: MANAGER,
    call: (c, s) => c.projectTasks.delete({ id: s.task.id }),
  },

  // Competências
  {
    name: "skills.create",
    allowed: STAFF,
    call: c => c.skills.create({ name: `nova-${Math.random()}` }),
  },
  {
    name: "skills.delete",
    allowed: ["admin"],
    call: (c, s) => c.skills.delete({ skillId: s.skill.id }),
  },
  {
    name: "skills.addToProfile",
    allowed: AUTH,
    call: (c, s) => c.skills.addToProfile({ skillId: s.skill.id }),
  },

  // Propostas de alunos
  {
    name: "studentProjects.listPending",
    allowed: STAFF,
    call: c => c.studentProjects.listPending(),
  },
  {
    name: "studentProjects.review",
    allowed: STAFF,
    call: (c, s) =>
      c.studentProjects.review({
        studentProjectId: s.proposal.id,
        approved: false,
        rejectionReason: "Precisa detalhar",
      }),
  },
  {
    name: "studentProjects.submit (proposta de outro)",
    allowed: [],
    call: (c, s) =>
      c.studentProjects.submit({ studentProjectId: s.proposal.id }),
  },

  // Administração
  {
    name: "admin.users",
    allowed: ["admin"],
    call: c => c.admin.users({ page: 1, limit: 10 }),
  },
  {
    name: "admin.allProjects",
    allowed: ["admin"],
    call: c => c.admin.allProjects({ page: 1, limit: 10 }),
  },
  {
    name: "admin.updateUserRole",
    allowed: ["admin"],
    call: (c, s) =>
      c.admin.updateUserRole({ userId: s.requester.id, role: "professor" }),
  },
  {
    name: "admin.createPasswordResetLink",
    allowed: ["admin"],
    call: (c, s) => c.admin.createPasswordResetLink({ userId: s.requester.id }),
  },

  // Área logada genérica
  { name: "dashboard.stats", allowed: AUTH, call: c => c.dashboard.stats() },
  // Financeiro, horas e comprovantes
  {
    name: "finance.summary",
    allowed: MANAGER,
    call: (c, s) => c.finance.summary({ projectId: s.p.id }),
  },
  {
    name: "finance.create",
    allowed: MANAGER,
    call: (c, s) =>
      c.finance.create({
        projectId: s.p.id,
        category: "outros",
        description: "Despesa de teste",
        amountCents: 1000,
        spentOn: "2026-01-10",
      }),
  },
  {
    name: "finance.setBudget",
    allowed: MANAGER,
    call: (c, s) =>
      c.finance.setBudget({ projectId: s.p.id, budgetCents: 500 }),
  },
  {
    name: "timeEntries.log (só participantes)",
    allowed: ["membro", "dono"],
    call: (c, s) =>
      c.timeEntries.log({
        projectId: s.p.id,
        workDate: todayYmd(),
        minutes: 60,
        description: "Trabalho de teste",
      }),
  },
  {
    name: "timeEntries.listForProject",
    allowed: MANAGER,
    call: (c, s) =>
      c.timeEntries.listForProject({ projectId: s.p.id, page: 1, limit: 5 }),
  },
  {
    name: "timeEntries.pendingCount",
    allowed: MANAGER,
    call: (c, s) => c.timeEntries.pendingCount({ projectId: s.p.id }),
  },
  {
    // Passa pela autorização; sem projeto aprovado devolve erro de regra (BAD_REQUEST).
    name: "reports.preview",
    allowed: AUTH,
    call: c => c.reports.preview({}),
  },
  {
    name: "reports.issue",
    allowed: AUTH,
    call: c => c.reports.issue({}),
  },
  {
    // Verificação é pública por desenho (o QR Code do PDF aponta para ela).
    name: "reports.verify",
    allowed: PERSONAS,
    call: c => c.reports.verify({ code: "NX-AAAA-BBBB-CCCC" }),
  },
  {
    name: "profile.update",
    allowed: AUTH,
    call: c => c.profile.update({ bio: "Olá" }),
  },
  {
    name: "notifications.list",
    allowed: AUTH,
    call: c => c.notifications.list({ limit: 5 }),
  },
];

describe("matriz de autorização", () => {
  for (const tc of CASES) {
    describe(tc.name, () => {
      for (const persona of PERSONAS) {
        const allowed = (tc.allowed as readonly Persona[]).includes(persona);
        it(`${persona} → ${allowed ? "permitido" : "negado"}`, async () => {
          const s = await scenario();
          const caller = await callerFor(s.users[persona]);
          let error: TRPCError | null = null;
          try {
            await tc.call(caller, s);
          } catch (e) {
            if (!(e instanceof TRPCError)) throw e;
            error = e;
          }
          if (allowed) {
            expect(error?.code, error?.message).not.toBe("UNAUTHORIZED");
            expect(error?.code, error?.message).not.toBe("FORBIDDEN");
          } else {
            expect(error?.code).toBe(
              persona === "visitante" ? "UNAUTHORIZED" : "FORBIDDEN"
            );
          }
        });
      }
    });
  }
});
