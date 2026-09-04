import { Logo } from "@cliente/componentes/Logo";
import { Link } from "wouter";
import {
  Award, Users, Zap, TrendingUp, ArrowRight, BarChart2,
  CheckCircle, PlayCircle, Plus, Bell, FileEdit, GraduationCap,
  CalendarDays, ClipboardList, FileText, Megaphone, ShieldCheck, Sparkles
} from "lucide-react";
import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { trpc } from "@cliente/biblioteca/trpc";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import { getLoginUrl } from "@cliente/const";
import { StatusBadge } from "@cliente/componentes/ui/StatusBadge";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { useEffect, useState, type ElementType } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@cliente/componentes/ui/dialog";
import { Button } from "@cliente/componentes/ui/button";

const COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--success)",
];

const STUDENT_OPPORTUNITIES = [
  {
    icon: Award,
    title: "Bolsas e editais",
    description: "Acompanhe chamadas de iniciação científica, monitoria e apoio a projetos.",
    href: "/editais?categoria=bolsa",
  },
  {
    icon: CalendarDays,
    title: "Eventos e oficinas",
    description: "Veja oportunidades de apresentação, capacitação e encontros do projeto.",
    href: "/editais?categoria=evento",
  },
  {
    icon: Megaphone,
    title: "Equipes abertas",
    description: "Encontre projetos que procuram alunos com competências específicas.",
    href: "/editais?categoria=vaga",
  },
];

const PROFESSOR_FLOW = [
  { icon: ClipboardList, label: "Cadastro e plano de pesquisa" },
  { icon: Users, label: "Equipe vinculada" },
  { icon: CalendarDays, label: "Cronograma e prazos" },
  { icon: FileText, label: "Diário, entregas e relatórios" },
  { icon: BarChart2, label: "Indicadores gerenciais" },
];

