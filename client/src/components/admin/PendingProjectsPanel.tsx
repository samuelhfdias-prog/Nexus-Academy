import { useState } from "react";
import { Link } from "wouter";
import { Check, ExternalLink, Inbox, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { parseDbDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Fila de projetos aguardando aprovação (somente admin).
 * A API já existia, mas não havia tela: projetos submetidos ficavam parados.
 * Ninguém aprova o próprio projeto (regra também validada no servidor).
 */
export function PendingProjectsPanel({
  currentUserId,
}: {
  currentUserId: number;
}) {
  const utils = trpc.useUtils();
  const { data, isLoading, isError, refetch } =
    trpc.projectApproval.listPending.useQuery();
  const [rejecting, setRejecting] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const [reason, setReason] = useState("");

  const done = (msg: string) => {
    toast.success(msg);
    utils.projectApproval.listPending.invalidate();
    utils.admin.allProjects.invalidate();
  };
  const approve = trpc.projectApproval.approve.useMutation({
    onSuccess: () => done("Projeto aprovado e publicado."),
    onError: e => toast.error(e.message),
  });
  const reject = trpc.projectApproval.reject.useMutation({
    onSuccess: () => {
      done("Projeto rejeitado. O responsável verá o motivo.");
      setRejecting(null);
      setReason("");
    },
    onError: e => toast.error(e.message),
  });

  return (
    <div className="bg-white rounded-2xl border border-border p-6">
      <h3 className="font-bold text-foreground text-base mb-1">
        Projetos aguardando aprovação
      </h3>
      <p className="text-sm text-muted-foreground mb-4">
        Projetos aprovados passam a aparecer na listagem pública e a aceitar
        solicitações.
      </p>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
        >
          Não foi possível carregar a fila.{" "}
          <button className="font-bold underline" onClick={() => refetch()}>
            Tentar novamente
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="py-10 text-center">
          <Inbox
            className="w-8 h-8 mx-auto mb-2 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm text-muted-foreground">
            Nenhum projeto aguardando aprovação.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {data.map(({ project, owner }) => {
            const own = owner?.id === currentUserId;
            const submitted = parseDbDate(project.submittedAt);
            return (
              <li
                key={project.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-muted border border-border"
              >
                <div className="min-w-0">
                  <Link
                    href={`/projetos/${project.id}`}
                    className="font-bold text-foreground hover:text-brand-800 inline-flex items-center gap-1.5"
                  >
                    {project.title}
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {project.thematicArea} · {owner?.name ?? "—"}
                    {submitted &&
                      ` · enviado em ${submitted.toLocaleDateString("pt-BR")}`}
                  </p>
                  {own && (
                    <p className="text-xs text-amber-800 mt-1">
                      Projeto seu: outro administrador deve revisar.
                    </p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={own || reject.isPending}
                    onClick={() =>
                      setRejecting({ id: project.id, title: project.title })
                    }
                    className="gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" /> Rejeitar
                  </Button>
                  <Button
                    size="sm"
                    disabled={own || approve.isPending}
                    onClick={() => approve.mutate({ projectId: project.id })}
                    className="gap-1.5"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" /> Aprovar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!rejecting} onOpenChange={o => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar projeto</DialogTitle>
            <DialogDescription>
              Explique o motivo para “{rejecting?.title}”. O responsável verá
              esta mensagem e poderá corrigir e reenviar.
            </DialogDescription>
          </DialogHeader>
          <label
            htmlFor="reject-reason"
            className="text-sm font-semibold text-foreground"
          >
            Motivo (mínimo de 5 caracteres)
          </label>
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={e => setReason(e.target.value)}
            maxLength={500}
            className="min-h-[100px]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={reason.trim().length < 5 || reject.isPending}
              onClick={() =>
                rejecting &&
                reject.mutate({
                  projectId: rejecting.id,
                  reason: reason.trim(),
                })
              }
            >
              Rejeitar projeto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
