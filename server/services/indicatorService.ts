/**
 * Indicadores institucionais e alertas automáticos.
 *
 * Os alertas são regras explícitas (um pequeno sistema especialista), calculadas
 * na hora a partir dos dados: não dependem de agendador, então valem também no
 * deploy serverless. Limiares ficam em ALERT_RULES para serem ajustados.
 */
import type { User } from "../../drizzle/schema";
import {
  activeStudentsSince,
  minutesByMonth,
  perProjectAggregates,
  proposalReviewDays,
  scopeProjects,
  skillDemandSupply,
  type ProjectAgg,
} from "../db";
import { addDaysYmd, todayYmd } from "../api/_shared";

export const ALERT_RULES = {
  /** Projeto ativo sem nenhum registro de hora, tarefa ou gasto há N dias. */
  inactiveDays: 21,
  /** Orçamento executado a partir deste percentual gera aviso. */
  budgetWarnPct: 80,
  /** Horas aguardando aprovação há mais de N dias. */
  pendingDays: 7,
} as const;

export type Severity = "critico" | "atencao" | "info";
export type Alert = {
  severity: Severity;
  rule:
    | "orcamento_estourado"
    | "orcamento_alto"
    | "tarefas_atrasadas"
    | "horas_paradas"
    | "projeto_inativo"
    | "gasto_sem_comprovante";
  projectId: number;
  projectTitle: string;
  message: string;
  link: string;
};

type Row = {
  id: number;
  title: string;
  status: string;
  createdAt: string;
} & ProjectAgg;