function StatCard({
  icon: Icon, label, value, sub, color = "var(--primary)", bgColor = "var(--secondary)"
}: {
  icon: ElementType;
  label: string;
  value: number | string;
  sub?: string;
  color?: string;
  bgColor?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover">
      <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: bgColor }}>
        <Icon className="w-6 h-6" style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-800 text-foreground">{value}</p>
        <p className="text-sm font-600 text-muted-foreground">{label}</p>
        {sub && <p className="text-xs text-muted-foreground/70 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

const ONBOARDING_BY_ROLE = {
  aluno: {
    title: "Comece encontrando uma oportunidade",
    description: "O Nexus Academic mostra bolsas, eventos, equipes abertas e projetos compatíveis com suas competências.",
    steps: [
      "Atualize suas competências no perfil.",
      "Veja chamadas abertas em Editais.",
      "Envie uma proposta ou solicite entrada em um projeto.",
    ],
  },
  professor: {
    title: "Organize o ciclo do projeto",
    description: "Sua área concentra revisão de propostas, equipe, cronograma, tarefas, anexos, relatórios e indicadores.",
    steps: [
      "Revise propostas pendentes.",
      "Cadastre chamadas para atrair alunos.",
      "Acompanhe entregas e relatórios no projeto.",
    ],
  },
  admin: {
    title: "Acompanhe a visão institucional",
    description: "O painel administrativo ajuda a validar usuários, auditar projetos e observar gargalos do fluxo acadêmico.",
    steps: [
      "Revise perfis e papéis de usuários.",
      "Acompanhe solicitações pendentes.",
      "Use os indicadores para apresentar evolução ao professor responsável.",
    ],
  },
} as const;

function DashboardLoadingState() {
  return (
    <AppLayout>
      <div className="min-h-screen bg-background px-4 pt-28">
        <div className="container space-y-5" role="status" aria-live="polite">
          <div className="h-28 animate-pulse rounded-2xl bg-primary/20" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
          <span className="sr-only">Carregando seu painel.</span>
        </div>
      </div>
    </AppLayout>
  );
}

export default function Dashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const { data: stats, isLoading } = trpc.dashboard.stats.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const { data: myProjects } = trpc.projects.myProjects.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Role-specific data
  const { data: myProposals } = trpc.studentProjects.listMine.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "aluno",
  });
  const { data: pendingProposals } = trpc.studentProjects.listPending.useQuery(undefined, {
    enabled: isAuthenticated && (user?.role === "professor" || user?.role === "admin"),
  });

  useEffect(() => {
    if (!user?.role) return;

    const storageKey = `nexus-onboarding-${user.role}`;
    if (window.localStorage.getItem(storageKey) !== "visto") {
      setShowOnboarding(true);
    }
  }, [user?.role]);

  const closeOnboarding = () => {
    if (user?.role) {
      window.localStorage.setItem(`nexus-onboarding-${user.role}`, "visto");
    }
    setShowOnboarding(false);
  };

  if (loading) {
    return <DashboardLoadingState />;
  }

  if (!isAuthenticated) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
              <BarChart2 className="w-10 h-10 text-primary/40" />
            </div>
            <h2 className="text-xl font-700 text-foreground mb-2">Acesso restrito</h2>
            <p className="text-muted-foreground text-sm mb-6">Faça login para acessar ao dashboard analítico.</p>
            <a href={getLoginUrl()} className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-full font-700 text-sm hover:bg-primary/90 transition-colors">
              Entrar na Plataforma <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </AppLayout>
    );
  }

  const isAluno = user?.role === "aluno";
  const isProfessorOrAdmin = user?.role === "professor" || user?.role === "admin";
  const canCreate = isProfessorOrAdmin;
  const onboarding = user?.role ? ONBOARDING_BY_ROLE[user.role] : undefined;

  const pendingCount = pendingProposals?.length ?? 0;
  const myDraftCount = myProposals?.filter((p) => p.project.status === "rascunho").length ?? 0;
  const myPendingCount = myProposals?.filter((p) => p.project.status === "pendente_aprovacao").length ?? 0;

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <div className="bg-primary pt-8 pb-20 relative overflow-hidden">
          <div className="container relative z-10">
                    <div className="flex items-center justify-between">
              <div>
                <p className="text-white/70 text-sm mb-1">Bem-vindo de volta,</p>
                <h1 className="text-2xl font-800 text-white">{user?.name ?? "Usuário"}</h1>
                <span className="inline-flex items-center mt-1 px-2.5 py-1 rounded-full bg-white/20 text-white/90 text-xs font-700">
                  {user?.role === "admin" ? "Administrador" : user?.role === "professor" ? "Professor" : "Aluno"}
                </span>
              </div>
              <div className="flex gap-2">
                {canCreate && (
                  <Link href="/projetos/novo">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-primary rounded-full font-700 text-sm shadow-md hover:bg-background transition-all active:scale-[0.97]">
                      <Plus className="w-4 h-4" /> Novo Projeto
                    </button>
                  </Link>
                )}
                {isAluno && (
                  <Link href="/minhas-propostas">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-primary rounded-full font-700 text-sm shadow-md hover:bg-background transition-all active:scale-[0.97]">
                      <FileEdit className="w-4 h-4" /> Minhas Propostas
                      {(myDraftCount + myPendingCount) > 0 && (
                        <span className="ml-1 bg-primary text-white text-xs rounded-full px-1.5 py-0.5">
                          {myDraftCount + myPendingCount}
                        </span>
                      )}
                    </button>
                  </Link>
                )}
              </div>
            </div>
          </div>
          <div className="absolute bottom-0 left-0 w-full">
            <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="w-full h-10 text-background">
              <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" fill="currentColor" />
            </svg>
          </div>
        </div>

        <div className="container -mt-6 pb-16 space-y-8">
          {/* Role-specific quick actions */}
          {isAluno && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link href="/minhas-propostas">
                <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover cursor-pointer hover:border-primary/40 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                    <FileEdit className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-700 text-foreground">Minhas Propostas</p>
                    <p className="text-sm text-muted-foreground">
                      {myDraftCount > 0 ? `${myDraftCount} rascunho(s) para enviar` :
                       myPendingCount > 0 ? `${myPendingCount} aguardando revisão` :
                       "Proponha um novo projeto"}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground/70" />
                </div>
              </Link>
              <Link href="/projetos">
                <div className="bg-white rounded-2xl border border-border p-5 flex items-center gap-4 card-hover cursor-pointer hover:border-primary/40 transition-all">
                  <div className="w-12 h-12 rounded-xl bg-info/10 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6 text-indigo-500" />
                  </div>
                  <div className="flex-1">
                    <p className="font-700 text-foreground">Explorar Projetos</p>
                    <p className="text-sm text-muted-foreground">Encontre projetos para participar</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground/70" />
                </div>
              </Link>
            </div>
          )}

          {isAluno && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-5">
              <div className="bg-nexus-deep rounded-2xl border border-nexus-deep p-6 text-white">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-800 uppercase tracking-wide text-accent mb-2">
                      Chamariz do projeto
                    </p>
                    <h2 className="text-xl font-800 mb-2">Oportunidades para você entrar em pesquisa</h2>
                    <p className="text-sm text-white/70 leading-relaxed">
                      Bolsas, eventos e equipes abertas ficam visíveis para mostrar que o projeto
                      não é só cadastro: é porta de entrada para experiência, portfólio e produção acadêmica.
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-accent" />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {STUDENT_OPPORTUNITIES.map((item) => (
                    <Link
                      key={item.title}
                      href={item.href}
                      className="group bg-white/10 rounded-xl border border-white/10 p-4 transition-all hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      <item.icon className="w-5 h-5 text-accent mb-3" />
                      <p className="font-800 text-sm mb-1 flex items-center gap-1">
                        {item.title}
                        <ArrowRight className="w-3.5 h-3.5 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
                      </p>
                      <p className="text-xs text-white/70 leading-relaxed">{item.description}</p>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-border p-6">
                <p className="text-xs font-800 uppercase tracking-wide text-primary mb-2">
                  Próximos passos
                </p>
                <h3 className="font-800 text-foreground text-lg mb-4">
                  Prepare seu perfil para ser encontrado
                </h3>
                <div className="space-y-3">
                  {[
                    "Mantenha suas competências atualizadas.",
                    "Procure projetos pela área que combina com seu curso.",
                    "Transforme uma ideia em proposta para avaliação do professor.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                        <CheckCircle className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isProfessorOrAdmin && pendingCount > 0 && (
            <Link href="/aprovacoes">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:bg-amber-100 transition-all">
                <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Bell className="w-6 h-6 text-amber-600" />
                </div>
                <div className="flex-1">
                  <p className="font-700 text-amber-900">
                    {pendingCount} proposta{pendingCount !== 1 ? "s" : ""} de aluno{pendingCount !== 1 ? "s" : ""} aguardando revisão
                  </p>
                  <p className="text-sm text-amber-700">Clique para revisar e aprovar</p>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-500" />
              </div>
            </Link>
          )}

          {isProfessorOrAdmin && pendingCount === 0 && (
            <Link href="/aprovacoes">
              <div className="bg-white border border-border rounded-2xl p-5 flex items-center gap-4 cursor-pointer hover:border-primary/40 transition-all">
                <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  <CheckCircle className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-700 text-foreground">Revisão de Propostas</p>
                  <p className="text-sm text-muted-foreground">Nenhuma proposta pendente no momento</p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground/70" />
              </div>
            </Link>
          )}

          {isProfessorOrAdmin && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary text-primary text-xs font-800 mb-3">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Painel do professor
                  </div>
                  <h2 className="text-xl font-800 text-foreground mb-2">
                    Gestão administrativa separada da experiência do aluno
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    O fluxo do LMPP aparece aqui como apoio à orientação: cadastro, plano,
                    equipe, cronograma, diário, entregas, relatórios e indicadores.
                  </p>
                </div>
                <Link href="/aprovacoes">
                  <button className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white rounded-full font-700 text-sm hover:bg-primary/90 transition-colors">
                    Revisar fila <ArrowRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-5">
                {PROFESSOR_FLOW.map((item) => (
                  <div key={item.label} className="rounded-xl border border-border bg-background p-4">
                    <item.icon className="w-5 h-5 text-primary mb-3" />
                    <p className="text-sm font-700 text-foreground leading-snug">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Stats */}
          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-border p-5 h-24 skeleton" />
              ))}
            </div>
          ) : stats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Logo} label="Total de Projetos" value={stats.totalProjects} sub="na plataforma" />
              <StatCard icon={PlayCircle} label="Projetos Ativos" value={stats.activeProjects} sub="em andamento" color="var(--success)" bgColor="color-mix(in oklch, var(--success) 12%, transparent)" />
              <StatCard icon={Users} label="Membros" value={stats.totalMembers} sub="usuários registrados" color="var(--info)" bgColor="color-mix(in oklch, var(--info) 12%, transparent)" />
              <StatCard icon={Zap} label="Competências" value={stats.totalSkills} sub="habilidades cadastradas" color="var(--warning)" bgColor="color-mix(in oklch, var(--warning) 14%, transparent)" />
            </div>
          ) : null}

          {/* Charts */}
          {stats && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* By Area */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <h3 className="font-700 text-foreground text-base mb-5">Projetos por Área Temática</h3>
                {stats.byArea.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={stats.byArea} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--muted)" />
                      <XAxis dataKey="area" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ borderRadius: "12px", border: "1px solid var(--border)", fontSize: "12px" }}
                        formatter={(v) => [v, "Projetos"]}
                      />
                      <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">
                    Nenhum dado disponível
                  </div>
                )}
              </div>

              {/* By Status */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <h3 className="font-700 text-foreground text-base mb-5">Distribuição por Status</h3>
                {stats.byStatus.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={stats.byStatus.map((s) => ({
                          name: s.status === "ativo" ? "Ativo" : s.status === "concluido" ? "Concluído" : "Em Pausa",
                          value: s.count,
                        }))}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {stats.byStatus.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: "12px", border: "1px solid var(--border)", fontSize: "12px" }}
                      />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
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
                <h3 className="font-700 text-foreground text-base">Meus Projetos</h3>
                <Link href="/projetos" className="text-sm font-700 text-primary hover:text-primary/90 flex items-center gap-1">
                  Ver todos <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {'owned' in myProjects && myProjects.owned.length === 0 && 'memberOf' in myProjects && myProjects.memberOf.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground mb-4">Você ainda não participa de nenhum projeto.</p>
                  <Link href="/projetos">
                    <button className="inline-flex items-center gap-2 px-5 py-2.5 bg-secondary text-primary rounded-full font-700 text-sm hover:bg-secondary/80 transition-colors">
                      Explorar Projetos <ArrowRight className="w-4 h-4" />
                    </button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {'owned' in myProjects && 'memberOf' in myProjects && [...myProjects.owned.slice(0, 3), ...myProjects.memberOf.slice(0, 2)].map((project) => (
                    <Link key={project.id} href={`/projetos/${project.id}`}>
                      <div className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors group cursor-pointer">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                            <Logo className="w-4.5 h-4.5 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-700 text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {project.title}
                            </p>
                            <p className="text-xs text-muted-foreground">{project.thematicArea}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={project.status} />
                          <ArrowRight className="w-4 h-4 text-muted-foreground/70 group-hover:text-primary transition-colors" />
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
                <h3 className="font-700 text-foreground text-base">Projetos Recentes</h3>
                <Link href="/projetos" className="text-sm font-700 text-primary hover:text-primary/90 flex items-center gap-1">
                  Ver todos <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-3">
                {stats.recentProjects.map(({ project, owner }) => (
                  <Link key={project.id} href={`/projetos/${project.id}`}>
                    <div className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors group cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                          <TrendingUp className="w-4.5 h-4.5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-700 text-foreground group-hover:text-primary transition-colors line-clamp-1">
                            {project.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {owner?.name} · {new Date(project.createdAt).toLocaleDateString("pt-BR")}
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
      <Dialog open={showOnboarding && !!onboarding} onOpenChange={(open) => !open && closeOnboarding()}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-900 text-foreground">
              {onboarding?.title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {onboarding?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {onboarding?.steps.map((step, index) => (
              <div key={step} className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-900 text-primary-foreground">
                  {index + 1}
                </span>
                <p className="text-sm leading-relaxed text-muted-foreground">{step}</p>
              </div>
            ))}
          </div>
          <Button onClick={closeOnboarding} className="rounded-xl font-800">
            Entendi, vamos começar
          </Button>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
