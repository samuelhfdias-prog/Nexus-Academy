import { Logo } from "@/components/Logo";
import { useState } from "react";
import { useParams, Link } from "wouter";
import {
  ArrowLeft,
  Calendar,
  Users,
  Tag,
  Clock,
  CheckCircle,
  UserPlus,
  Edit,
  Trash2,
  Flag,
  Package,
  MessageSquare,
  CheckSquare,
  Plus,
  LayoutGrid,
  List,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { loginUrlWithNext } from "@/const";
import { AppLayout } from "@/components/layout/AppLayout";
import { RecommendedStudents } from "@/components/recommendations/RecommendedStudents";
import { PageWave } from "@/components/layout/PageWave";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useLocation } from "wouter";
const EVENT_ICONS: Record<string, React.ElementType> = {
  marco: Flag,
  entrega: Package,
  reuniao: MessageSquare,
  publicacao: Logo,
  outro: Clock,
};

const EVENT_COLORS: Record<string, string> = {
  marco: "bg-purple-100 text-purple-700 border-purple-200",
  entrega: "bg-blue-100 text-blue-700 border-blue-200",
  reuniao: "bg-amber-100 text-amber-700 border-amber-200",
  publicacao: "bg-green-100 text-green-700 border-green-200",
  outro: "bg-gray-100 text-gray-700 border-gray-200",
};

/** Rótulos dos status de tarefa (com acento; antes vinha de `status.toUpperCase()` → "CONCLUIDO"). */
const TASK_STATUS_LABEL: Record<string, string> = {
  pendente: "PENDENTE",
  em_andamento: "EM ANDAMENTO",
  concluido: "CONCLUÍDO",
};

type TaskStatus = "pendente" | "em_andamento" | "concluido";

const TASK_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "pendente", label: "Pendente" },
  { status: "em_andamento", label: "Em andamento" },
  { status: "concluido", label: "Concluído" },
];

type TaskBoardItem = {
  task: {
    id: number;
    title: string;
    description: string | null;
    status: TaskStatus;
  };
  assignee: { id: number; name: string | null } | null;
};

/**
 * Quadro kanban das tarefas (alternativa à lista). Arrastar-e-soltar é só
 * reforço visual: o <select> ao lado de cada cartão move a tarefa com
 * teclado/leitor de tela, sem depender do drag nativo do navegador.
 */
