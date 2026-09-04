import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Avatar, AvatarFallback } from "@cliente/componentes/ui/avatar";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { Label } from "@cliente/componentes/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cliente/componentes/ui/select";
import { Textarea } from "@cliente/componentes/ui/textarea";
import { downloadBase64File, readFileAsBase64 } from "@cliente/biblioteca/arquivos";
import { trpc } from "@cliente/biblioteca/trpc";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  KanbanSquare,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";

const REPORT_STATUS: Record<string, string> = {
  pendente: "Pendente",
  enviado: "Enviado",
  aprovado: "Aprovado",
  revisao: "Em revisão",
  atrasado: "Atrasado",
};

const TASK_COLUMNS = [
  { status: "pendente", title: "A fazer" },
  { status: "em_andamento", title: "Em andamento" },
  { status: "concluido", title: "Concluído" },
] as const;

function initials(name: string | null | undefined) {
  return name?.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase() ?? "NA";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Sem data";
  return new Date(value).toLocaleDateString("pt-BR");
}

function statusClass(status: string) {
  if (status === "aprovado" || status === "concluido") {
    return "border-green-200 bg-green-50 text-green-700";
  }
  if (status === "enviado" || status === "em_andamento") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (status === "revisao" || status === "atrasado") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-border bg-background text-muted-foreground";
}

