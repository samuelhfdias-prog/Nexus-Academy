import { Logo } from "@/components/Logo";
import { useState } from "react";
import { Link } from "wouter";
import {
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Shield,
  ArrowRight,
  ChevronRight,
  Settings,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResetLinkButton } from "@/components/admin/ResetLinkButton";
import { PendingProjectsPanel } from "@/components/admin/PendingProjectsPanel";
import { AuditPanel } from "@/components/admin/AuditPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
const ROLE_LABELS: Record<string, string> = {
  aluno: "Aluno",
  professor: "Professor",
  admin: "Admin",
};

const ROLE_COLORS: Record<string, string> = {
  aluno: "bg-blue-50 text-blue-700 border-blue-200",
  professor: "bg-purple-50 text-purple-700 border-purple-200",
  admin: "bg-secondary text-brand-700 border-brand-500/20",
};

export default function Admin() {
  const { user, isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const [usersPage, setUsersPage] = useState(1);
  const [projectsPage, setProjectsPage] = useState(1);

  const { data: usersData, isLoading: usersLoading } =
    trpc.admin.users.useQuery(
      { page: usersPage, limit: 15 },
      { enabled: isAuthenticated && user?.role === "admin" }
    );

  const { data: projectsData, isLoading: projectsLoading } =
    trpc.admin.allProjects.useQuery(
      { page: projectsPage, limit: 15 },
      { enabled: isAuthenticated && user?.role === "admin" }
    );

  const { data: pendingRequests, isLoading: requestsLoading } =
    trpc.requests.allPending.useQuery(undefined, {
      enabled: isAuthenticated && user?.role === "admin",
    });

  const { data: pendingProjects } = trpc.projectApproval.listPending.useQuery(
    undefined,
    {
      enabled: isAuthenticated && user?.role === "admin",
    }
  );

  const updateRoleMutation = trpc.admin.updateUserRole.useMutation({
    onSuccess: () => {
      toast.success("Papel atualizado com sucesso!");
      utils.admin.users.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const reviewMutation = trpc.requests.review.useMutation({
    onSuccess: (_, vars) => {
      toast.success(
        vars.status === "aprovado"
          ? "Solicitação aprovada!"
          : "Solicitação rejeitada."
      );
      utils.requests.allPending.invalidate();
    },
    onError: err => toast.error(err.message),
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

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="text-center">
            <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
              <Shield className="w-10 h-10 text-brand-700/40" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              Acesso Restrito
            </h2>
            <p className="text-muted-foreground text-sm mb-4">
              Apenas administradores podem aceder a este painel.
            </p>
            {!isAuthenticated ? (
              <a
                href={getLoginUrl()}
                className="inline-flex items-center gap-2 px-6 py-3 bg-brand-700 text-white rounded-full font-bold text-sm"
              >
                Entrar <ArrowRight className="w-4 h-4" />
              </a>
            ) : (
              <Link href="/">
                <Button variant="outline" className="rounded-full">
                  Voltar ao Início
                </Button>
              </Link>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Header */}
        <div className="bg-surface-dark pt-8 pb-20 relative overflow-hidden">
          <div className="container relative z-10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-brand-700 flex items-center justify-center">
                <Settings className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-white">
                  Painel Administrativo
                </h1>
                <p className="text-white/50 text-sm">
                  Gestão de usuários, projetos e solicitações
                </p>
              </div>
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16">
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl border border-border p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
                <Users className="w-5 h-5 text-brand-700" />
              </div>
              <div>
                <p className="text-xl font-extrabold text-foreground">
                  {usersData?.total ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground font-semibold">
                  Usuários
                </p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <Logo className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xl font-extrabold text-foreground">
                  {projectsData?.total ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground font-semibold">
                  Projetos
                </p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-xl font-extrabold text-foreground">
                  {pendingRequests?.length ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground font-semibold">
                  Pendentes
                </p>
              </div>
            </div>
          </div>

          <Tabs defaultValue="requests" className="space-y-4">
            <TabsList className="bg-white border border-border rounded-xl p-1 h-auto flex-wrap justify-start">
              <TabsTrigger
                value="requests"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-brand-700 data-[state=active]:text-white"
              >
                Solicitações{" "}
                {pendingRequests && pendingRequests.length > 0 && (
                  <span className="ml-1.5 w-5 h-5 rounded-full bg-amber-700 text-white text-xs flex items-center justify-center font-bold">
                    {pendingRequests.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="approvals"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-brand-700 data-[state=active]:text-white"
              >
                Aprovação de projetos
                {pendingProjects && pendingProjects.length > 0 && (
                  <span className="ml-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-700 text-white text-xs flex items-center justify-center font-bold">
                    {pendingProjects.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="users"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-brand-700 data-[state=active]:text-white"
              >
                Usuários
              </TabsTrigger>
              <TabsTrigger
                value="projects"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-brand-700 data-[state=active]:text-white"
              >
                Projetos
              </TabsTrigger>
              <TabsTrigger
                value="audit"
                className="rounded-lg text-sm font-semibold data-[state=active]:bg-brand-700 data-[state=active]:text-white"
              >
                Auditoria
              </TabsTrigger>
            </TabsList>

            <TabsContent value="approvals">
              <PendingProjectsPanel currentUserId={user.id} />
            </TabsContent>

            {/* Requests Tab */}
            <TabsContent value="requests">
              <div className="bg-white rounded-2xl border border-border p-6">
                <h2 className="font-bold text-foreground text-base mb-4">
                  Solicitações Pendentes
                </h2>
                {requestsLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="skeleton h-16 rounded-xl" />
                    ))}
                  </div>
                ) : pendingRequests && pendingRequests.length > 0 ? (
                  <div className="space-y-3">
                    {pendingRequests.map(
                      ({ request, user: reqUser, project }) => (
                        <div
                          key={request.id}
                          className="flex items-start justify-between gap-4 p-4 rounded-xl bg-muted border border-border"
                        >
                          <div className="flex items-start gap-3">
                            <Avatar className="w-9 h-9 border border-border">
                              <AvatarFallback className="bg-brand-700 text-white text-xs font-bold">
                                {reqUser.name
                                  ?.split(" ")
                                  .map(n => n[0])
                                  .slice(0, 2)
                                  .join("")
                                  .toUpperCase() ?? "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-bold text-foreground">
                                {reqUser.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Quer participar de:{" "}
                                <span className="font-semibold text-brand-700">
                                  {project.title}
                                </span>
                              </p>
                              {request.message && (
                                <p className="text-xs text-muted-foreground mt-1 italic">
                                  "{request.message}"
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground mt-1">
                                {new Date(request.createdAt).toLocaleDateString(
                                  "pt-BR"
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <Button
                              size="sm"
                              onClick={() =>
                                reviewMutation.mutate({
                                  id: request.id,
                                  status: "aprovado",
                                  projectId: request.projectId,
                                })
                              }
                              disabled={reviewMutation.isPending}
                              className="bg-brand-700 hover:bg-brand-800 text-white rounded-xl text-xs font-bold"
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />{" "}
                              Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                reviewMutation.mutate({
                                  id: request.id,
                                  status: "rejeitado",
                                  projectId: request.projectId,
                                })
                              }
                              disabled={reviewMutation.isPending}
                              className="border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-xs font-bold"
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" /> Rejeitar
                            </Button>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <CheckCircle className="w-10 h-10 text-brand-700/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Nenhuma solicitação pendente.
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users">
              <div className="bg-white rounded-2xl border border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-foreground text-base">
                    Usuários ({usersData?.total ?? 0})
                  </h2>
                </div>
                {usersLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="skeleton h-14 rounded-xl" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {usersData?.data.map(u => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="w-9 h-9 border border-border">
                            <AvatarFallback className="bg-muted text-muted-foreground text-xs font-bold">
                              {u.name
                                ?.split(" ")
                                .map(n => n[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase() ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              {u.name ?? "—"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {u.email ?? "—"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border ${ROLE_COLORS[u.role]}`}
                          >
                            {ROLE_LABELS[u.role]}
                          </span>
                          {u.id !== user.id && (
                            <Select
                              value={u.role}
                              onValueChange={v =>
                                updateRoleMutation.mutate({
                                  userId: u.id,
                                  role: v as "aluno" | "professor" | "admin",
                                })
                              }
                            >
                              <SelectTrigger
                                aria-label={`Papel de ${u.name ?? "usuário"}`}
                                className="w-32 h-7 text-xs rounded-lg border-border"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="aluno">Aluno</SelectItem>
                                <SelectItem value="professor">
                                  Professor
                                </SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                          {u.loginMethod === "local" && (
                            <ResetLinkButton userId={u.id} userName={u.name} />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {usersData && usersData.total > 15 && (
                  <div className="flex justify-center gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUsersPage(p => Math.max(1, p - 1))}
                      disabled={usersPage === 1}
                      className="rounded-xl"
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUsersPage(p => p + 1)}
                      disabled={usersPage >= Math.ceil(usersData.total / 15)}
                      className="rounded-xl"
                    >
                      Próxima
                    </Button>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Projects Tab */}
            <TabsContent value="projects">
              <div className="bg-white rounded-2xl border border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-foreground text-base">
                    Todos os Projetos ({projectsData?.total ?? 0})
                  </h2>
                </div>
                {projectsLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="skeleton h-14 rounded-xl" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {projectsData?.data.map(({ project, owner }) => (
                      <Link key={project.id} href={`/projetos/${project.id}`}>
                        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center">
                              <Logo className="w-4.5 h-4.5 text-brand-700" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-foreground group-hover:text-brand-800 line-clamp-1">
                                {project.title}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {project.thematicArea} · {owner?.name}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={project.status} />
                            <ChevronRight className="w-4 h-4 text-muted-foreground" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                {projectsData && projectsData.total > 15 && (
                  <div className="flex justify-center gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setProjectsPage(p => Math.max(1, p - 1))}
                      disabled={projectsPage === 1}
                      className="rounded-xl"
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setProjectsPage(p => p + 1)}
                      disabled={
                        projectsPage >= Math.ceil(projectsData.total / 15)
                      }
                      className="rounded-xl"
                    >
                      Próxima
                    </Button>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="audit">
              <AuditPanel />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </AppLayout>
  );
}