function TaskBoard({
  tasks,
  currentUserId,
  canManage,
  onMove,
  onDelete,
}: {
  tasks: TaskBoardItem[];
  currentUserId?: number;
  canManage: boolean;
  onMove: (id: number, status: TaskStatus) => void;
  onDelete: (id: number) => void;
}) {
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const canMove = (assignee: TaskBoardItem["assignee"]) =>
    canManage || assignee?.id === currentUserId;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {TASK_COLUMNS.map(col => {
        const items = tasks.filter(t => t.task.status === col.status);
        return (
          <div
            key={col.status}
            onDragOver={e => {
              e.preventDefault();
              setDragOverCol(col.status);
            }}
            onDragLeave={() =>
              setDragOverCol(c => (c === col.status ? null : c))
            }
            onDrop={e => {
              e.preventDefault();
              setDragOverCol(null);
              const id = Number(e.dataTransfer.getData("text/task-id"));
              if (id) onMove(id, col.status);
            }}
            className={`rounded-xl border p-3 min-h-[140px] transition-colors ${
              dragOverCol === col.status
                ? "border-brand-500 bg-secondary"
                : "border-border bg-muted/40"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {col.label}
              </h3>
              <Badge variant="outline" className="text-xs">
                {items.length}
              </Badge>
            </div>
            <div className="space-y-2">
              {items.length === 0 && (
                <p className="text-xs text-muted-foreground italic py-3 text-center">
                  Solte uma tarefa aqui
                </p>
              )}
              {items.map(({ task, assignee }) => {
                const movable = canMove(assignee);
                return (
                  <div
                    key={task.id}
                    draggable={movable}
                    onDragStart={e => {
                      e.dataTransfer.setData("text/task-id", String(task.id));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className={`bg-white rounded-lg border border-border p-3 text-sm shadow-sm ${
                      movable ? "cursor-grab active:cursor-grabbing" : ""
                    }`}
                  >
                    <p className="font-semibold text-foreground truncate mb-1">
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                        {task.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      {assignee ? (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                          <Avatar className="w-5 h-5 shrink-0">
                            <AvatarFallback className="bg-border text-muted-foreground text-[10px]">
                              {assignee.name
                                ?.split(" ")
                                .map(n => n[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase() ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <span className="truncate">{assignee.name}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sem responsável
                        </span>
                      )}
                      {movable && (
                        <div className="flex items-center gap-1 shrink-0">
                          <label
                            className="sr-only"
                            htmlFor={`mover-tarefa-${task.id}`}
                          >
                            Mover tarefa {task.title}
                          </label>
                          <select
                            id={`mover-tarefa-${task.id}`}
                            value={task.status}
                            onChange={e =>
                              onMove(task.id, e.target.value as TaskStatus)
                            }
                            className="text-xs rounded-md border border-input bg-white px-1.5 py-1"
                          >
                            {TASK_COLUMNS.map(c => (
                              <option key={c.status} value={c.status}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          {canManage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onDelete(task.id)}
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50"
                              aria-label={`Excluir tarefa ${task.title}`}
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProjectDetail() {
  const params = useParams<{ id: string }>();
  const projectId = parseInt(params.id ?? "0");
  const { user, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [requestMessage, setRequestMessage] = useState("");
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [requestToReject, setRequestToReject] = useState<number | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [memberToRemove, setMemberToRemove] = useState<number | null>(null);

  // Task states
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskAssignee, setTaskAssignee] = useState<number | "">("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskView, setTaskView] = useState<"lista" | "quadro">("lista");

  const { data, isLoading, refetch } = trpc.projects.byId.useQuery({
    id: projectId,
  });
  usePageTitle(data?.project.title);

  const requestMutation = trpc.requests.create.useMutation({
    onSuccess: () => {
      toast.success(
        "Solicitação enviada! Você será notificado quando o responsável responder."
      );
      setShowRequestDialog(false);
      setRequestMessage("");
      utils.requests.myRequests.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  // Estado da participação do usuário neste projeto (para o botão refletir a situação real).
  const utils = trpc.useUtils();
  const { data: myRequests } = trpc.requests.myRequests.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const myPendingRequest = myRequests?.find(
    r => r.project.id === projectId && r.request.status === "pendente"
  );
  const cancelRequestMutation = trpc.requests.delete.useMutation({
    onSuccess: () => {
      toast.success("Solicitação cancelada.");
      utils.requests.myRequests.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const becomeAdvisorMutation = trpc.projects.becomeAdvisor.useMutation({
    onSuccess: () => {
      toast.success("Você agora é o orientador deste projeto!");
      refetch();
    },
    onError: err => toast.error(err.message),
  });

  const { data: requestsData, refetch: refetchRequests } =
    trpc.requests.listByProject.useQuery(
      { projectId },
      {
        enabled:
          !!data &&
          (user?.id === data.project.ownerId || user?.role === "admin"),
      }
    );

  const reviewRequestMutation = trpc.requests.review.useMutation({
    onSuccess: () => {
      toast.success("Solicitação respondida com sucesso!");
      setRequestToReject(null);
      setRejectReason("");
      refetchRequests();
      refetch();
    },
    onError: err => toast.error(err.message),
  });

  const removeMemberMutation = trpc.projects.removeMember.useMutation({
    onSuccess: () => {
      toast.success("Membro removido com sucesso!");
      setMemberToRemove(null);
      setRemoveReason("");
      refetch();
    },
    onError: err => toast.error(err.message),
  });

  const deleteRequestMutation = trpc.requests.delete.useMutation({
    onSuccess: () => {
      toast.success("Solicitação excluída com sucesso!");
      refetchRequests();
      refetch();
    },
    onError: err => toast.error(err.message),
  });

  const deleteMutation = trpc.projects.delete.useMutation({
    onSuccess: () => {
      toast.success("Projeto removido com sucesso!");
      navigate("/projetos");
    },
    onError: err => toast.error(err.message),
  });

  const isOwner = user?.id === data?.project.ownerId;
  const isAdmin = user?.role === "admin";
  const canManage = isOwner || isAdmin;
  const isMember = data?.members.some(m => m.user.id === user?.id) || false;

  const { data: pendingHours } = trpc.timeEntries.pendingCount.useQuery(
    { projectId },
    { enabled: canManage }
  );

  const { data: tasksData, refetch: refetchTasks } =
    trpc.projectTasks.list.useQuery(
      { projectId },
      { enabled: !!data && (isMember || canManage) }
    );

  const createTaskMutation = trpc.projectTasks.create.useMutation({
    onSuccess: () => {
      toast.success("Tarefa criada com sucesso!");
      setShowTaskDialog(false);
      setTaskTitle("");
      setTaskDescription("");
      setTaskAssignee("");
      setTaskDueDate("");
      refetchTasks();
    },
    onError: err => toast.error(err.message),
  });

  const updateTaskStatusMutation = trpc.projectTasks.updateStatus.useMutation({
    onSuccess: () => refetchTasks(),
    onError: err => toast.error(err.message),
  });

  const deleteTaskMutation = trpc.projectTasks.delete.useMutation({
    onSuccess: () => {
      toast.success("Tarefa removida!");
      refetchTasks();
    },
  });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted pt-8">
          <div className="container max-w-5xl">
            <div className="skeleton h-8 w-48 mb-6 rounded" />
            <div className="skeleton h-64 w-full rounded-2xl mb-6" />
            <div className="grid grid-cols-3 gap-6">
              <div className="skeleton h-48 rounded-2xl" />
              <div className="skeleton h-48 rounded-2xl" />
              <div className="skeleton h-48 rounded-2xl" />
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">
              Projeto não encontrado
            </h2>
            <Link href="/projetos">
              <Button variant="outline" className="rounded-full mt-4">
                Voltar aos Projetos
              </Button>
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  const { project, owner, members, skills, timeline } = data;
  // Membros que ocupam vaga: exclui o responsável caso também esteja na tabela de membros.
  const otherMembers = members.filter(m => m.user.id !== project.ownerId);
  const tags = project.tags ? (JSON.parse(project.tags) as string[]) : [];

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Header */}
        <div className="bg-brand-700 pt-8 pb-20 relative overflow-hidden">
          <div className="container max-w-5xl relative z-10">
            <Link
              href="/projetos"
              className="inline-flex items-center gap-2 text-white/95 hover:text-white text-sm font-semibold mb-6 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar aos Projetos
            </Link>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 text-white text-xs font-semibold shadow-sm">
                    <Tag className="w-3 h-3" />
                    {project.thematicArea}
                  </span>
                  <StatusBadge
                    status={project.status}
                    className="bg-black/20 text-white border-white/30 shadow-sm"
                  />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 leading-tight break-words">
                  {project.title}
                </h1>
                <p className="text-white/95 text-sm">
                  Responsável:{" "}
                  <span className="text-white font-semibold">
                    {owner?.name ?? "—"}
                  </span>
                </p>
                {(canManage || isMember) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {[
                      ...(canManage
                        ? [
                            [
                              `/projetos/${project.id}/financeiro`,
                              "Financeiro",
                            ],
                            [
                              `/projetos/${project.id}/horas`,
                              `Horas da equipe${pendingHours?.count ? ` · ${pendingHours.count} para aprovar` : ""}`,
                            ],
                          ]
                        : []),
                      ["/minhas-horas", "Registrar minhas horas"],
                    ].map(([href, label]) => (
                      <Link
                        key={href}
                        href={href}
                        className="text-xs font-semibold text-white bg-black/20 hover:bg-black/30 border border-white/30 rounded-full px-3 py-1.5 transition-colors"
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              {canManage && (
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 mt-2 sm:mt-0">
                  <Link
                    href={`/projetos/${project.id}/editar`}
                    className="w-full sm:w-auto"
                  >
                    <Button
                      size="sm"
                      className="w-full bg-black/20 hover:bg-white/30 text-white border-white/30 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all duration-300"
                    >
                      <Edit className="w-4 h-4" /> Editar
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    onClick={() => setShowDeleteDialog(true)}
                    className="w-full sm:w-auto bg-red-500/20 hover:bg-red-500/40 text-white border-red-300/30 rounded-xl flex items-center justify-center transition-all duration-300"
                    title="Remover Projeto"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="sm:hidden ml-2">Remover</span>
                  </Button>
                </div>
              )}
              {!canManage &&
                user?.role === "professor" &&
                owner?.role === "aluno" &&
                project.status !== "concluido" && (
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 mt-2 sm:mt-0">
                    <Button
                      size="sm"
                      onClick={() =>
                        becomeAdvisorMutation.mutate({ projectId: project.id })
                      }
                      disabled={becomeAdvisorMutation.isPending}
                      className="w-full sm:w-auto bg-black/20 hover:bg-white/30 text-white border-white/30 rounded-xl shadow-sm transition-all duration-300"
                    >
                      {becomeAdvisorMutation.isPending
                        ? "Processando..."
                        : "Tornar-se Orientador"}
                    </Button>
                  </div>
                )}
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container max-w-5xl relative z-10 -mt-6 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Description */}
              <div className="bg-white rounded-2xl border border-border p-6">
                <h2 className="font-bold text-foreground text-base mb-3">
                  Descrição do Projeto
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
                  {project.description}
                </p>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-border">
                    {tags.map(tag => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 bg-muted text-muted-foreground text-xs rounded-lg font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Skills Required */}
              {skills.length > 0 && (
                <div className="bg-white rounded-2xl border border-border p-6">
                  <h2 className="font-bold text-foreground text-base mb-4">
                    Competências Requeridas
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {skills.map(({ skill, projectSkill }) => (
                      <span
                        key={skill.id}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
                          projectSkill.required
                            ? "bg-secondary text-brand-700 border-brand-500/20"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {projectSkill.required && (
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-700" />
                        )}
                        {skill.name}
                        {!projectSkill.required && (
                          <span className="text-xs opacity-70">(opcional)</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Timeline */}
              {timeline.length > 0 && (
                <div className="bg-white rounded-2xl border border-border p-6">
                  <h2 className="font-bold text-foreground text-base mb-5">
                    Linha do Tempo
                  </h2>
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
                    <div className="space-y-5">
                      {timeline.map(({ event, createdBy }) => {
                        const Icon = EVENT_ICONS[event.eventType] ?? Clock;
                        const colorClass =
                          EVENT_COLORS[event.eventType] ?? EVENT_COLORS.outro;
                        return (
                          <div key={event.id} className="relative pl-10">
                            <div
                              className={`absolute left-0 w-8 h-8 rounded-full border flex items-center justify-center ${colorClass}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="font-bold text-foreground text-sm">
                                  {event.title}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-bold border ${colorClass}`}
                                >
                                  {event.eventType}
                                </span>
                              </div>
                              {event.description && (
                                <p className="text-xs text-muted-foreground mb-1">
                                  {event.description}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {new Date(event.eventDate).toLocaleDateString(
                                  "pt-BR",
                                  {
                                    day: "2-digit",
                                    month: "long",
                                    year: "numeric",
                                  }
                                )}
                                {" · "}por {createdBy.name}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Tasks */}
              {(isMember || canManage) && (
                <div className="bg-white rounded-2xl border border-border p-6">
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="font-bold text-foreground text-base flex items-center gap-2">
                      <CheckSquare className="w-5 h-5 text-brand-700" />
                      Tarefas do Projeto
                    </h2>
                    <div className="flex items-center gap-2">
                      <div
                        role="group"
                        aria-label="Alternar visualização das tarefas"
                        className="flex rounded-lg border border-border p-0.5 bg-muted/50"
                      >
                        <button
                          type="button"
                          onClick={() => setTaskView("lista")}
                          aria-pressed={taskView === "lista"}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                            taskView === "lista"
                              ? "bg-white text-brand-700 shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <List className="w-3.5 h-3.5" /> Lista
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskView("quadro")}
                          aria-pressed={taskView === "quadro"}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                            taskView === "quadro"
                              ? "bg-white text-brand-700 shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5" /> Quadro
                        </button>
                      </div>
                      {canManage && (
                        <Button
                          size="sm"
                          onClick={() => setShowTaskDialog(true)}
                          className="bg-brand-700 hover:bg-brand-800 text-white rounded-lg shadow-sm text-xs h-8"
                        >
                          <Plus className="w-4 h-4 mr-1" />
                          Nova Tarefa
                        </Button>
                      )}
                    </div>
                  </div>

                  {!tasksData || tasksData.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma tarefa encontrada.
                    </p>
                  ) : taskView === "quadro" ? (
                    <TaskBoard
                      tasks={tasksData}
                      currentUserId={user?.id}
                      canManage={canManage}
                      onMove={(id, status) =>
                        updateTaskStatusMutation.mutate({ id, status })
                      }
                      onDelete={id => deleteTaskMutation.mutate({ id })}
                    />
                  ) : (
                    <div className="space-y-3">
                      {tasksData.map(({ task, assignee }) => (
                        <div
                          key={task.id}
                          className="flex flex-col sm:flex-row gap-3 border border-border rounded-xl p-4 hover:border-brand-500/30 transition-colors bg-muted/50"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <h3
                                className={`font-semibold text-sm truncate ${task.status === "concluido" ? "text-muted-foreground line-through" : "text-foreground"}`}
                              >
                                {task.title}
                              </h3>
                              <Badge
                                variant="outline"
                                className={`text-xs shrink-0 ${
                                  task.status === "concluido"
                                    ? "bg-green-100 text-green-700 border-green-200"
                                    : task.status === "em_andamento"
                                      ? "bg-blue-100 text-blue-700 border-blue-200"
                                      : "bg-gray-100 text-gray-700 border-gray-200"
                                }`}
                              >
                                {TASK_STATUS_LABEL[task.status] ?? task.status}
                              </Badge>
                            </div>
                            {task.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                                {task.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-medium">
                              {assignee && (
                                <span className="flex items-center gap-1.5">
                                  <Avatar className="w-5 h-5">
                                    <AvatarFallback className="bg-border text-muted-foreground text-[10px]">
                                      {assignee.name
                                        ?.split(" ")
                                        .map(n => n[0])
                                        .slice(0, 2)
                                        .join("")
                                        .toUpperCase() ?? "?"}
                                    </AvatarFallback>
                                  </Avatar>
                                  Responsável:{" "}
                                  <span className="text-muted-foreground">
                                    {assignee.name}
                                  </span>
                                </span>
                              )}
                              {task.dueDate && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  Entrega:{" "}
                                  {new Date(task.dueDate).toLocaleDateString(
                                    "pt-BR"
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center sm:flex-col justify-end gap-2 shrink-0">
                            {(canManage ||
                              (assignee && assignee.id === user?.id)) &&
                              task.status !== "concluido" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    updateTaskStatusMutation.mutate({
                                      id: task.id,
                                      status:
                                        task.status === "pendente"
                                          ? "em_andamento"
                                          : "concluido",
                                    })
                                  }
                                  className="h-7 text-xs border-brand-500/30 text-brand-700 hover:bg-secondary"
                                >
                                  {task.status === "pendente"
                                    ? "Iniciar"
                                    : "Concluir"}
                                </Button>
                              )}
                            {canManage && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  deleteTaskMutation.mutate({ id: task.id })
                                }
                                className="h-9 w-9 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50"
                                aria-label={`Excluir tarefa ${task.title}`}
                              >
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {canManage &&
                project.approvalStatus === "aprovado" &&
                project.status === "ativo" && (
                  <RecommendedStudents projectId={project.id} />
                )}
            </div>

            {/* Sidebar */}
            <div className="space-y-5">
              {/* Info Card */}
              <div className="bg-white rounded-2xl border border-border p-5">
                <h3 className="font-bold text-foreground text-sm mb-4">
                  Informações
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                      <Calendar className="w-4 h-4 text-brand-700" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Início</p>
                      <p className="text-sm font-semibold text-foreground">
                        {new Date(project.startDate).toLocaleDateString(
                          "pt-BR"
                        )}
                      </p>
                    </div>
                  </div>
                  {project.endDate && (
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                        <CheckCircle className="w-4 h-4 text-brand-700" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Previsão de Término
                        </p>
                        <p className="text-sm font-semibold text-foreground">
                          {new Date(project.endDate).toLocaleDateString(
                            "pt-BR"
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
                      <Users className="w-4 h-4 text-brand-700" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Vagas preenchidas
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {otherMembers.length} / {project.maxMembers ?? 10}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Participação: o botão reflete o estado real do usuário */}
                {!isAuthenticated && (
                  <Link
                    href={loginUrlWithNext(`/projetos/${project.id}`)}
                    className="w-full mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-brand-600 text-brand-700 font-bold text-sm py-2.5 hover:bg-secondary"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    Entre para participar
                  </Link>
                )}
                {isAuthenticated &&
                  !isMember &&
                  !isOwner &&
                  myPendingRequest && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                      <p className="text-sm font-semibold text-amber-900">
                        Solicitação enviada
                      </p>
                      <p className="text-xs text-amber-900/80">
                        Aguardando resposta do responsável.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          cancelRequestMutation.mutate({
                            id: myPendingRequest.request.id,
                          })
                        }
                        disabled={cancelRequestMutation.isPending}
                        className="mt-1.5 text-xs font-bold text-amber-900 underline disabled:opacity-60"
                      >
                        Cancelar solicitação
                      </button>
                    </div>
                  )}
                {isAuthenticated &&
                  !isMember &&
                  !isOwner &&
                  !myPendingRequest &&
                  project.maxMembers != null &&
                  otherMembers.length >= project.maxMembers && (
                    <p className="mt-4 text-sm text-center font-semibold text-muted-foreground bg-muted rounded-xl px-3 py-2.5">
                      Equipe completa no momento
                    </p>
                  )}
                {isAuthenticated &&
                  !isMember &&
                  !isOwner &&
                  !myPendingRequest &&
                  (project.maxMembers == null ||
                    otherMembers.length < project.maxMembers) && (
                    <Button
                      onClick={() => setShowRequestDialog(true)}
                      className="w-full mt-4 bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all duration-300"
                    >
                      <UserPlus className="w-4 h-4" />
                      Solicitar Participação
                    </Button>
                  )}
                {isMember && (
                  <div className="mt-4 flex items-center justify-center sm:justify-start gap-2 text-sm text-brand-700 font-semibold bg-secondary rounded-xl px-3 py-2 border border-brand-500/20">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    Você é membro deste projeto
                  </div>
                )}
                {!isAuthenticated && (
                  <Link href="/login" className="block mt-4 w-full">
                    <Button className="w-full bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-bold flex items-center justify-center shadow-sm transition-all duration-300">
                      Entrar para participar
                    </Button>
                  </Link>
                )}
              </div>

              {/* Participation Requests (Admin/Owner only) */}
              {canManage && requestsData && requestsData.length > 0 && (
                <div className="bg-white rounded-2xl border border-border p-5">
                  <h3 className="font-bold text-foreground text-sm mb-4">
                    Solicitações de Participação
                  </h3>
                  <div className="space-y-4">
                    {requestsData.map(({ request, user: applicant }) => (
                      <div
                        key={request.id}
                        className="border border-border rounded-xl p-3"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <Avatar className="w-8 h-8 border border-border">
                            <AvatarFallback className="bg-muted text-muted-foreground text-xs font-bold">
                              {applicant.name
                                ?.split(" ")
                                .map(n => n[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase() ?? "?"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {applicant.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {applicant.email}
                            </p>
                          </div>
                          <Badge
                            variant={
                              request.status === "pendente"
                                ? "outline"
                                : "default"
                            }
                            className={`text-[10px] ${request.status === "aprovado" ? "bg-brand-700 hover:bg-brand-800" : request.status === "rejeitado" ? "bg-red-500 hover:bg-red-600" : ""}`}
                          >
                            {request.status.charAt(0).toUpperCase() +
                              request.status.slice(1)}
                          </Badge>
                        </div>
                        {request.message && (
                          <p className="text-xs text-muted-foreground bg-muted p-2 rounded-lg mb-3">
                            {request.message}
                          </p>
                        )}
                        {request.status === "pendente" && (
                          <div className="flex gap-2 mt-2">
                            <Button
                              size="sm"
                              onClick={() =>
                                reviewRequestMutation.mutate({
                                  id: request.id,
                                  status: "aprovado",
                                  projectId: project.id,
                                })
                              }
                              disabled={reviewRequestMutation.isPending}
                              className="flex-1 bg-brand-700 hover:bg-brand-800 text-white h-8 text-xs rounded-lg shadow-sm"
                            >
                              Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRequestToReject(request.id)}
                              disabled={reviewRequestMutation.isPending}
                              className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 h-8 text-xs rounded-lg border-red-200 transition-colors"
                            >
                              Rejeitar
                            </Button>
                          </div>
                        )}
                        {request.status !== "pendente" && (
                          <div className="flex justify-end mt-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                deleteRequestMutation.mutate({ id: request.id })
                              }
                              disabled={deleteRequestMutation.isPending}
                              className="h-7 px-2 text-xs text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" />
                              Excluir Solicitação
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Members */}
              <div className="bg-white rounded-2xl border border-border p-5">
                <h3 className="font-bold text-foreground text-sm mb-4">
                  {/* Responsável + membros (o responsável não ocupa vaga de "Membros n/máx"). */}
                  Equipe ({otherMembers.length + 1})
                </h3>
                <div className="space-y-3">
                  {/* Owner */}
                  <div className="flex items-center gap-3">
                    <Avatar className="w-8 h-8 border-2 border-brand-500/20">
                      <AvatarFallback className="bg-brand-700 text-white text-xs font-bold">
                        {owner?.name
                          ?.split(" ")
                          .map(n => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase() ?? "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {owner?.name}
                      </p>
                      <p className="text-xs text-brand-700 font-semibold">
                        Responsável
                      </p>
                    </div>
                  </div>
                  {otherMembers.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      Nenhum outro membro ainda.
                    </p>
                  )}
                  {otherMembers.map(({ member, user: memberUser }) => (
                    <div key={member.id} className="flex items-center gap-3">
                      <Avatar className="w-8 h-8 border border-border">
                        <AvatarFallback className="bg-muted text-muted-foreground text-xs font-bold">
                          {memberUser.name
                            ?.split(" ")
                            .map(n => n[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase() ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {memberUser.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {member.memberRole ?? "Membro"}
                        </p>
                      </div>
                      {canManage && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setMemberToRemove(member.userId)}
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Remover membro"
                          aria-label={`Remover ${memberUser.name ?? "membro"} do projeto`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Request Dialog */}
      <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-foreground">
              Solicitar Participação
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Envie uma mensagem ao responsável explicando por que deseja
            participar deste projeto.
          </p>
          <Textarea
            placeholder="Descreva sua motivação e como pode contribuir..."
            value={requestMessage}
            onChange={e => setRequestMessage(e.target.value)}
            className="min-h-[100px] rounded-xl border-border focus:border-brand-600"
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowRequestDialog(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              onClick={() =>
                requestMutation.mutate({
                  projectId: project.id,
                  message: requestMessage,
                })
              }
              disabled={requestMutation.isPending}
              className="bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-bold"
            >
              {requestMutation.isPending ? "Enviando..." : "Enviar Solicitação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-red-600">
              Remover Projeto
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja remover <strong>{project.title}</strong>?
            Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => deleteMutation.mutate({ id: project.id })}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold"
            >
              {deleteMutation.isPending ? "Removendo..." : "Remover Projeto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Request Dialog */}
      <Dialog
        open={requestToReject !== null}
        onOpenChange={open => !open && setRequestToReject(null)}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-foreground">
              Rejeitar Solicitação
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Por favor, justifique o motivo da rejeição. O aluno será notificado.
          </p>
          <Textarea
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="Motivo da rejeição..."
            className="mt-2 min-h-[100px] resize-none rounded-xl"
          />
          <DialogFooter className="mt-2">
            <Button
              variant="outline"
              onClick={() => setRequestToReject(null)}
              className="rounded-xl font-semibold"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (requestToReject) {
                  reviewRequestMutation.mutate({
                    id: requestToReject,
                    status: "rejeitado",
                    projectId: project.id,
                    reason: rejectReason,
                  });
                }
              }}
              disabled={
                reviewRequestMutation.isPending || rejectReason.length < 5
              }
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold"
            >
              Confirmar Rejeição
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member Dialog */}
      <Dialog
        open={memberToRemove !== null}
        onOpenChange={open => !open && setMemberToRemove(null)}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-foreground">
              Remover Membro
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Por favor, justifique o motivo da remoção. O membro será notificado.
          </p>
          <Textarea
            value={removeReason}
            onChange={e => setRemoveReason(e.target.value)}
            placeholder="Motivo da remoção..."
            className="mt-2 min-h-[100px] resize-none rounded-xl"
          />
          <DialogFooter className="mt-2">
            <Button
              variant="outline"
              onClick={() => setMemberToRemove(null)}
              className="rounded-xl font-semibold"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (memberToRemove) {
                  removeMemberMutation.mutate({
                    projectId: project.id,
                    userId: memberToRemove,
                    reason: removeReason,
                  });
                }
              }}
              disabled={
                removeMemberMutation.isPending || removeReason.length < 5
              }
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold"
            >
              Confirmar Remoção
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Dialog */}
      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-foreground">
              Nova Tarefa
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label
                htmlFor="task-title"
                className="text-sm font-semibold text-foreground mb-1 block"
              >
                Título da Tarefa
              </label>
              <input
                id="task-title"
                type="text"
                value={taskTitle}
                onChange={e => setTaskTitle(e.target.value)}
                placeholder="Ex: Revisar documentação..."
                className="w-full flex h-10 rounded-xl border border-border bg-white px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label
                htmlFor="task-description"
                className="text-sm font-semibold text-foreground mb-1 block"
              >
                Descrição (opcional)
              </label>
              <Textarea
                id="task-description"
                value={taskDescription}
                onChange={e => setTaskDescription(e.target.value)}
                placeholder="Detalhes sobre a tarefa..."
                className="min-h-[80px] rounded-xl border-border focus:border-brand-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="task-assignee"
                  className="text-sm font-semibold text-foreground mb-1 block"
                >
                  Responsável
                </label>
                <select
                  id="task-assignee"
                  value={taskAssignee}
                  onChange={e =>
                    setTaskAssignee(
                      e.target.value ? Number(e.target.value) : ""
                    )
                  }
                  className="w-full h-10 rounded-xl border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 transition-all"
                >
                  <option value="">Nenhum (Geral)</option>
                  {members.map(m => (
                    <option key={m.user.id} value={m.user.id}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="task-due"
                  className="text-sm font-semibold text-foreground mb-1 block"
                >
                  Data de Entrega
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={taskDueDate}
                  onChange={e => setTaskDueDate(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 transition-all"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowTaskDialog(false)}
              className="rounded-xl font-semibold"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                createTaskMutation.mutate({
                  projectId: project.id,
                  title: taskTitle,
                  description: taskDescription,
                  assignedTo: taskAssignee === "" ? undefined : taskAssignee,
                  dueDate: taskDueDate || undefined,
                });
              }}
              disabled={createTaskMutation.isPending || taskTitle.length < 3}
              className="bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-bold"
            >
              Criar Tarefa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
