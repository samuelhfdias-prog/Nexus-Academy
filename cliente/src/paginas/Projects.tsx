import { Logo } from "@cliente/componentes/Logo";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, Award, CalendarDays, Handshake, Plus, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { ProjectCard } from "@cliente/componentes/projects/ProjectCard";
import { trpc } from "@cliente/biblioteca/trpc";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cliente/componentes/ui/select";
import { Badge } from "@cliente/componentes/ui/badge";
import { THEMATIC_AREAS } from "@compartilhado/const";

const STATUS_OPTIONS = [
  { value: "todos", label: "Todos os status" },
  { value: "ativo", label: "Ativo" },
  { value: "concluido", label: "Concluído" },
  { value: "em_pausa", label: "Em Pausa" },
];

const DEFAULT_OPPORTUNITY = {
  value: "pesquisa",
  icon: Logo,
  label: "Pesquisa",
  title: "Linhas de pesquisa em andamento",
  description: "Veja os projetos aprovados e use os filtros para encontrar temas próximos ao seu curso e interesse acadêmico.",
  actionHref: "/projetos",
  actionLabel: "Explorar projetos",
  color: "text-primary",
  bg: "bg-secondary",
  border: "border-primary/20",
};

const OPPORTUNITIES = [
  {
    value: "bolsas",
    icon: Award,
    label: "Bolsas",
    title: "Bolsas e chamadas abertas",
    description: "Acesse a vitrine de chamadas para encontrar bolsas, monitorias ou editais de iniciação científica.",
    actionHref: "/editais?categoria=bolsa",
    actionLabel: "Ver chamadas",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
  },
  {
    value: "eventos",
    icon: CalendarDays,
    label: "Eventos",
    title: "Eventos, oficinas e apresentações",
    description: "Acompanhe apresentações, oficinas, visitas técnicas, mostras e atividades ligadas aos projetos.",
    actionHref: "/editais?categoria=evento",
    actionLabel: "Ver eventos",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
  },
  {
    value: "vagas",
    icon: Handshake,
    label: "Equipes",
    title: "Projetos procurando alunos",
    description: "Veja chamadas de vagas e depois atualize seu perfil para ser encontrado por competências.",
    actionHref: "/editais?categoria=vaga",
    actionLabel: "Ver vagas",
    color: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
  },
  DEFAULT_OPPORTUNITY,
];

