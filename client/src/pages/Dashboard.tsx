import { Link } from "wouter";
import {
  Users,
  Zap,
  TrendingUp,
  ArrowRight,
  BarChart2,
  CheckCircle,
  PlayCircle,
  Plus,
  Bell,
  FileEdit,
  GraduationCap,
  FolderKanban,
  Clock,
  Activity,
} from "lucide-react";
import { formatMinutes } from "../../../shared/report";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RecommendedProjects } from "@/components/recommendations/RecommendedProjects";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
/**
 * Cores dos gráficos: todas com ≥ 3:1 sobre branco (WCAG 1.4.11) e a mesma
 * semântica dos selos de status (verde = ativo, azul = concluído, âmbar = pausa).
 */
const CHART = {
  bar: "#1E9A78",
  axis: "#56606E",
  grid: "#E5E7EB",
  status: {
    ativo: "#1E9A78",
    concluido: "#2563EB",
    em_pausa: "#B45309",
  } as Record<string, string>,
};
const STATUS_LABEL: Record<string, string> = {
  ativo: "Ativo",
  concluido: "Concluído",
  em_pausa: "Em pausa",
};

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = "#1E9A78",
  bgColor = "#F3F9F6",
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  sub?: string;
  color?: string;
  bgColor?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover">
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: bgColor }}
      >
        <Icon className="w-6 h-6" style={{ color }} aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-extrabold text-foreground">{value}</p>
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: stats, isLoading } = trpc.dashboard.stats.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const { data: myProjects } = trpc.projects.myProjects.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Role-specific data
  const { data: myProposals } = trpc.studentProjects.listMine.useQuery(
    undefined,
    {
      enabled: isAuthenticated && user?.role === "aluno",
    }
  );
  const { data: pendingProposals } = trpc.studentProjects.listPending.useQuery(
    undefined,
    {
      enabled:
        isAuthenticated &&
        (user?.role === "professor" || user?.role === "admin"),
    }
  );

  const { data: pendingHours } = trpc.timeEntries.pendingSummary.useQuery(
    undefined,
    {
      enabled:
        isAuthenticated &&
        (user?.role === "professor" || user?.role === "admin"),
    }
  );

  const { data: indicators } = trpc.indicators.overview.useQuery(undefined, {
    enabled:
      isAuthenticated && (user?.role === "professor" || user?.role === "admin"),
  });

  if (loading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
              <BarChart2 className="w-10 h-10 text-brand-700/40" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              Acesso Restrito
            </h2>
            <p className="text-muted-foreground text-sm mb-6">
              Faça login para aceder ao dashboard analítico.
            </p>
            <a
              href={getLoginUrl()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-700 text-white rounded-full font-bold text-sm hover:bg-brand-800 transition-colors"
            >
              Entrar na Plataforma <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </AppLayout>
    );
  }

  const isAluno = user?.role === "aluno";
  const isProfessorOrAdmin =
    user?.role === "professor" || user?.role === "admin";
  const canCreate = isProfessorOrAdmin;

  const pendingCount = pendingProposals?.length ?? 0;
  const myDraftCount =
    myProposals?.filter(p => p.project.status === "rascunho").length ?? 0;
  const myPendingCount =
    myProposals?.filter(p => p.project.status === "pendente_aprovacao")
      .length ?? 0;

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Header */}
        <div className="bg-brand-700 pt-8 pb-20 relative overflow-hidden">
          <div className="container relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/95 text-sm mb-1">
                  Bem-vindo de volta,
                </p>
                <h1 className="text-2xl font-extrabold text-white">
                  {user?.name ?? "Usuário"}
                </h1>
                <span className="inline-flex items-center mt-1 px-2.5 py-1 rounded-full bg-black/20 text-white/90 text-xs font-bold">
                  {user?.role === "admin"
                    ? "Administrador"
                    : user?.role === "professor"
                      ? "Professor"
                      : "Aluno"}
                </span>
              </div>
              <div className="flex gap-2">
                {canCreate && (
                  <Link href="/projetos/novo">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-brand-700 rounded-full font-bold text-sm shadow-md hover:bg-muted transition-all active:scale-[0.97]">
                      <Plus className="w-4 h-4" /> Novo Projeto
                    </button>
                  </Link>
                )}
                {isAluno && (
                  <Link href="/minhas-propostas">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-brand-700 rounded-full font-bold text-sm shadow-md hover:bg-muted transition-all active:scale-[0.97]">
                      <FileEdit className="w-4 h-4" /> Minhas Propostas
                      {myDraftCount + myPendingCount > 0 && (
                        <span className="ml-1 bg-brand-700 text-white text-xs rounded-full px-1.5 py-0.5">
                          {myDraftCount + myPendingCount}
                        </span>
                      )}
                    </button>
                  </Link>
                )}
              </div>
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16 space-y-8">
          {/* Role-specific quick actions */}
          {isAluno && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Link href="/minhas-horas">
                <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover cursor-pointer hover:border-brand-500/40 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-foreground">Minhas Horas</p>
                    <p className="text-sm text-muted-foreground">
                      Registre horas e baixe o comprovante em PDF
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </Link>
              <Link href="/minhas-propostas">
                <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover cursor-pointer hover:border-brand-500/40 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                    <FileEdit className="w-6 h-6 text-brand-700" />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-foreground">
                      Minhas Propostas
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {myDraftCount > 0
                        ? `${myDraftCount} rascunho(s) para enviar`
                        : myPendingCount > 0
                          ? `${myPendingCount} aguardando revisão`
                          : "Proponha um novo projeto"}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </Link>
              <Link href="/projetos">
                <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover cursor-pointer hover:border-brand-500/40 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6 text-indigo-500" />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-foreground">
                      Explorar Projetos
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Encontre projetos para participar
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground" />
                </div>
              </Link>
            </div>
          )}

          {isAluno && <RecommendedProjects />}

          {isProfessorOrAdmin && (
            <Link href="/indicadores">
              <div className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:border-brand-500/40 transition-all">
                <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <Activity className="w-6 h-6 text-brand-700" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-foreground">
                    Indicadores e alertas
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {indicators
                      ? indicators.alerts.length > 0
                        ? `${indicators.alerts.length} alerta(s) · ${formatMinutes(indicators.kpis.approvedMinutes)} aprovadas · execução ${indicators.kpis.executionPct ?? "—"}%`
                        : "Nenhum alerta. Horas, orçamento, tarefas e competências em um só painel."
                      : "Horas, orçamento, tarefas e lacuna de competências"}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </Link>
          )}

          {isProfessorOrAdmin &&
            pendingHours &&
            pendingHours.map(p => (
              <Link key={p.projectId} href={`/projetos/${p.projectId}/horas`}>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-amber-100 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-amber-900">
                      {p.count} registro{p.count !== 1 ? "s" : ""} de horas
                      aguardando aprovação
                    </p>
                    <p className="text-sm text-amber-700 truncate">{p.title}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-700" />
                </div>
              </Link>
            ))}

          {isProfessorOrAdmin && pendingCount > 0 && (
            <Link href="/aprovacoes">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-amber-100 transition-all">
                <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Bell className="w-6 h-6 text-amber-600" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-amber-900">
                    {pendingCount} proposta{pendingCount !== 1 ? "s" : ""} de
                    aluno{pendingCount !== 1 ? "s" : ""} aguardando revisão
                  </p>
                  <p className="text-sm text-amber-700">
                    Clique para revisar e aprovar
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-500" />
              </div>
            </Link>
          )}

          {isProfessorOrAdmin && pendingCount === 0 && (
            <Link href="/aprovacoes">
              <div className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:border-brand-500/40 transition-all">
                <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <CheckCircle className="w-6 h-6 text-brand-700" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-foreground">
                    Revisão de Propostas
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Nenhuma proposta pendente no momento
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </Link>
          )}
          {/* Stats */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-border p-5 h-24 skeleton"
                />
              ))}
            </div>
          ) : stats ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={FolderKanban}
                label="Total de Projetos"
                value={stats.totalProjects}
                sub="na plataforma"
              />
              <StatCard
                icon={PlayCircle}
                label="Projetos Ativos"
                value={stats.activeProjects}
                sub="em andamento"
                color="#10B981"
                bgColor="#ECFDF5"
              />
              <StatCard
                icon={Users}
                label="Usuários"
                value={stats.totalMembers}
                sub="cadastrados na plataforma"
                color="#6366F1"
                bgColor="#EEF2FF"
              />
              <StatCard
                icon={Zap}
                label="Competências"
                value={stats.totalSkills}
                sub="habilidades cadastradas"
                color="#F59E0B"
                bgColor="#FFFBEB"
              />
            </div>
          ) : null}

          {/* Charts */}
          {stats && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* By Area */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <h2 className="font-bold text-foreground text-base mb-5">
                  Projetos por Área Temática
                </h2>
                {stats.byArea.length > 0 ? (
                  <>
                    {/* Alternativa textual do gráfico para leitores de tela */}
                    <ul className="sr-only">
                      {stats.byArea.map(a => (
                        <li key={a.area}>
                          {a.area}: {a.count}{" "}
                          {a.count === 1 ? "projeto" : "projetos"}
                        </li>
                      ))}
                    </ul>
                    <div inert aria-hidden="true">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart
                          data={stats.byArea}
                          margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke={CHART.grid}
                          />
                          <XAxis
                            dataKey="area"
                            tick={{ fontSize: 11, fill: CHART.axis }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: CHART.axis }}
                            tickLine={false}
                            axisLine={false}
                            allowDecimals={false}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: `1px solid ${CHART.grid}`,
                              fontSize: "12px",
                            }}
                            formatter={v => [v, "Projetos"]}
                          />
                          <Bar
                            dataKey="count"
                            fill={CHART.bar}
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                ) : (
                  <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">
                    Nenhum dado disponível
                  </div>
                )}
              </div>

              {/* By Status */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <h2 className="font-bold text-foreground text-base mb-5">
                  Distribuição por Status
                </h2>
                {stats.byStatus.length === 1 ? (
                  // Com uma única categoria o donut vira um anel sem informação.
                  <div className="h-[220px] flex flex-col items-center justify-center text-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor: CHART.status[stats.byStatus[0].status],
                      }}
                      aria-hidden="true"
                    />
                    <p className="text-sm text-foreground">
                      {stats.byStatus[0].count === 1
                        ? "O único projeto está"
                        : `Todos os ${stats.byStatus[0].count} projetos estão`}{" "}
                      <strong>
                        {STATUS_LABEL[stats.byStatus[0].status]?.toLowerCase()}
                      </strong>
                      .
                    </p>
                  </div>
                ) : stats.byStatus.length > 1 ? (
                  <>
                    <ul className="sr-only">
                      {stats.byStatus.map(st => (
                        <li key={st.status}>
                          {STATUS_LABEL[st.status] ?? st.status}: {st.count}
                        </li>
                      ))}
                    </ul>
                    <div inert aria-hidden="true">
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie
                            data={stats.byStatus.map(s => ({
                              name: STATUS_LABEL[s.status] ?? s.status,
                              value: s.count,
                              status: s.status,
                            }))}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={85}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {stats.byStatus.map(s => (
                              <Cell
                                key={s.status}
                                fill={CHART.status[s.status] ?? CHART.bar}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: `1px solid ${CHART.grid}`,
                              fontSize: "12px",
                            }}
                          />
                          <Legend
                            iconType="circle"
                            iconSize={8}
                            wrapperStyle={{ fontSize: "12px" }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                ) : (
                  <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">
                    Nenhum dado disponível
                  </div>
                )}
              </div>
            </div>
          )}

          {/* My Projects */}
          {myProjects && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-bold text-foreground text-base">
                  Meus Projetos
                </h2>
                <Link
                  href="/projetos"
                  className="text-sm font-bold text-brand-700 hover:text-brand-800 flex items-center gap-1"
                >
                  Ver todos <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {"owned" in myProjects &&
              myProjects.owned.length === 0 &&
              "memberOf" in myProjects &&
              myProjects.memberOf.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground mb-4">
                    Você ainda não participa de nenhum projeto.
                  </p>
                  <Link href="/projetos">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-secondary text-brand-700 rounded-full font-bold text-sm hover:bg-brand-100 transition-colors">
                      Explorar Projetos <ArrowRight className="w-4 h-4" />
                    </button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {"owned" in myProjects &&
                    "memberOf" in myProjects &&
                    [
                      ...myProjects.owned.slice(0, 3),
                      ...myProjects.memberOf.slice(0, 2),
                    ].map(project => (
                      <Link key={project.id} href={`/projetos/${project.id}`}>
                        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                              <FolderKanban className="w-4.5 h-4.5 text-brand-700" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-foreground group-hover:text-brand-800 transition-colors line-clamp-1">
                                {project.title}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {project.thematicArea}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={project.status} />
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-brand-800 transition-colors" />
                          </div>
                        </div>
                      </Link>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Recent Projects */}
          {stats?.recentProjects && stats.recentProjects.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-bold text-foreground text-base">
                  Projetos Recentes
                </h2>
                <Link
                  href="/projetos"
                  className="text-sm font-bold text-brand-700 hover:text-brand-800 flex items-center gap-1"
                >
                  Ver todos <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-3">
                {stats.recentProjects.map(({ project, owner }) => (
                  <Link key={project.id} href={`/projetos/${project.id}`}>
                    <div className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                          <TrendingUp className="w-4.5 h-4.5 text-brand-700" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground group-hover:text-brand-800 transition-colors line-clamp-1">
                            {project.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {owner?.name} ·{" "}
                            {new Date(project.createdAt).toLocaleDateString(
                              "pt-BR"
                            )}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={project.status} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
