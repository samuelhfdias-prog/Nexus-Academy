import { Logo } from "@/components/Logo";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { THEMATIC_AREAS } from "@shared/const";
import { Search, Plus, SlidersHorizontal, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
const STATUS_OPTIONS = [
  { value: "todos", label: "Todos os Status" },
  { value: "ativo", label: "Ativo" },
  { value: "concluido", label: "Concluído" },
  { value: "em_pausa", label: "Em Pausa" },
];

export default function Projects() {
  const { user, isAuthenticated } = useAuth();
  /*
   * Filtros na URL (?q=&status=&area=&pagina=): o link pode ser compartilhado,
   * e "voltar" restaura a busca. Antes, tudo se perdia ao sair da página.
   */
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  const search = params.get("q") ?? "";
  const status = params.get("status") ?? "todos";
  const area = params.get("area") ?? "todas";
  const page = Math.max(1, Number(params.get("pagina")) || 1);

  const updateParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    navigate(qs ? `/projetos?${qs}` : "/projetos", { replace: true });
  };
  const setStatus = (v: string) =>
    updateParams({ status: v === "todos" ? null : v, pagina: null });
  const setArea = (v: string) =>
    updateParams({ area: v === "todas" ? null : v, pagina: null });
  const setPage = (v: number | ((p: number) => number)) => {
    const n = typeof v === "function" ? v(page) : v;
    updateParams({ pagina: n > 1 ? String(n) : null });
  };

  // Busca com atraso de 300 ms: evita uma requisição a cada tecla.
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => {
    if (searchInput === search) return;
    const t = setTimeout(
      () => updateParams({ q: searchInput.trim() || null, pagina: null }),
      300
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = trpc.projects.list.useQuery({
    search: search || undefined,
    status: status !== "todos" ? status : undefined,
    thematicArea: area !== "todas" ? area : undefined,
    page,
    limit: 12,
  });

  const activeFilters = [
    status !== "todos" && STATUS_OPTIONS.find(s => s.value === status)?.label,
    area !== "todas" && area,
  ].filter(Boolean) as string[];

  const clearFilters = () => {
    setSearchInput("");
    navigate("/projetos", { replace: true });
  };

  const canCreate =
    isAuthenticated && (user?.role === "professor" || user?.role === "admin");
  const totalProjects = data?.total ?? 0;
  const projectsCountText =
    totalProjects === 1
      ? "1 projeto encontrado na plataforma"
      : `${totalProjects} projetos encontrados na plataforma`;

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Page Header */}
        <div className="bg-brand-700 pt-8 pb-16 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white -translate-y-1/2 translate-x-1/2 relative z-10" />
          </div>
          <div className="container relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-extrabold text-white mb-2">
                  Projetos de PD&I
                </h1>
                <p className="text-white/95 text-sm">{projectsCountText}</p>
              </div>
              {canCreate && (
                <Link href="/projetos/novo">
                  <Button className="bg-white text-brand-700 hover:bg-muted font-bold rounded-full shadow-md">
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Projeto
                  </Button>
                </Link>
              )}
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16 relative z-10">
          {/* Search & Filter Bar */}
          <div className="bg-white rounded-2xl border border-border p-4 mb-6 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar projetos por título ou descrição..."
                  type="search"
                  aria-label="Buscar projetos"
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                  className="pl-9 border-border focus:border-brand-600 focus:ring-brand-500/20 rounded-xl"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 rounded-xl border-border font-semibold ${showFilters ? "bg-secondary border-brand-600 text-brand-700" : ""}`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filtros
                {activeFilters.length > 0 && (
                  <span className="w-5 h-5 rounded-full bg-brand-700 text-white text-xs flex items-center justify-center font-bold">
                    {activeFilters.length}
                  </span>
                )}
              </Button>
            </div>

            {/* Expanded Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
                <Select
                  value={status}
                  onValueChange={v => {
                    setStatus(v);
                  }}
                >
                  <SelectTrigger className="flex-1 rounded-xl border-border">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={area}
                  onValueChange={v => {
                    setArea(v);
                  }}
                >
                  <SelectTrigger className="flex-1 rounded-xl border-border">
                    <SelectValue placeholder="Área Temática" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as Áreas</SelectItem>
                    {THEMATIC_AREAS.map(a => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {activeFilters.length > 0 && (
                  <Button
                    variant="ghost"
                    onClick={clearFilters}
                    className="text-muted-foreground hover:text-red-500 rounded-xl"
                  >
                    <X className="w-4 h-4 mr-1" /> Limpar
                  </Button>
                )}
              </div>
            )}

            {/* Active Filter Tags */}
            {activeFilters.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {activeFilters.map(f => (
                  <Badge
                    key={f}
                    variant="secondary"
                    className="bg-secondary text-brand-700 border border-brand-500/20 font-semibold"
                  >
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
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-border p-5 h-56"
                >
                  <div className="skeleton h-4 w-24 mb-3 rounded" />
                  <div className="skeleton h-5 w-3/4 mb-2 rounded" />
                  <div className="skeleton h-4 w-full mb-1 rounded" />
                  <div className="skeleton h-4 w-2/3 rounded" />
                </div>
              ))}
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
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="rounded-xl"
                  >
                    Anterior
                  </Button>
                  <span className="flex items-center px-4 text-sm text-muted-foreground font-semibold">
                    Página {page} de {Math.ceil(data.total / 12)}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPage(p => p + 1)}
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
                <Logo className="w-10 h-10 text-brand-700/40" />
              </div>
              <h2 className="font-bold text-foreground text-lg mb-2">
                Nenhum projeto encontrado
              </h2>
              <p className="text-muted-foreground text-sm mb-6">
                {activeFilters.length > 0 || search
                  ? "Tente ajustar os filtros ou a busca."
                  : "Ainda não há projetos cadastrados na plataforma."}
              </p>
              {(activeFilters.length > 0 || search) && (
                <Button
                  onClick={clearFilters}
                  variant="outline"
                  className="rounded-full border-brand-600 text-brand-700"
                >
                  Limpar filtros
                </Button>
              )}
              {canCreate && !activeFilters.length && !search && (
                <Link href="/projetos/novo">
                  <Button className="bg-brand-700 hover:bg-brand-800 text-white rounded-full ml-3">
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