export default function Projects() {
  const { user, isAuthenticated } = useAuth();
  const [location, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [area, setArea] = useState("todas");
  const [skillId, setSkillId] = useState("todas");
  const [tag, setTag] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [advisorId, setAdvisorId] = useState("");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedOpportunity, setSelectedOpportunity] = useState("pesquisa");

  const { data, isLoading, isError, refetch } = trpc.phase4.searchProjects.useQuery({
    search: search || undefined,
    status: status as "ativo" | "concluido" | "em_pausa" | "todos",
    thematicArea: area !== "todas" ? area : undefined,
    skillId: skillId !== "todas" ? Number(skillId) : undefined,
    tag: tag || undefined,
    periodStart: periodStart || undefined,
    periodEnd: periodEnd || undefined,
    advisorId: advisorId ? Number(advisorId) : undefined,
    page,
    limit: 12,
  });
  const { data: skills } = trpc.skills.list.useQuery();
  const { data: researchers } = trpc.phase4.publicResearchers.useQuery();

  const activeFilters = [
    status !== "todos" && STATUS_OPTIONS.find((s) => s.value === status)?.label,
    area !== "todas" && area,
    skillId !== "todas" && skills?.find((s) => s.id === Number(skillId))?.name,
    tag && `Tag: ${tag}`,
    periodStart && `A partir de ${new Date(periodStart + "T12:00:00Z").toLocaleDateString("pt-BR")}`,
    periodEnd && `Até ${new Date(periodEnd + "T12:00:00Z").toLocaleDateString("pt-BR")}`,
    advisorId && `Orientador: ${researchers?.find((item) => item.user.id === Number(advisorId))?.user.name ?? advisorId}`,
  ].filter(Boolean) as string[];

  const clearFilters = () => {
    setStatus("todos");
    setArea("todas");
    setSkillId("todas");
    setTag("");
    setPeriodStart("");
    setPeriodEnd("");
    setAdvisorId("");
    setSearch("");
    setPage(1);
  };

  useEffect(() => {
    const query = location.includes("?") ? location.split("?")[1] : window.location.search.replace("?", "");
    const queryParams = new URLSearchParams(query);
    const opportunity = queryParams.get("oportunidade");
    const orientador = queryParams.get("orientador");
    if (opportunity && OPPORTUNITIES.some((item) => item.value === opportunity)) {
      setSelectedOpportunity(opportunity);
    }
    if (orientador) {
      setAdvisorId(orientador);
      setShowFilters(true);
    }
  }, [location]);

  const activeOpportunity =
    OPPORTUNITIES.find((item) => item.value === selectedOpportunity) ?? DEFAULT_OPPORTUNITY;
  const ActiveOpportunityIcon = activeOpportunity.icon;

  const selectOpportunity = (value: string) => {
    if (value === "bolsas") {
      navigate("/editais?categoria=bolsa");
      return;
    }
    if (value === "eventos") {
      navigate("/editais?categoria=evento");
      return;
    }
    if (value === "vagas") {
      navigate("/editais?categoria=vaga");
      return;
    }

    setSelectedOpportunity(value);
    navigate("/projetos");
  };

  const canCreate = isAuthenticated && (user?.role === "professor" || user?.role === "admin");
  const totalProjects = data?.total ?? 0;
  const projectsCountText = totalProjects === 1
    ? "1 projeto encontrado na plataforma"
    : `${totalProjects} projetos encontrados na plataforma`;

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        {/* Page Header */}
        <div className="bg-primary pt-8 pb-16 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white -translate-y-1/2 translate-x-1/2" />
          </div>
          <div className="container relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-800 text-white mb-2">Projetos de PD&I</h1>
                <p className="text-white/80 text-sm">
                  Encontre equipes, linhas de pesquisa e orientadores. Chamadas e eventos ficam em Editais. {projectsCountText}.
                </p>
              </div>
              {canCreate && (
                <Link href="/projetos/novo">
                  <Button className="bg-white text-primary hover:bg-background font-700 rounded-full shadow-md">
                    <Plus className="w-4 h-4 mr-2" />
                    Cadastrar projeto
                  </Button>
                </Link>
              )}
            </div>
          </div>
          <div className="absolute bottom-0 left-0 w-full">
            <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="w-full h-10 text-background">
              <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" fill="currentColor" />
            </svg>
          </div>
        </div>

        <div className="container -mt-6 pb-16 relative z-10">
          <div className="bg-white rounded-2xl border border-border p-5 mb-6 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary text-primary text-xs font-800 mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  Vitrine para alunos
                </div>
                <h2 className="text-xl font-800 text-foreground mb-2">
                  Participe de pesquisas que viram experiência real
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
                  Esta área destaca projetos ativos, orientação e produção acadêmica.
                  Bolsas, eventos e vagas agora ficam em uma vitrine própria com inscrição registrada.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full lg:w-auto lg:min-w-[420px]">
                {OPPORTUNITIES.map((item) => {
                  const isActive = activeOpportunity.value === item.value;
                  return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => selectOpportunity(item.value)}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      isActive
                        ? `${item.bg} ${item.border} ${item.color} shadow-sm`
                        : "border-border bg-background text-foreground hover:border-primary/40"
                    }`}
                    aria-pressed={isActive}
                  >
                    <item.icon className="w-4 h-4 text-primary mx-auto mb-2" />
                    <p className={`text-xs font-800 ${isActive ? item.color : "text-foreground"}`}>{item.label}</p>
                  </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className={`rounded-2xl border ${activeOpportunity.border} ${activeOpportunity.bg} p-5 mb-6`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/70 border border-white flex items-center justify-center shrink-0">
                  <ActiveOpportunityIcon className={`w-5 h-5 ${activeOpportunity.color}`} />
                </div>
                <div>
                  <h3 className="font-800 text-foreground text-base mb-1">{activeOpportunity.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
                    {activeOpportunity.description}
                  </p>
                </div>
              </div>
              <Link href={activeOpportunity.actionHref}>
                <Button variant="outline" className="rounded-full bg-white/80 border-white font-800">
                  {activeOpportunity.actionLabel}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white rounded-2xl border border-border p-4 mb-6 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar projetos por título ou descrição..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="pl-9 border-border focus:border-primary focus:ring-primary/20 rounded-xl"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 rounded-xl border-border font-600 ${showFilters ? "bg-secondary border-primary text-primary" : ""}`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filtros
                {activeFilters.length > 0 && (
                  <span className="w-5 h-5 rounded-full bg-primary text-white text-xs flex items-center justify-center font-700">
                    {activeFilters.length}
                  </span>
                )}
              </Button>
            </div>

            {/* Expanded Filters */}
            {showFilters && (
              <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3">
                <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
                  <SelectTrigger className="rounded-xl border-border">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={area} onValueChange={(v) => { setArea(v); setPage(1); }}>
                  <SelectTrigger className="rounded-xl border-border">
                    <SelectValue placeholder="Área Temática" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as Áreas</SelectItem>
                    {THEMATIC_AREAS.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={skillId} onValueChange={(v) => { setSkillId(v); setPage(1); }}>
                  <SelectTrigger className="rounded-xl border-border">
                    <SelectValue placeholder="Competência" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as competências</SelectItem>
                    {skills?.map((skill) => (
                      <SelectItem key={skill.id} value={String(skill.id)}>
                        {skill.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={advisorId || "todos"} onValueChange={(v) => { setAdvisorId(v === "todos" ? "" : v); setPage(1); }}>
                  <SelectTrigger className="rounded-xl border-border">
                    <SelectValue placeholder="Orientador" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os orientadores</SelectItem>
                    {researchers?.map(({ user: researcher }) => (
                      <SelectItem key={researcher.id} value={String(researcher.id)}>
                        {researcher.name ?? researcher.email ?? "Pesquisador"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  value={tag}
                  onChange={(e) => { setTag(e.target.value); setPage(1); }}
                  placeholder="Tag, edital ou linha"
                  className="rounded-xl border-border"
                />

                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="date"
                    value={periodStart}
                    onChange={(e) => { setPeriodStart(e.target.value); setPage(1); }}
                    className="rounded-xl border-border"
                    title="Início do período"
                  />
                  <Input
                    type="date"
                    value={periodEnd}
                    onChange={(e) => { setPeriodEnd(e.target.value); setPage(1); }}
                    className="rounded-xl border-border"
                    title="Fim do período"
                  />
                </div>

                {activeFilters.length > 0 && (
                  <Button variant="ghost" onClick={clearFilters} className="rounded-xl text-muted-foreground hover:text-red-500">
                    <X className="w-4 h-4 mr-1" /> Limpar
                  </Button>
                )}
              </div>
            )}

            {/* Active Filter Tags */}
            {activeFilters.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {activeFilters.map((f) => (
                  <Badge key={f} variant="secondary" className="bg-secondary text-primary border border-primary/20 font-600">
                    {f}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Projects Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-border p-5 h-56">
                  <div className="skeleton h-4 w-24 mb-3 rounded" />
                  <div className="skeleton h-5 w-3/4 mb-2 rounded" />
                  <div className="skeleton h-4 w-full mb-1 rounded" />
                  <div className="skeleton h-4 w-2/3 rounded" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-8 text-center text-sm text-red-700">
              <h3 className="font-800">Não foi possível carregar os projetos.</h3>
              <p className="mt-1">Tente novamente para atualizar a vitrine de pesquisa.</p>
              <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : data?.data && data.data.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.data.map(({ project, owner, memberCount }) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    owner={owner}
                    memberCount={memberCount ?? 0}
                  />
                ))}
              </div>

              {/* Pagination */}
              {data.total > 12 && (
                <div className="flex justify-center gap-2 mt-10">
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="rounded-xl"
                  >
                    Anterior
                  </Button>
                  <span className="flex items-center px-4 text-sm text-muted-foreground font-600">
                    Página {page} de {Math.ceil(data.total / 12)}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={page >= Math.ceil(data.total / 12)}
                    className="rounded-xl"
                  >
                    Próxima
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-20">
              <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
                <Logo className="w-10 h-10 text-primary/40" />
              </div>
              <h3 className="font-700 text-foreground text-lg mb-2">Nenhum projeto encontrado</h3>
              <p className="text-muted-foreground text-sm mb-6">
                {activeFilters.length > 0 || search
                  ? "Tente ajustar os filtros ou a busca."
                  : "Ainda não há projetos cadastrados na plataforma."}
              </p>
              {(activeFilters.length > 0 || search) && (
                <Button onClick={clearFilters} variant="outline" className="rounded-full border-primary text-primary">
                  Limpar filtros
                </Button>
              )}
              {canCreate && !activeFilters.length && !search && (
                <Link href="/projetos/novo">
                  <Button className="bg-primary hover:bg-primary/90 text-white rounded-full ml-3">
                    <Plus className="w-4 h-4 mr-2" /> Criar Primeiro Projeto
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
