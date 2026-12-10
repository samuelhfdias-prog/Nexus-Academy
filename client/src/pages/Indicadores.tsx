/**
 * Indicadores institucionais (professor: os projetos que coordena; admin: a
 * instituição). Horas, orçamento, tarefas, lacuna de competências e alertas
 * automáticos por regra, com exportação em CSV.
 */
import { Link } from "wouter";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Download,
  Info,
  ListChecks,
  PiggyBank,
  Timer,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatBRL } from "@/lib/format";
import { toCsv } from "../../../shared/csv";
import {
  formatDateBr,
  formatMinutes,
  formatMonthBr,
} from "../../../shared/report";

const PCT = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

/** Mesma paleta do dashboard (validada: contraste ≥ 3:1 e separável para daltonismo). */
const CHART = {
  approved: "#1E9A78",
  pending: "#B45309",
  axis: "#56606E",
  grid: "#E5E7EB",
};

const SEVERITY = {
  critico: {
    label: "Crítico",
    icon: AlertOctagon,
    className: "bg-red-50 border-red-200 text-red-900",
  },
  atencao: {
    label: "Atenção",
    icon: AlertTriangle,
    className: "bg-amber-50 border-amber-200 text-amber-900",
  },
  info: {
    label: "Informativo",
    icon: Info,
    className: "bg-blue-50 border-blue-200 text-blue-900",
  },
} as const;

const GAP = {
  sem_oferta: {
    label: "Sem alunos",
    className: "bg-red-100 text-red-800",
  },
  deficit: {
    label: "Déficit",
    className: "bg-amber-100 text-amber-900",
  },
  coberta: {
    label: "Coberta",
    className: "bg-green-100 text-green-800",
  },
} as const;

const STATUS: Record<string, string> = {
  ativo: "Ativo",
  concluido: "Concluído",
  em_pausa: "Em pausa",
};

const hours = (min: number) => Math.round((min / 60) * 10) / 10;

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-border p-4 flex gap-3 items-start">
      <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5 text-brand-700" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="text-xl font-extrabold text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