export default function ProjetoOperacional() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id ?? 0);
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [attachmentTitle, setAttachmentTitle] = useState("");
  const [attachmentKind, setAttachmentKind] = useState<"plano" | "relatorio" | "entrega" | "outro">("entrega");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [reportTitle, setReportTitle] = useState("");
  const [reportKind, setReportKind] = useState<"parcial" | "final">("parcial");
  const [reportDueDate, setReportDueDate] = useState("");
  const [reportTexts, setReportTexts] = useState<Record<number, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [reviewerId, setReviewerId] = useState("");
  const [comment, setComment] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("equipe");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [timelineTitle, setTimelineTitle] = useState("");
  const [timelineDescription, setTimelineDescription] = useState("");
  const [timelineDate, setTimelineDate] = useState("");
  const [timelineType, setTimelineType] = useState<"marco" | "entrega" | "reuniao" | "publicacao" | "outro">("marco");

  const projectQuery = trpc.projects.byId.useQuery({ id: projectId }, { enabled: projectId > 0 });
  const attachmentsQuery = trpc.phase4.listAttachments.useQuery({ projectId }, { enabled: projectId > 0 });
  const reportsQuery = trpc.phase4.listReports.useQuery({ projectId }, { enabled: projectId > 0 });
  const invitationsQuery = trpc.phase4.projectInvitations.useQuery({ projectId }, {
    enabled: Boolean(projectQuery.data && (projectQuery.data.project.ownerId === user?.id || user?.role === "admin")),
  });
  const reviewersQuery = trpc.phase4.projectReviewers.useQuery({ projectId }, {
    enabled: Boolean(projectQuery.data && (projectQuery.data.project.ownerId === user?.id || user?.role === "admin")),
  });
  const commentsQuery = trpc.phase4.reviewComments.useQuery({ entity: "project", entityId: projectId }, { enabled: projectId > 0 });
  const tasksQuery = trpc.projectTasks.list.useQuery({ projectId }, { enabled: projectId > 0 });
  const researchersQuery = trpc.phase4.publicResearchers.useQuery();
  const certificateQuery = trpc.phase4.certificatePdf.useQuery({ projectId }, { enabled: false });

  const invalidateProjectWorkspace = () => {
    utils.projects.byId.invalidate({ id: projectId });
    utils.phase4.listAttachments.invalidate({ projectId });
    utils.phase4.listReports.invalidate({ projectId });
    utils.phase4.projectInvitations.invalidate({ projectId });
    utils.phase4.projectReviewers.invalidate({ projectId });
    utils.phase4.reviewComments.invalidate({ entity: "project", entityId: projectId });
    utils.projectTasks.list.invalidate({ projectId });
    utils.notifications.listMine.invalidate();
  };

  const createAttachment = trpc.phase4.createAttachment.useMutation({
    onSuccess: () => {
      toast.success("Anexo salvo no projeto.");
      setAttachmentTitle("");
      setAttachmentFile(null);
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const deleteAttachment = trpc.phase4.deleteAttachment.useMutation({
    onSuccess: () => {
      toast.success("Anexo removido.");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const createReport = trpc.phase4.createReport.useMutation({
    onSuccess: () => {
      toast.success("Relatório planejado.");
      setReportTitle("");
      setReportDueDate("");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const submitReport = trpc.phase4.submitReport.useMutation({
    onSuccess: () => {
      toast.success("Relatório enviado.");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const reviewReport = trpc.phase4.reviewReport.useMutation({
    onSuccess: () => {
      toast.success("Parecer registrado.");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const inviteStudent = trpc.phase4.inviteStudent.useMutation({
    onSuccess: () => {
      toast.success("Convite enviado.");
      setInviteEmail("");
      setInviteMessage("");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const assignReviewer = trpc.phase4.assignReviewer.useMutation({
    onSuccess: () => {
      toast.success("Avaliador atribuído.");
      setReviewerId("");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const addComment = trpc.phase4.addReviewComment.useMutation({
    onSuccess: () => {
      toast.success("Comentário registrado.");
      setComment("");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const updateTask = trpc.projectTasks.updateStatus.useMutation({
    onSuccess: () => tasksQuery.refetch(),
    onError: (error) => toast.error(error.message),
  });
  const createTask = trpc.projectTasks.create.useMutation({
    onSuccess: () => {
      toast.success("Tarefa criada para a equipe.");
      setTaskTitle("");
      setTaskDescription("");
      setTaskAssignee("equipe");
      setTaskDueDate("");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });
  const createTimelineEvent = trpc.projects.addTimelineEvent.useMutation({
    onSuccess: () => {
      toast.success("Registro adicionado ao diário de bordo.");
      setTimelineTitle("");
      setTimelineDescription("");
      setTimelineDate("");
      setTimelineType("marco");
      invalidateProjectWorkspace();
    },
    onError: (error) => toast.error(error.message),
  });

  const projectData = projectQuery.data;
  const canManage = Boolean(projectData && (projectData.project.ownerId === user?.id || user?.role === "admin"));
  const isMember = Boolean(projectData?.members.some(member => member.user.id === user?.id));

  if (projectQuery.isLoading) {
    return (
      <AppLayout>
        <main className="min-h-screen bg-background pt-28 pb-16">
          <div className="container max-w-6xl">
            <div className="h-80 rounded-2xl bg-white shadow-sm" />
          </div>
        </main>
      </AppLayout>
    );
  }

  if (!projectData || projectQuery.error) {
    return (
      <AppLayout>
        <main className="min-h-screen bg-background pt-28 pb-16">
          <div className="container max-w-4xl">
            <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-sm text-red-700">
              Não foi possível abrir a área operacional deste projeto.
            </div>
          </div>
        </main>
      </AppLayout>
    );
  }

  const { project, members, timeline } = projectData;

  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <div className="container max-w-7xl">
          <Link
            href={`/projetos/${projectId}`}
            className="mb-6 inline-flex items-center gap-2 text-sm font-800 text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao projeto
          </Link>

          <section className="mb-6 rounded-2xl border border-border bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <Badge className="rounded-full bg-secondary text-primary hover:bg-secondary">
                  Gestão operacional
                </Badge>
                <h1 className="mt-3 text-3xl font-900 text-foreground">
                  {project.title}
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  Documentos, relatórios, tarefas, convites, pareceres e
                  cronograma em uma área de acompanhamento para professor e equipe.
                </p>
              </div>
              <Button
                variant="outline"
                disabled={certificateQuery.isFetching || (!isMember && project.ownerId !== user?.id)}
                onClick={async () => {
                  const result = await certificateQuery.refetch();
                  if (result.data) {
                    downloadBase64File(
                      result.data.fileName,
                      result.data.contentType,
                      result.data.base64
                    );
                  }
                }}
                className="rounded-xl"
              >
                <Download className="mr-2 h-4 w-4" />
                Certificado PDF
              </Button>
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-6">
              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-base font-900 text-foreground">
                    <Paperclip className="h-5 w-5 text-primary" />
                    Anexos do projeto
                  </h2>
                  <Badge variant="outline" className="rounded-full">
                    {attachmentsQuery.data?.length ?? 0} arquivo{attachmentsQuery.data?.length === 1 ? "" : "s"}
                  </Badge>
                </div>

                {(canManage || isMember) && (
                  <form
                    className="mb-5 grid gap-3 rounded-xl border border-border bg-background p-4 md:grid-cols-[1fr_150px]"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      if (!attachmentFile) {
                        toast.error("Selecione um arquivo.");
                        return;
                      }
                      const fileData = await readFileAsBase64(attachmentFile);
                      createAttachment.mutate({
                        projectId,
                        kind: attachmentKind,
                        title: attachmentTitle || attachmentFile.name,
                        fileName: attachmentFile.name,
                        contentType: attachmentFile.type || "application/octet-stream",
                        fileSize: attachmentFile.size,
                        fileData,
                      });
                    }}
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Título</Label>
                        <Input
                          value={attachmentTitle}
                          onChange={(event) => setAttachmentTitle(event.target.value)}
                          placeholder="Plano, entrega ou evidência"
                          className="mt-1 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <Label>Arquivo</Label>
                        <Input
                          type="file"
                          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.csv,.xlsx"
                          onChange={(event) => setAttachmentFile(event.target.files?.[0] ?? null)}
                          className="mt-1 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-[1fr_auto] gap-2 md:grid-cols-1">
                      <Select value={attachmentKind} onValueChange={(value) => setAttachmentKind(value as typeof attachmentKind)}>
                        <SelectTrigger className="mt-6 rounded-xl bg-white md:mt-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="plano">Plano</SelectItem>
                          <SelectItem value="relatorio">Relatório</SelectItem>
                          <SelectItem value="entrega">Entrega</SelectItem>
                          <SelectItem value="outro">Outro</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="submit"
                        disabled={createAttachment.isPending}
                        className="mt-6 rounded-xl bg-primary font-900 text-white hover:bg-primary/90 md:mt-0"
                      >
                        Salvar
                      </Button>
                    </div>
                  </form>
                )}

                {attachmentsQuery.isLoading && <div className="h-28 rounded-xl bg-muted" />}
                {!attachmentsQuery.isLoading && attachmentsQuery.data?.length === 0 && (
                  <p className="rounded-xl bg-background p-4 text-sm text-muted-foreground">
                    Nenhum anexo registrado ainda.
                  </p>
                )}
                <div className="space-y-3">
                  {attachmentsQuery.data?.map(({ attachment, uploader }) => (
                    <article key={attachment.id} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-900 text-foreground">{attachment.title}</h3>
                            <Badge variant="outline" className="rounded-full">
                              {attachment.kind}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {attachment.fileName} · {(attachment.fileSize / 1024).toFixed(1)} KB · enviado por {uploader.name ?? "usuário"}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              downloadBase64File(
                                attachment.fileName,
                                attachment.contentType,
                                attachment.fileData
                              )
                            }
                            className="rounded-xl"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {canManage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => deleteAttachment.mutate({ id: attachment.id })}
                              className="rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                  <FileText className="h-5 w-5 text-primary" />
                  Relatórios parciais e finais
                </h2>

                {canManage && (
                  <form
                    className="mb-5 grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-[1fr_150px_160px_auto]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      createReport.mutate({
                        projectId,
                        kind: reportKind,
                        title: reportTitle,
                        dueDate: reportDueDate,
                      });
                    }}
                  >
                    <Input
                      value={reportTitle}
                      onChange={(event) => setReportTitle(event.target.value)}
                      placeholder="Título do relatório"
                      className="rounded-xl bg-white"
                    />
                    <Select value={reportKind} onValueChange={(value) => setReportKind(value as typeof reportKind)}>
                      <SelectTrigger className="rounded-xl bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="parcial">Parcial</SelectItem>
                        <SelectItem value="final">Final</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="date"
                      value={reportDueDate}
                      onChange={(event) => setReportDueDate(event.target.value)}
                      className="rounded-xl bg-white"
                    />
                    <Button disabled={createReport.isPending} className="rounded-xl bg-primary font-900 text-white hover:bg-primary/90">
                      Planejar
                    </Button>
                  </form>
                )}

                {reportsQuery.isLoading && <div className="h-28 rounded-xl bg-muted" />}
                {!reportsQuery.isLoading && reportsQuery.data?.length === 0 && (
                  <p className="rounded-xl bg-background p-4 text-sm text-muted-foreground">
                    Nenhum relatório planejado.
                  </p>
                )}
                <div className="space-y-4">
                  {reportsQuery.data?.map(report => (
                    <article key={report.id} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-900 text-foreground">{report.title}</h3>
                          <p className="text-xs text-muted-foreground">
                            {report.kind === "final" ? "Relatório final" : "Relatório parcial"} · prazo {formatDate(report.dueDate)}
                          </p>
                        </div>
                        <span className={`rounded-full border px-3 py-1 text-xs font-900 ${statusClass(report.status)}`}>
                          {REPORT_STATUS[report.status] ?? report.status}
                        </span>
                      </div>

                      {report.content && (
                        <p className="mt-3 rounded-xl bg-background p-3 text-sm leading-relaxed text-muted-foreground">
                          {report.content}
                        </p>
                      )}
                      {report.reviewNote && (
                        <p className="mt-3 rounded-xl border border-primary/20 bg-secondary p-3 text-sm leading-relaxed text-foreground">
                          Parecer: {report.reviewNote}
                        </p>
                      )}

                      {(isMember || canManage) && report.status !== "aprovado" && (
                        <div className="mt-4 space-y-2">
                          <Textarea
                            value={reportTexts[report.id] ?? ""}
                            onChange={(event) => setReportTexts(prev => ({ ...prev, [report.id]: event.target.value }))}
                            placeholder="Síntese das atividades, resultados, pendências e próximos passos..."
                            className="min-h-[90px] rounded-xl"
                          />
                          <Button
                            size="sm"
                            onClick={() =>
                              submitReport.mutate({
                                id: report.id,
                                content: reportTexts[report.id] ?? "",
                              })
                            }
                            disabled={submitReport.isPending}
                            className="rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                          >
                            <Send className="mr-2 h-4 w-4" />
                            Enviar relatório
                          </Button>
                        </div>
                      )}

                      {canManage && report.status === "enviado" && (
                        <div className="mt-4 space-y-2 border-t border-border pt-4">
                          <Textarea
                            value={reviewNotes[report.id] ?? ""}
                            onChange={(event) => setReviewNotes(prev => ({ ...prev, [report.id]: event.target.value }))}
                            placeholder="Parecer do professor..."
                            className="min-h-[80px] rounded-xl"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              onClick={() =>
                                reviewReport.mutate({
                                  id: report.id,
                                  status: "aprovado",
                                  reviewNote: reviewNotes[report.id] ?? "",
                                })
                              }
                              className="rounded-xl bg-green-600 font-900 text-white hover:bg-green-700"
                            >
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                              Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                reviewReport.mutate({
                                  id: report.id,
                                  status: "revisao",
                                  reviewNote: reviewNotes[report.id] ?? "",
                                })
                              }
                              className="rounded-xl"
                            >
                              Solicitar ajustes
                            </Button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                  <KanbanSquare className="h-5 w-5 text-primary" />
                  Kanban de tarefas
                </h2>
                {canManage && (
                  <form
                    className="mb-5 grid gap-3 rounded-xl border border-border bg-background p-4 lg:grid-cols-[1fr_180px_150px_auto]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      createTask.mutate({
                        projectId,
                        title: taskTitle,
                        description: taskDescription || undefined,
                        assignedTo: taskAssignee === "equipe" ? undefined : Number(taskAssignee),
                        dueDate: taskDueDate || undefined,
                      });
                    }}
                  >
                    <div className="space-y-2">
                      <Label>Tarefa</Label>
                      <Input
                        value={taskTitle}
                        onChange={(event) => setTaskTitle(event.target.value)}
                        placeholder="Ex.: Revisar metodologia"
                        className="rounded-xl bg-white"
                      />
                      <Textarea
                        value={taskDescription}
                        onChange={(event) => setTaskDescription(event.target.value)}
                        placeholder="Descrição curta, responsável esperado ou evidência de conclusão"
                        className="min-h-[72px] rounded-xl bg-white lg:hidden"
                      />
                    </div>
                    <div>
                      <Label>Responsável</Label>
                      <Select value={taskAssignee} onValueChange={setTaskAssignee}>
                        <SelectTrigger className="mt-2 rounded-xl bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="equipe">Equipe</SelectItem>
                          {members.map(({ user: memberUser }) => (
                            <SelectItem key={memberUser.id} value={String(memberUser.id)}>
                              {memberUser.name ?? memberUser.email ?? "Participante"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Prazo</Label>
                      <Input
                        type="date"
                        value={taskDueDate}
                        onChange={(event) => setTaskDueDate(event.target.value)}
                        className="mt-2 rounded-xl bg-white"
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        type="submit"
                        disabled={createTask.isPending || taskTitle.trim().length < 3}
                        className="w-full rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Criar
                      </Button>
                    </div>
                    <Textarea
                      value={taskDescription}
                      onChange={(event) => setTaskDescription(event.target.value)}
                      placeholder="Descrição curta, responsável esperado ou evidência de conclusão"
                      className="hidden min-h-[72px] rounded-xl bg-white lg:col-span-4 lg:block"
                    />
                  </form>
                )}
                <div className="grid gap-3 lg:grid-cols-3">
                  {TASK_COLUMNS.map(column => {
                    const tasks = tasksQuery.data?.filter(({ task }) => task.status === column.status) ?? [];
                    return (
                      <div key={column.status} className="rounded-xl border border-border bg-background p-3">
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-sm font-900 text-foreground">{column.title}</h3>
                          <Badge variant="outline" className="rounded-full bg-white">
                            {tasks.length}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          {tasks.length === 0 && (
                            <p className="rounded-lg bg-white p-3 text-xs text-muted-foreground">
                              Sem tarefas nesta coluna.
                            </p>
                          )}
                          {tasks.map(({ task, assignee }) => (
                            <article key={task.id} className="rounded-lg border border-border bg-white p-3">
                              <p className="font-900 text-foreground">{task.title}</p>
                              {task.description && (
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                  {task.description}
                                </p>
                              )}
                              <div className="mt-3 flex items-center justify-between gap-2">
                                <span className="text-[11px] text-muted-foreground">
                                  {assignee?.name ?? "Equipe"}
                                </span>
                                {task.status !== "concluido" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      updateTask.mutate({
                                        id: task.id,
                                        status: task.status === "pendente" ? "em_andamento" : "concluido",
                                      })
                                    }
                                    className="h-7 rounded-lg px-2 text-[11px]"
                                  >
                                    {task.status === "pendente" ? "Iniciar" : "Concluir"}
                                  </Button>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                  <CalendarClock className="h-5 w-5 text-primary" />
                  Diário de bordo e cronograma
                </h2>
                {canManage && (
                  <form
                    className="mb-5 space-y-3 rounded-xl border border-border bg-background p-4"
                    onSubmit={(event) => {
                      event.preventDefault();
                      createTimelineEvent.mutate({
                        projectId,
                        title: timelineTitle,
                        description: timelineDescription || undefined,
                        eventDate: timelineDate,
                        eventType: timelineType,
                      });
                    }}
                  >
                    <div>
                      <Label>Registro</Label>
                      <Input
                        value={timelineTitle}
                        onChange={(event) => setTimelineTitle(event.target.value)}
                        placeholder="Reunião, entrega, marco ou publicação"
                        className="mt-1 rounded-xl bg-white"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Tipo</Label>
                        <Select value={timelineType} onValueChange={(value) => setTimelineType(value as typeof timelineType)}>
                          <SelectTrigger className="mt-1 rounded-xl bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="marco">Marco</SelectItem>
                            <SelectItem value="entrega">Entrega</SelectItem>
                            <SelectItem value="reuniao">Reunião</SelectItem>
                            <SelectItem value="publicacao">Publicação</SelectItem>
                            <SelectItem value="outro">Outro</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Data</Label>
                        <Input
                          type="date"
                          value={timelineDate}
                          onChange={(event) => setTimelineDate(event.target.value)}
                          className="mt-1 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                    <Textarea
                      value={timelineDescription}
                      onChange={(event) => setTimelineDescription(event.target.value)}
                      placeholder="O que aconteceu, decisão tomada ou próxima evidência esperada"
                      className="min-h-[80px] rounded-xl bg-white"
                    />
                    <Button
                      type="submit"
                      disabled={
                        createTimelineEvent.isPending ||
                        timelineTitle.trim().length === 0 ||
                        timelineDate.trim().length === 0
                      }
                      className="w-full rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Registrar no diário
                    </Button>
                  </form>
                )}
                {timeline.length === 0 ? (
                  <p className="rounded-xl bg-background p-4 text-sm text-muted-foreground">
                    Nenhum marco registrado no cronograma.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {timeline.map(({ event }, index) => (
                      <div key={event.id}>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-900 text-foreground">{event.title}</span>
                          <span className="text-muted-foreground">{formatDate(event.eventDate)}</span>
                        </div>
                        {event.description && (
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {event.description}
                          </p>
                        )}
                        <div className="mt-2 h-3 rounded-full bg-muted">
                          <div
                            className="h-3 rounded-full bg-primary"
                            style={{ width: `${Math.max(12, Math.min(100, ((index + 1) / timeline.length) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {canManage && (
                <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                  <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                    <UserPlus className="h-5 w-5 text-primary" />
                    Convite direto
                  </h2>
                  <div className="space-y-3">
                    <Input
                      type="email"
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      placeholder="email do aluno"
                      className="rounded-xl"
                    />
                    <Textarea
                      value={inviteMessage}
                      onChange={(event) => setInviteMessage(event.target.value)}
                      placeholder="Mensagem opcional"
                      className="min-h-[80px] rounded-xl"
                    />
                    <Button
                      onClick={() => inviteStudent.mutate({ projectId, email: inviteEmail, message: inviteMessage || undefined })}
                      disabled={inviteStudent.isPending}
                      className="w-full rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                    >
                      Enviar convite
                    </Button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {invitationsQuery.data?.slice(0, 4).map(({ invitation, invitedUser }) => (
                      <div key={invitation.id} className="rounded-xl border border-border p-3 text-sm">
                        <p className="font-800 text-foreground">
                          {invitedUser?.name ?? invitation.invitedEmail}
                        </p>
                        <p className="text-xs text-muted-foreground">{invitation.status}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {canManage && (
                <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                  <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    Avaliadores
                  </h2>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Select value={reviewerId} onValueChange={setReviewerId}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue placeholder="Selecionar professor" />
                      </SelectTrigger>
                      <SelectContent>
                        {researchersQuery.data?.map(({ user: researcher }) => (
                          <SelectItem key={researcher.id} value={String(researcher.id)}>
                            {researcher.name ?? researcher.email ?? "Professor"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={() => assignReviewer.mutate({ projectId, reviewerId: Number(reviewerId) })}
                      disabled={!reviewerId || assignReviewer.isPending}
                      className="rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                    >
                      Atribuir
                    </Button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {reviewersQuery.data?.length === 0 && (
                      <p className="rounded-xl bg-background p-3 text-sm text-muted-foreground">
                        Nenhum avaliador designado.
                      </p>
                    )}
                    {reviewersQuery.data?.map(({ reviewer, user: reviewerUser }) => (
                      <div key={reviewer.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-primary text-xs font-900 text-white">
                            {initials(reviewerUser.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-900 text-foreground">{reviewerUser.name}</p>
                          <p className="text-xs text-muted-foreground">{reviewerUser.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                  <UsersRound className="h-5 w-5 text-primary" />
                  Equipe
                </h2>
                <div className="space-y-3">
                  {members.map(({ member, user: memberUser }) => (
                    <div key={member.id} className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-secondary text-xs font-900 text-primary">
                          {initials(memberUser.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-900 text-foreground">
                          {memberUser.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{member.memberRole ?? "membro"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-foreground">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  Comentários e feedback
                </h2>
                <div className="space-y-3">
                  <Textarea
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Registrar orientação, feedback ou observação..."
                    className="min-h-[90px] rounded-xl"
                  />
                  <Button
                    onClick={() =>
                      addComment.mutate({
                        entity: "project",
                        entityId: projectId,
                        visibility: canManage ? "interna" : "aluno",
                        message: comment,
                      })
                    }
                    disabled={addComment.isPending || comment.length < 3}
                    className="w-full rounded-xl bg-primary font-900 text-white hover:bg-primary/90"
                  >
                    Registrar comentário
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {commentsQuery.data?.length === 0 && (
                    <p className="rounded-xl bg-background p-3 text-sm text-muted-foreground">
                      Ainda não há comentários.
                    </p>
                  )}
                  {commentsQuery.data?.map(({ comment: item, author }) => (
                    <article key={item.id} className="rounded-xl border border-border p-3">
                      <p className="text-sm leading-relaxed text-muted-foreground">{item.message}</p>
                      <p className="mt-2 text-xs font-800 text-muted-foreground">
                        {author.name ?? "Usuário"} · {formatDate(item.createdAt)}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
