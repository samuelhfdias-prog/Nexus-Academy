/** Revisão das horas registradas pelos participantes — responsável pelo projeto e admins. */
import { useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, Check, X } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ENTRY_STATUS } from "@/lib/format";
import { endTime, formatDateBr, formatMinutes } from "../../../shared/report";
import { EvidenceLink } from "@/components/EvidenceLink";

type Filter = "pendente" | "aprovado" | "rejeitado" | "";

export default function ProjectHours() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  usePageTitle("Horas do projeto");
  const utils = trpc.useUtils();
  const [status, setStatus] = useState<Filter>("pendente");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const project = trpc.projects.byId.useQuery({ id: projectId });
  const list = trpc.timeEntries.listForProject.useQuery(
    { projectId, page, limit: 20, status: status || undefined },
    { retry: false }
  );
  const review = trpc.timeEntries.review.useMutation({
    onSuccess: () => {
      toast.success("Registro revisado.");
      setRejecting(null);
      setNote("");
      utils.timeEntries.invalidate();
    },
    onError: e => toast.error(e.message),
  });

  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 20));

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        <div className="bg-brand-700 pt-8 pb-16 relative overflow-hidden">
          <div className="container relative z-10">
            <Link
              href={`/projetos/${projectId}`}
              className="inline-flex items-center gap-2 text-white/95 hover:text-white text-sm font-semibold mb-6"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar ao projeto
            </Link>
            <h1 className="text-2xl font-extrabold text-white mb-1">
              Horas dos participantes
            </h1>
            <p className="text-white/95 text-sm">
              {project.data?.project.title ?? "Projeto"} — aprove o que foi de
              fato realizado; só horas aprovadas entram nos comprovantes.
            </p>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16">
          {list.error ? (
            <div className="bg-white rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
              Acesso restrito ao responsável pelo projeto e administradores.
            </div>
          ) : (
            <section
              aria-label="Registros de horas"
              className="bg-white rounded-2xl border border-border p-5 shadow-sm"
            >
              <div className="mb-4 max-w-xs">
                <Label htmlFor="hs">Situação</Label>
                <select
                  id="hs"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value as Filter);
                    setPage(1);
                  }}
                >
                  <option value="pendente">Aguardando aprovação</option>
                  <option value="aprovado">Aprovadas</option>
                  <option value="rejeitado">Rejeitadas</option>
                  <option value="">Todas</option>
                </select>
              </div>

              {!list.data || list.data.data.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  Nada por aqui.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {list.data.data.map(({ entry, userName, taskTitle }) => {
                    const st = ENTRY_STATUS[entry.status];
                    return (
                      <li key={entry.id} className="py-3">
                        <div className="flex gap-3 flex-wrap">
                          <div className="flex-1 min-w-[220px]">
                            <p className="font-semibold text-sm">
                              {userName}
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
                            {entry.evidenceUrl ? (
                              <EvidenceLink url={entry.evidenceUrl} />
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                Sem link de comprovação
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
                          {entry.status === "pendente" && (
                            <div className="flex gap-1 self-start">
                              <Button
                                size="sm"
                                disabled={review.isPending}
                                onClick={() =>
                                  review.mutate({
                                    id: entry.id,
                                    status: "aprovado",
                                  })
                                }
                              >
                                <Check className="w-4 h-4 mr-1" /> Aprovar
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600"
                                onClick={() => {
                                  setRejecting(entry.id);
                                  setNote("");
                                }}
                              >
                                <X className="w-4 h-4 mr-1" /> Rejeitar
                              </Button>
                            </div>
                          )}
                        </div>
                        {rejecting === entry.id && (
                          <form
                            className="mt-3 flex gap-2 items-end flex-wrap"
                            onSubmit={e => {
                              e.preventDefault();
                              review.mutate({
                                id: entry.id,
                                status: "rejeitado",
                                note: note.trim() || undefined,
                              });
                            }}
                          >
                            <div className="flex-1 min-w-[200px]">
                              <Label htmlFor={`n-${entry.id}`}>
                                Motivo (o aluno verá)
                              </Label>
                              <Input
                                id={`n-${entry.id}`}
                                maxLength={300}
                                value={note}
                                onChange={e => setNote(e.target.value)}
                              />
                            </div>
                            <Button
                              type="submit"
                              size="sm"
                              disabled={review.isPending}
                            >
                              Confirmar rejeição
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setRejecting(null)}
                            >
                              Cancelar
                            </Button>
                          </form>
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
          )}
        </div>
      </div>
    </AppLayout>
  );
}