const daysSince = (ymd: string, today: string) =>
  Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${ymd}T00:00:00Z`)) /
      86_400_000
  );

/** Regras de alerta (função pura, testada isoladamente). */
export function deriveAlerts(rows: Row[], today: string): Alert[] {
  const out: Alert[] = [];
  for (const r of rows) {
    const base = { projectId: r.id, projectTitle: r.title };
    if (r.budgetCents !== null && r.budgetCents > 0) {
      const pct = (r.spentCents / r.budgetCents) * 100;
      if (pct > 100)
        out.push({
          ...base,
          severity: "critico",
          rule: "orcamento_estourado",
          message: `Gastos em ${Math.round(pct)}% do orçamento previsto.`,
          link: `/projetos/${r.id}/financeiro`,
        });
      else if (pct >= ALERT_RULES.budgetWarnPct)
        out.push({
          ...base,
          severity: "atencao",
          rule: "orcamento_alto",
          message: `${Math.round(pct)}% do orçamento já executado.`,
          link: `/projetos/${r.id}/financeiro`,
        });
    }
    if (r.tasksOverdue > 0)
      out.push({
        ...base,
        severity: "atencao",
        rule: "tarefas_atrasadas",
        message: `${r.tasksOverdue} tarefa(s) com prazo vencido.`,
        link: `/projetos/${r.id}`,
      });
    if (r.pendingOld > 0)
      out.push({
        ...base,
        severity: "atencao",
        rule: "horas_paradas",
        message: `${r.pendingOld} registro(s) de horas aguardando aprovação há mais de ${ALERT_RULES.pendingDays} dias.`,
        link: `/projetos/${r.id}/horas`,
      });
    if (r.status === "ativo") {
      const last = r.lastActivity ?? r.createdAt.slice(0, 10);
      const idle = daysSince(last, today);
      if (idle >= ALERT_RULES.inactiveDays)
        out.push({
          ...base,
          severity: "info",
          rule: "projeto_inativo",
          message: `Sem registros de horas, tarefas ou gastos há ${idle} dias.`,
          link: `/projetos/${r.id}`,
        });
    }
    if (r.expensesWithoutProof > 0)
      out.push({
        ...base,
        severity: "info",
        rule: "gasto_sem_comprovante",
        message: `${r.expensesWithoutProof} gasto(s) sem nº de documento nem comprovante.`,
        link: `/projetos/${r.id}/financeiro`,
      });
  }
  const order: Record<Severity, number> = { critico: 0, atencao: 1, info: 2 };
  return out.sort(
    (a, b) =>
      order[a.severity] - order[b.severity] ||
      a.projectTitle.localeCompare(b.projectTitle)
  );
}

/** Últimos `n` meses (AAAA-MM), do mais antigo ao atual. */
export function lastMonths(today: string, n: number): string[] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  return Array.from({ length: n }, (_, i) => {
    const k = y * 12 + (m - 1) - (n - 1 - i);
    return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;
  });
}

export async function buildIndicators(user: User, today = todayYmd()) {
  const isAdmin = user.role === "admin";
  const projects = await scopeProjects(isAdmin ? null : user.id);
  const ids = projects.map(p => p.id);
  const activeIds = projects.filter(p => p.status === "ativo").map(p => p.id);
  const months = lastMonths(today, 12);

  const [agg, monthly, activeStudents, review, gap] = await Promise.all([
    perProjectAggregates(ids, today),
    minutesByMonth(ids, `${months[0]}-01`),
    activeStudentsSince(ids, addDaysYmd(today, -30)),
    proposalReviewDays(isAdmin ? null : user.id, isAdmin ? null : user.id),
    skillDemandSupply(activeIds),
  ]);

  const rows: Row[] = projects.map(p => ({
    id: p.id,
    title: p.title,
    status: p.status,
    createdAt: p.createdAt,
    ...agg.get(p.id)!,
  }));

  const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
  const budgetCents = sum(r => r.budgetCents ?? 0);
  const spentWithBudget = sum(r => (r.budgetCents === null ? 0 : r.spentCents));
  const tasksTotal = sum(r => r.tasksTotal);
  const tasksDone = sum(r => r.tasksDone);

  const byArea = new Map<string, { minutes: number; projects: number }>();
  for (const p of projects) {
    const a = byArea.get(p.thematicArea) ?? { minutes: 0, projects: 0 };
    a.minutes += agg.get(p.id)!.approvedMinutes;
    a.projects += 1;
    byArea.set(p.thematicArea, a);
  }

  return {
    scope: isAdmin ? ("instituicao" as const) : ("meus_projetos" as const),
    generatedAt: new Date().toISOString(),
    rules: ALERT_RULES,
    kpis: {
      projects: projects.length,
      activeProjects: activeIds.length,
      members: sum(r => r.members),
      activeStudents30d: activeStudents,
      approvedMinutes: sum(r => r.approvedMinutes),
      pendingEntries: sum(r => r.pendingCount),
      budgetCents,
      spentCents: sum(r => r.spentCents),
      /** Execução só sobre projetos que têm orçamento definido. */
      executionPct: budgetCents
        ? Math.round((spentWithBudget / budgetCents) * 1000) / 10
        : null,
      tasksTotal,
      tasksDone,
      tasksOverdue: sum(r => r.tasksOverdue),
      completionPct: tasksTotal
        ? Math.round((tasksDone / tasksTotal) * 1000) / 10
        : null,
      reviewAvgDays: review.avgDays,
      reviewCount: review.count,
    },
    hoursByMonth: months.map(month => ({
      month,
      approved: monthly
        .filter(r => r.month === month && r.status === "aprovado")
        .reduce((a, r) => a + r.minutes, 0),
      pending: monthly
        .filter(r => r.month === month && r.status === "pendente")
        .reduce((a, r) => a + r.minutes, 0),
    })),
    hoursByArea: Array.from(byArea, ([area, v]) => ({ area, ...v })).sort(
      (a, b) => b.minutes - a.minutes
    ),
    projects: projects.map(p => {
      const a = agg.get(p.id)!;
      return {
        id: p.id,
        title: p.title,
        thematicArea: p.thematicArea,
        status: p.status,
        owner: p.ownerName,
        ...a,
        executionPct:
          a.budgetCents && a.budgetCents > 0
            ? Math.round((a.spentCents / a.budgetCents) * 1000) / 10
            : null,
      };
    }),
    skillsGap: gap
      .map(g => ({
        ...g,
        /** Alunos por projeto que pede a competência (< 1 = falta gente). */
        ratio: Math.round((g.students / g.projects) * 100) / 100,
        status:
          g.students === 0
            ? ("sem_oferta" as const)
            : g.students < g.projects
              ? ("deficit" as const)
              : ("coberta" as const),
      }))
      .sort((a, b) => a.ratio - b.ratio || b.projects - a.projects),
    alerts: deriveAlerts(rows, today),
  };
}