export default function Indicadores() {
  usePageTitle("Indicadores");
  const { data, isLoading, error } = trpc.indicators.overview.useQuery(
    undefined,
    { retry: false }
  );

  const exportCsv = () => {
    if (!data) return;
    const csv = toCsv([
      [
        "Projeto",
        "Área",
        "Situação",
        "Responsável",
        "Membros",
        "Horas aprovadas",
        "Registros pendentes",
        "Tarefas concluídas",
        "Tarefas totais",
        "Tarefas atrasadas",
        "Orçamento (R$)",
        "Executado (R$)",
        "Execução (%)",
        "Gastos sem comprovação",
        "Última atividade",
      ],
      ...data.projects.map(p => [
        p.title,
        p.thematicArea,
        STATUS[p.status] ?? p.status,
        p.owner,
        p.members,
        String(hours(p.approvedMinutes)).replace(".", ","),
        p.pendingCount,
        p.tasksDone,
        p.tasksTotal,
        p.tasksOverdue,
        p.budgetCents === null
          ? ""
          : (p.budgetCents / 100).toFixed(2).replace(".", ","),
        (p.spentCents / 100).toFixed(2).replace(".", ","),
        p.executionPct === null
          ? ""
          : p.executionPct.toLocaleString("pt-BR", PCT),
        p.expensesWithoutProof,
        p.lastActivity ? formatDateBr(p.lastActivity) : "",
      ]),
    ]);
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `indicadores-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Indicadores exportados.");
  };

  const k = data?.kpis;
  const maxArea = Math.max(1, ...(data?.hoursByArea ?? []).map(a => a.minutes));
  const chartData = (data?.hoursByMonth ?? []).map(m => ({
    mes: formatMonthBr(m.month),
    Aprovadas: hours(m.approved),
    Pendentes: hours(m.pending),
  }));
  const hasMonthly = chartData.some(m => m.Aprovadas + m.Pendentes > 0);

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        <div className="bg-brand-700 pt-8 pb-16 relative overflow-hidden">
          <div className="container relative z-10">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-white/95 hover:text-white text-sm font-semibold mb-6"
            >
              <ArrowLeft className="w-4 h-4" /> Dashboard
            </Link>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-2xl font-extrabold text-white mb-1">
                  Indicadores
                </h1>
                <p className="text-white/95 text-sm">
                  {data?.scope === "instituicao"
                    ? "Todos os projetos aprovados da instituição"
                    : "Os projetos que você coordena"}
                  {data &&
                    ` · atualizado em ${new Date(data.generatedAt).toLocaleString("pt-BR")}`}
                </p>
              </div>
              {data && (
                <Button
                  onClick={exportCsv}
                  className="bg-white text-brand-700 hover:bg-muted font-bold rounded-full shadow-md"
                >
                  <Download className="w-4 h-4 mr-2" /> Exportar CSV
                </Button>
              )}
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16 space-y-6">
          {error ? (
            <div className="bg-white rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
              Indicadores disponíveis para professores e administradores.
            </div>
          ) : isLoading || !data || !k ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-24 bg-white rounded-2xl skeleton" />
              ))}
            </div>
          ) : data.projects.length === 0 ? (
            <div className="bg-white rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
              Nenhum projeto aprovado no seu escopo ainda.
            </div>
          ) : (
            <>
              <section aria-labelledby="kpi-title">
                <h2 id="kpi-title" className="sr-only">
                  Números-chave
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Kpi
                    icon={Activity}
                    label="Projetos ativos"
                    value={`${k.activeProjects} de ${k.projects}`}
                    sub={`${k.members} participante(s) no total`}
                  />
                  <Kpi
                    icon={Clock}
                    label="Horas aprovadas"
                    value={formatMinutes(k.approvedMinutes)}
                    sub={`${k.pendingEntries} registro(s) aguardando aprovação`}
                  />
                  <Kpi
                    icon={Users}
                    label="Alunos ativos (30 dias)"
                    value={String(k.activeStudents30d)}
                    sub="com horas registradas no período"
                  />
                  <Kpi
                    icon={PiggyBank}
                    label="Execução orçamentária"
                    value={
                      k.executionPct === null
                        ? "—"
                        : `${k.executionPct.toLocaleString("pt-BR", PCT)}%`
                    }
                    sub={`${formatBRL(k.spentCents)} de ${formatBRL(k.budgetCents)} previstos`}
                  />
                  <Kpi
                    icon={ListChecks}
                    label="Tarefas concluídas"
                    value={
                      k.completionPct === null
                        ? "—"
                        : `${k.completionPct.toLocaleString("pt-BR", PCT)}%`
                    }
                    sub={`${k.tasksDone} de ${k.tasksTotal}`}
                  />
                  <Kpi
                    icon={AlertTriangle}
                    label="Tarefas atrasadas"
                    value={String(k.tasksOverdue)}
                    sub="prazo vencido e não concluídas"
                  />
                  <Kpi
                    icon={Timer}
                    label="Análise de propostas"
                    value={
                      k.reviewAvgDays === null
                        ? "—"
                        : `${k.reviewAvgDays.toLocaleString("pt-BR")} dia(s)`
                    }
                    sub={`média em ${k.reviewCount} proposta(s) analisada(s)`}
                  />
                  <Kpi
                    icon={AlertOctagon}
                    label="Alertas"
                    value={String(data.alerts.length)}
                    sub={`${data.alerts.filter(a => a.severity === "critico").length} crítico(s)`}
                  />
                </div>
              </section>

              <section
                aria-labelledby="alertas-title"
                className="bg-white rounded-2xl border border-border p-5"
              >
                <h2 id="alertas-title" className="text-lg font-bold">
                  Alertas automáticos
                </h2>
                <p className="text-sm text-muted-foreground mt-1 mb-4">
                  Regras: orçamento a partir de {data.rules.budgetWarnPct}%,
                  tarefas vencidas, horas pendentes há mais de{" "}
                  {data.rules.pendingDays} dias, projeto ativo sem registros há{" "}
                  {data.rules.inactiveDays} dias e gastos sem comprovação.
                </p>
                {data.alerts.length === 0 ? (
                  <p className="rounded-xl bg-green-50 border border-green-200 p-4 text-sm text-green-900">
                    Nenhum alerta: todos os projetos dentro das regras.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {data.alerts.map((a, i) => {
                      const sv = SEVERITY[a.severity];
                      return (
                        <li key={`${a.projectId}-${a.rule}-${i}`}>
                          <Link
                            href={a.link}
                            className={`flex items-start gap-3 rounded-xl border p-3 hover:shadow-sm transition-shadow ${sv.className}`}
                          >
                            <sv.icon
                              className="w-5 h-5 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span className="flex-1 min-w-0 text-sm">
                              <strong>{sv.label}:</strong> {a.projectTitle}.{" "}
                              {a.message}
                            </span>
                            <ArrowRight
                              className="w-4 h-4 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section
                  aria-labelledby="mes-title"
                  className="bg-white rounded-2xl border border-border p-5"
                >
                  <h2 id="mes-title" className="text-lg font-bold">
                    Horas por mês (últimos 12 meses)
                  </h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Pela data do trabalho; registros rejeitados não entram.
                  </p>
                  {hasMonthly ? (
                    <>
                      <table className="sr-only">
                        <caption>Horas por mês</caption>
                        <thead>
                          <tr>
                            <th>Mês</th>
                            <th>Aprovadas</th>
                            <th>Pendentes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {chartData.map(m => (
                            <tr key={m.mes}>
                              <td>{m.mes}</td>
                              <td>{m.Aprovadas} h</td>
                              <td>{m.Pendentes} h</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div aria-hidden="true">
                        <ResponsiveContainer width="100%" height={240}>
                          <BarChart
                            data={chartData}
                            margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke={CHART.grid}
                              vertical={false}
                            />
                            <XAxis
                              dataKey="mes"
                              tick={{ fontSize: 11, fill: CHART.axis }}
                              tickLine={false}
                              axisLine={false}
                              interval="preserveStartEnd"
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: CHART.axis }}
                              tickLine={false}
                              axisLine={false}
                              allowDecimals={false}
                              unit="h"
                            />
                            <Tooltip
                              cursor={{ fill: "rgba(0,0,0,0.04)" }}
                              contentStyle={{
                                borderRadius: "12px",
                                border: `1px solid ${CHART.grid}`,
                                fontSize: "12px",
                              }}
                              formatter={(v, name) => [`${v} h`, name]}
                            />
                            <Legend
                              iconType="circle"
                              iconSize={8}
                              wrapperStyle={{ fontSize: "12px" }}
                            />
                            <Bar
                              dataKey="Aprovadas"
                              stackId="h"
                              fill={CHART.approved}
                              stroke="#fff"
                              strokeWidth={1}
                            />
                            <Bar
                              dataKey="Pendentes"
                              stackId="h"
                              fill={CHART.pending}
                              stroke="#fff"
                              strokeWidth={1}
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  ) : (
                    <p className="h-[240px] flex items-center justify-center text-sm text-muted-foreground">
                      Nenhuma hora registrada nos últimos 12 meses.
                    </p>
                  )}
                </section>

                <section
                  aria-labelledby="area-title"
                  className="bg-white rounded-2xl border border-border p-5"
                >
                  <h2 id="area-title" className="text-lg font-bold">
                    Horas aprovadas por área temática
                  </h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Soma de todo o período, por área do projeto.
                  </p>
                  <ul className="space-y-3">
                    {data.hoursByArea.map(a => (
                      <li key={a.area} className="text-sm">
                        <div className="flex justify-between gap-2">
                          <span>
                            {a.area}{" "}
                            <span className="text-muted-foreground">
                              ({a.projects} projeto{a.projects !== 1 && "s"})
                            </span>
                          </span>
                          <strong>{formatMinutes(a.minutes)}</strong>
                        </div>
                        <div
                          className="h-2 rounded-full bg-muted mt-1 overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${(a.minutes / maxArea) * 100}%`,
                              backgroundColor: CHART.approved,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <section
                aria-labelledby="gap-title"
                className="bg-white rounded-2xl border border-border p-5"
              >
                <h2 id="gap-title" className="text-lg font-bold">
                  Lacuna de competências
                </h2>
                <p className="text-sm text-muted-foreground mt-1 mb-4">
                  Competências pedidas pelos projetos ativos × alunos que as
                  declaram no perfil. Onde falta gente, vale oferecer oficina ou
                  divulgar a vaga.
                </p>
                {data.skillsGap.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Os projetos ativos ainda não informaram competências.
                  </p>
                ) : (
                  <div
                    className="overflow-x-auto"
                    // Região rolável precisa de foco pelo teclado (WCAG 2.1.1 / axe scrollable-region-focusable).
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                    tabIndex={0}
                    role="region"
                    aria-label="Tabela de lacuna de competências"
                  >
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-muted-foreground border-b border-border">
                          <th className="py-2 pr-3 font-semibold">
                            Competência
                          </th>
                          <th className="py-2 pr-3 font-semibold text-right">
                            Projetos que pedem
                          </th>
                          <th className="py-2 pr-3 font-semibold text-right">
                            Alunos com
                          </th>
                          <th className="py-2 pr-3 font-semibold text-right">
                            Nível avançado
                          </th>
                          <th className="py-2 font-semibold">Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.skillsGap.map(g => (
                          <tr
                            key={g.skill}
                            className="border-b border-border last:border-0"
                          >
                            <td className="py-2 pr-3 font-semibold">
                              {g.skill}
                            </td>
                            <td className="py-2 pr-3 text-right">
                              {g.projects}
                            </td>
                            <td className="py-2 pr-3 text-right">
                              {g.students}
                            </td>
                            <td className="py-2 pr-3 text-right">
                              {g.advanced}
                            </td>
                            <td className="py-2">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${GAP[g.status].className}`}
                              >
                                {GAP[g.status].label}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section
                aria-labelledby="proj-title"
                className="bg-white rounded-2xl border border-border p-5"
              >
                <h2 id="proj-title" className="text-lg font-bold mb-4">
                  Projetos
                </h2>
                <div
                  className="overflow-x-auto"
                  // Região rolável precisa de foco pelo teclado (WCAG 2.1.1 / axe scrollable-region-focusable).
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                  tabIndex={0}
                  role="region"
                  aria-label="Tabela de indicadores por projeto"
                >
                  <table className="w-full text-sm min-w-[760px]">
                    <thead>
                      <tr className="text-left text-muted-foreground border-b border-border">
                        <th className="py-2 pr-3 font-semibold">Projeto</th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Membros
                        </th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Horas aprov.
                        </th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Pendentes
                        </th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Tarefas
                        </th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Executado
                        </th>
                        <th className="py-2 pr-3 font-semibold text-right">
                          Execução
                        </th>
                        <th className="py-2 font-semibold">Última atividade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.projects.map(p => (
                        <tr
                          key={p.id}
                          className="border-b border-border last:border-0 align-top"
                        >
                          <td className="py-2 pr-3">
                            <Link
                              href={`/projetos/${p.id}`}
                              className="font-semibold text-brand-700 hover:underline"
                            >
                              {p.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {p.thematicArea} · {STATUS[p.status] ?? p.status}
                            </p>
                          </td>
                          <td className="py-2 pr-3 text-right">{p.members}</td>
                          <td className="py-2 pr-3 text-right">
                            {formatMinutes(p.approvedMinutes)}
                          </td>
                          <td className="py-2 pr-3 text-right">
                            {p.pendingCount}
                          </td>
                          <td className="py-2 pr-3 text-right">
                            {p.tasksDone}/{p.tasksTotal}
                            {p.tasksOverdue > 0 && (
                              <span className="block text-xs font-semibold text-amber-800">
                                {p.tasksOverdue} atrasada(s)
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-right">
                            {formatBRL(p.spentCents)}
                            {p.budgetCents !== null && (
                              <span className="block text-xs text-muted-foreground">
                                de {formatBRL(p.budgetCents)}
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2 pr-3 text-right font-semibold ${p.executionPct !== null && p.executionPct > 100 ? "text-red-700" : ""}`}
                          >
                            {p.executionPct === null
                              ? "—"
                              : `${p.executionPct.toLocaleString("pt-BR", PCT)}%`}
                          </td>
                          <td className="py-2">
                            {p.lastActivity
                              ? formatDateBr(p.lastActivity)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
