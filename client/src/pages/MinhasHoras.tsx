/**
 * Minhas Horas — registro de horas de dedicação + comprovante de participação (PDF).
 * As horas só entram no comprovante depois de aprovadas pelo responsável do projeto.
 */
import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  Ban,
  Clock,
  Download,
  FileCheck2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ENTRY_STATUS,
  parseDurationToMinutes,
  todayLocalYmd,
} from "@/lib/format";
import {
  endTime,
  formatDateBr,
  formatMinutes,
  hhmmToMinutes,
} from "../../../shared/report";
import type { PdfInput } from "@/lib/participationPdf";
import { EvidenceLink } from "@/components/EvidenceLink";

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Editing = {
  id?: number;
  projectId: number | "";
  taskId: number | "";
  workDate: string;
  duration: string;
  description: string;
  startTime: string;
  evidenceUrl: string;
};

const emptyForm = (): Editing => ({
  projectId: "",
  taskId: "",
  workDate: todayLocalYmd(),
  duration: "",
  description: "",
  startTime: "",
  evidenceUrl: "",
});

function EntryDialog({
  form,
  setForm,
  projects,
  onClose,
}: {
  form: Editing | null;
  setForm: (f: Editing | null) => void;
  projects: { id: number; title: string }[];
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const projectId = form?.projectId || 0;
  const { data: tasks } = trpc.projectTasks.list.useQuery(
    { projectId: Number(projectId) },
    { enabled: !!projectId }
  );
  const onSuccess = () => {
    toast.success(
      form?.id
        ? "Registro atualizado."
        : "Horas registradas. Aguardam aprovação do responsável."
    );
    utils.timeEntries.invalidate();
    onClose();
  };
  const onError = (e: { message: string }) => toast.error(e.message);
  const log = trpc.timeEntries.log.useMutation({ onSuccess, onError });
  const update = trpc.timeEntries.update.useMutation({ onSuccess, onError });
  const busy = log.isPending || update.isPending;

  if (!form) return null;
  const minutes = parseDurationToMinutes(form.duration);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectId) return toast.error("Escolha o projeto.");
    if (!minutes || minutes < 1 || minutes > 960)
      return toast.error("Informe a duração (ex.: 1:30, 2h ou 45m; máx. 16h).");
    if (form.startTime && hhmmToMinutes(form.startTime) + minutes > 24 * 60)
      return toast.error(
        "A atividade não pode passar da meia-noite: divida em dois registros."
      );
    const base = {
      workDate: form.workDate,
      minutes,
      description: form.description.trim(),
      taskId: form.taskId || null,
      startTime: form.startTime || null,
      evidenceUrl: form.evidenceUrl.trim() || null,
    };
    if (form.id) update.mutate({ id: form.id, ...base });
    else log.mutate({ projectId: Number(form.projectId), ...base });
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {form.id ? "Editar registro" : "Registrar horas"}
          </DialogTitle>
          <DialogDescription>
            Registre o tempo dedicado. O responsável pelo projeto precisa
            aprovar para que conte no comprovante.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="h-project">Projeto</Label>
            <select
              id="h-project"
              className={SELECT_CLASS}
              value={form.projectId}
              disabled={!!form.id}
              onChange={e =>
                setForm({
                  ...form,
                  projectId: Number(e.target.value) || "",
                  taskId: "",
                })
              }
              required
            >
              <option value="">Selecione…</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="h-task">Tarefa (opcional)</Label>
            <select
              id="h-task"
              className={SELECT_CLASS}
              value={form.taskId}
              onChange={e =>
                setForm({ ...form, taskId: Number(e.target.value) || "" })
              }
              disabled={!form.projectId}
            >
              <option value="">Sem tarefa específica</option>
              {tasks?.map(({ task }) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="h-date">Data</Label>
              <Input
                id="h-date"
                type="date"
                max={todayLocalYmd()}
                value={form.workDate}
                onChange={e => setForm({ ...form, workDate: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="h-duration">Duração</Label>
              <Input
                id="h-duration"
                placeholder="1:30"
                inputMode="text"
                value={form.duration}
                onChange={e => setForm({ ...form, duration: e.target.value })}
                required
              />
              {form.duration && (
                <p className="text-xs text-muted-foreground mt-1">
                  {minutes ? `= ${formatMinutes(minutes)}` : "Formato inválido"}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="h-start">Início (opcional)</Label>
              <Input
                id="h-start"
                type="time"
                value={form.startTime}
                onChange={e => setForm({ ...form, startTime: e.target.value })}
                aria-describedby="h-start-hint"
              />
              <p
                id="h-start-hint"
                className="text-xs text-muted-foreground mt-1"
              >
                {form.startTime && minutes
                  ? `Das ${form.startTime} às ${endTime(form.startTime, minutes)}`
                  : "Aparece no relatório"}
              </p>
            </div>
          </div>
          <div>
            <Label htmlFor="h-desc">O que foi feito</Label>
            <Textarea
              id="h-desc"
              rows={3}
              maxLength={500}
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              required
              minLength={5}
            />
          </div>
          <div>
            <Label htmlFor="h-evidence">Link de comprovação (opcional)</Label>
            <Input
              id="h-evidence"
              type="url"
              inputMode="url"
              placeholder="https://github.com/… ou link do documento, foto ou vídeo"
              maxLength={500}
              value={form.evidenceUrl}
              onChange={e => setForm({ ...form, evidenceUrl: e.target.value })}
              aria-describedby="h-evidence-hint"
            />
            <p
              id="h-evidence-hint"
              className="text-xs text-muted-foreground mt-1"
            >
              Commit, documento, foto ou vídeo que mostre o trabalho. O
              responsável confere antes de aprovar e o link vai para o
              relatório.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReportsPanel({
  projects,
}: {
  projects: { id: number; title: string }[];
}) {
  const utils = trpc.useUtils();
  const [projectId, setProjectId] = useState<number | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const filters = {
    projectId: projectId || undefined,
    from: from || undefined,
    to: to || undefined,
  };
  const preview = trpc.reports.preview.useQuery(filters, { retry: false });
  const { data: issued } = trpc.reports.listMine.useQuery();

  const download = async (r: PdfInput) => {
    const { downloadParticipationPdf } = await import("@/lib/participationPdf");
    await downloadParticipationPdf(r);
  };

  const issue = trpc.reports.issue.useMutation({
    onSuccess: async r => {
      utils.reports.listMine.invalidate();
      try {
        await download(r);
        toast.success(`Comprovante ${r.code} emitido.`);
      } catch {
        toast.error(
          "Relatório emitido, mas falhou ao gerar o PDF. Baixe de novo na lista."
        );
      }
    },
    onError: e => toast.error(e.message),
  });
  const revoke = trpc.reports.revoke.useMutation({
    onSuccess: () => {
      toast.success("Comprovante revogado.");
      utils.reports.listMine.invalidate();
    },
    onError: e => toast.error(e.message),
  });

  const redownload = async (code: string) => {
    setBusyCode(code);
    try {
      const v = await utils.reports.verify.fetch({ code });
      if (!v.payload)
        throw new Error("Comprovante revogado: não pode ser baixado de novo.");
      await download({
        code: v.code,
        payload: v.payload,
        payloadHash: v.hash,
        issuedAt: v.issuedAt,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar o PDF.");
    } finally {
      setBusyCode(null);
    }
  };

  const p = preview.data;
  return (
    <section
      aria-labelledby="rel-title"
      className="bg-white rounded-2xl border border-border p-5 shadow-sm"
    >
      <h2 id="rel-title" className="text-lg font-bold flex items-center gap-2">
        <FileCheck2 className="w-5 h-5 text-brand-700" /> Comprovante de
        participação (PDF)
      </h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4">
        Reúne projetos, período de participação, tarefas concluídas e horas{" "}
        <strong>aprovadas</strong> com data, horário, links de comprovação e
        quem aprovou, além do resumo mensal. Cada PDF tem código e QR Code para
        verificação pública.
      </p>
      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <Label htmlFor="r-project">Projeto</Label>
          <select
            id="r-project"
            className={SELECT_CLASS}
            value={projectId}
            onChange={e => setProjectId(Number(e.target.value) || "")}
          >
            <option value="">Todos os projetos</option>
            {projects.map(pr => (
              <option key={pr.id} value={pr.id}>
                {pr.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="r-from">De</Label>
          <Input
            id="r-from"
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="r-to">Até</Label>
          <Input
            id="r-to"
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-muted p-4 text-sm" aria-live="polite">
        {preview.isLoading ? (
          "Calculando…"
        ) : preview.error ? (
          <span className="text-muted-foreground">{preview.error.message}</span>
        ) : p ? (
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <strong>{formatMinutes(p.totals.minutes)}</strong> aprovadas
            </span>
            <span>
              <strong>{p.totals.projects}</strong> projeto(s)
            </span>
            <span>
              <strong>
                {p.totals.tasksCompleted}/{p.totals.tasksAssigned}
              </strong>{" "}
              tarefas concluídas
            </span>
            <span>
              <strong>{p.totals.withEvidence ?? 0}</strong> com comprovação ·{" "}
              <strong>{p.totals.withTime ?? 0}</strong> com horário
            </span>
            {p.totals.minutes === 0 && (
              <span className="text-amber-700">
                Nenhuma hora aprovada neste filtro ainda.
              </span>
            )}
          </div>
        ) : null}
      </div>

      <Button
        className="mt-4 bg-brand-700 hover:bg-brand-800 text-white rounded-full font-bold"
        disabled={!p || issue.isPending}
        onClick={() => issue.mutate(filters)}
      >
        <Download className="w-4 h-4 mr-2" />
        {issue.isPending ? "Gerando…" : "Gerar e baixar PDF"}
      </Button>

      {issued && issued.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-bold mb-2">Comprovantes emitidos</h3>
          <ul className="divide-y divide-border border border-border rounded-xl">
            {issued.map(r => (
              <li
                key={r.code}
                className="flex flex-wrap items-center gap-3 p-3 text-sm"
              >
                <code className="font-mono font-semibold">{r.code}</code>
                <span className="text-muted-foreground">
                  {new Date(r.issuedAt).toLocaleDateString("pt-BR")}
                </span>
                {r.revokedAt && (
                  <Badge variant="outline" className="bg-red-50 text-red-700">
                    Revogado
                  </Badge>
                )}
                <span className="ml-auto flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyCode === r.code}
                    onClick={() => redownload(r.code)}
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> PDF
                  </Button>
                  <Link href={`/verificar/${r.code}`}>
                    <Button size="sm" variant="outline">
                      Verificar
                    </Button>
                  </Link>
                  {!r.revokedAt && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      aria-label={`Revogar ${r.code}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Revogar este comprovante? A página de verificação passará a indicar que ele foi invalidado."
                          )
                        )
                          revoke.mutate({ code: r.code });
                      }}
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function MinhasHoras() {
  usePageTitle("Minhas horas");
  const utils = trpc.useUtils();
  const [form, setForm] = useState<Editing | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<
    "" | "pendente" | "aprovado" | "rejeitado"
  >("");

  const { data: mine } = trpc.projects.myProjects.useQuery();
  const projects = useMemo(() => {
    const all = [...(mine?.owned ?? []), ...(mine?.memberOf ?? [])];
    const byId = new Map(all.map(p => [p.id, p.title]));
    return Array.from(byId, ([id, title]) => ({ id, title }));
  }, [mine]);

  const { data: list, isLoading } = trpc.timeEntries.listMine.useQuery({
    page,
    limit: 20,
    status: status || undefined,
  });
  const { data: totals } = trpc.timeEntries.mySummary.useQuery();
  const sum = (s: string) =>
    (totals ?? [])
      .filter(t => t.status === s)
      .reduce((a, t) => a + t.minutes, 0);

  const del = trpc.timeEntries.delete.useMutation({
    onSuccess: () => {
      toast.success("Registro excluído.");
      utils.timeEntries.invalidate();
    },
    onError: e => toast.error(e.message),
  });

  const pages = Math.max(1, Math.ceil((list?.total ?? 0) / 20));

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
                  Minhas Horas
                </h1>
                <p className="text-white/95 text-sm">
                  Registre sua dedicação e baixe o comprovante de participação.
                </p>
              </div>
              <Button
                onClick={() => setForm(emptyForm())}
                className="bg-white text-brand-700 hover:bg-muted font-bold rounded-full shadow-md"
                disabled={projects.length === 0}
              >
                <Plus className="w-4 h-4 mr-2" /> Registrar horas
              </Button>
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16 space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ["Aprovadas", sum("aprovado"), "text-green-700"],
                ["Aguardando", sum("pendente"), "text-amber-700"],
                ["Rejeitadas", sum("rejeitado"), "text-red-700"],
              ] as const
            ).map(([label, min, color]) => (
              <div
                key={label}
                className="bg-white rounded-2xl border border-border p-4 shadow-sm"
              >
                <p className="text-xs text-muted-foreground font-semibold">
                  {label}
                </p>
                <p className={`text-2xl font-extrabold ${color}`}>
                  {formatMinutes(min)}
                </p>
              </div>
            ))}
          </div>

          <ReportsPanel projects={projects} />

          <section
            aria-labelledby="reg-title"
            className="bg-white rounded-2xl border border-border p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <h2
                id="reg-title"
                className="text-lg font-bold flex items-center gap-2"
              >
                <Clock className="w-5 h-5 text-brand-700" /> Registros
              </h2>
              <div>
                <Label htmlFor="f-status" className="sr-only">
                  Filtrar por situação
                </Label>
                <select
                  id="f-status"
                  className={SELECT_CLASS}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value as typeof status);
                    setPage(1);
                  }}
                >
                  <option value="">Todas as situações</option>
                  <option value="pendente">Aguardando</option>
                  <option value="aprovado">Aprovadas</option>
                  <option value="rejeitado">Rejeitadas</option>
                </select>
              </div>
            </div>

            {isLoading ? (
              <div className="h-24 bg-gray-200 rounded-xl animate-pulse" />
            ) : !list || list.data.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                {projects.length === 0
                  ? "Participe de um projeto para registrar horas."
                  : "Nenhum registro ainda."}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {list.data.map(({ entry, projectTitle, taskTitle }) => {
                  const st = ENTRY_STATUS[entry.status];
                  return (
                    <li key={entry.id} className="py-3 flex gap-3 flex-wrap">
                      <div className="flex-1 min-w-[220px]">
                        <p className="font-semibold text-sm">
                          {projectTitle}
                          {taskTitle && (
                            <span className="font-normal text-muted-foreground">
                              {" "}
                              · {taskTitle}
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {entry.description}
                        </p>
                        <EvidenceLink url={entry.evidenceUrl} />
                        {entry.status === "rejeitado" && entry.reviewNote && (
                          <p className="text-xs text-red-700 mt-1">
                            Motivo: {entry.reviewNote}
                          </p>
                        )}
                      </div>
                      <div className="text-sm text-right">
                        <p className="font-bold">
                          {formatMinutes(entry.minutes)}
                        </p>
                        <p className="text-muted-foreground">
                          {formatDateBr(entry.workDate)}
                        </p>
                        {entry.startTime && (
                          <p className="text-xs text-muted-foreground">
                            {entry.startTime}–
                            {endTime(entry.startTime, entry.minutes)}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant="outline"
                        className={`self-start ${st.className}`}
                      >
                        {st.label}
                      </Badge>
                      {entry.status !== "aprovado" && (
                        <div className="flex gap-1 self-start">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Editar registro"
                            onClick={() =>
                              setForm({
                                id: entry.id,
                                projectId: entry.projectId,
                                taskId: entry.taskId ?? "",
                                workDate: entry.workDate,
                                duration: formatMinutes(entry.minutes).replace(
                                  "h",
                                  ":"
                                ),
                                description: entry.description,
                                startTime: entry.startTime ?? "",
                                evidenceUrl: entry.evidenceUrl ?? "",
                              })
                            }
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-red-600"
                            aria-label="Excluir registro"
                            onClick={() => {
                              if (window.confirm("Excluir este registro?"))
                                del.mutate({ id: entry.id });
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {pages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-4 text-sm">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </Button>
                <span>
                  {page} / {pages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Próxima
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
      <EntryDialog
        form={form}
        setForm={setForm}
        projects={projects}
        onClose={() => setForm(null)}
      />
    </AppLayout>
  );
}
