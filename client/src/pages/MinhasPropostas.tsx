/**
 * MinhasPropostas Page – Painel do Aluno
 * Alunos visualizam suas propostas, editam rascunhos e enviam para revisão.
 */

import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  FileEdit,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { StudentProjectProposalForm } from "@/components/projects/StudentProjectProposalForm";

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string; Icon: React.ElementType }
> = {
  rascunho: {
    label: "Rascunho",
    badgeClass: "bg-gray-100 text-gray-600 border-gray-200",
    Icon: FileEdit,
  },
  pendente_aprovacao: {
    label: "Aguardando Revisão",
    badgeClass: "bg-amber-100 text-amber-700 border-amber-200",
    Icon: Clock,
  },
  aprovado: {
    label: "Aprovado",
    badgeClass: "bg-green-100 text-green-700 border-green-200",
    Icon: CheckCircle2,
  },
  rejeitado: {
    label: "Rejeitado",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    Icon: XCircle,
  },
};

// ─── Proposal Card ────────────────────────────────────────────────────────────

interface ProposalRowProps {
  proposal: {
    project: {
      id: number;
      title: string;
      description: string;
      thematicArea: string;
      status: string;
      submittedAt: string | null;
      rejectionReason: string | null;
      linkedProjectId: number | null;
      createdAt: string;
    };
  };
  onSubmit: (id: number) => void;
  onDelete: (id: number) => void;
  isLoading: boolean;
}

function ProposalRow({
  proposal,
  onSubmit,
  onDelete,
  isLoading,
}: ProposalRowProps) {
  const p = proposal.project;
  const statusConf = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.rascunho;
  const StatusIcon = statusConf.Icon;

  return (
    <div className="bg-white rounded-xl border border-border p-5 hover:border-brand-500/40 transition-all">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Badge
              variant="outline"
              className={`text-xs font-semibold ${statusConf.badgeClass}`}
            >
              <StatusIcon className="w-3 h-3 mr-1" />
              {statusConf.label}
            </Badge>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              {p.thematicArea}
            </span>
          </div>
          <h2 className="font-bold text-foreground mb-1 truncate">{p.title}</h2>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {p.description}
          </p>

          {/* Rejection reason */}
          {p.status === "rejeitado" && p.rejectionReason && (
            <div className="mt-3 flex items-start gap-2 p-3 bg-red-50 rounded-lg border border-red-100">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-red-700 mb-0.5">
                  Motivo da rejeição:
                </p>
                <p className="text-xs text-red-600">{p.rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Linked project */}
          {p.status === "aprovado" && p.linkedProjectId && (
            <div className="mt-3">
              <Link href={`/projetos/${p.linkedProjectId}`}>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-brand-700 border-brand-500/30 hover:bg-secondary text-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  Ver Projeto Oficial
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 shrink-0">
          {p.status === "rascunho" && (
            <>
              <Button
                size="sm"
                onClick={() => onSubmit(p.id)}
                disabled={isLoading}
                className="bg-brand-700 hover:bg-brand-800 text-white rounded-xl font-bold text-xs"
              >
                <Send className="w-3.5 h-3.5 mr-1.5" />
                Enviar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onDelete(p.id)}
                disabled={isLoading}
                className="border-red-200 text-red-500 hover:bg-red-50 rounded-xl text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MinhasPropostasPage() {
  const { user, isAuthenticated } = useAuth();
  const [showNewForm, setShowNewForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const utils = trpc.useUtils();

  // Access guard
  if (!isAuthenticated || user?.role !== "aluno") {
    return (
      <AppLayout>
        <div className="min-h-screen bg-muted flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">
              Acesso Restrito
            </h2>
            <p className="text-muted-foreground text-sm mb-4">
              Esta área é exclusiva para alunos.
            </p>
            <Link href="/dashboard">
              <Button variant="outline" className="rounded-full">
                Voltar
              </Button>
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  const { data: proposals, isLoading } =
    trpc.studentProjects.listMine.useQuery();

  const submitMutation = trpc.studentProjects.submit.useMutation({
    onSuccess: data => {
      toast.success(data.message);
      utils.studentProjects.listMine.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const deleteMutation = trpc.studentProjects.deleteDraft.useMutation({
    onSuccess: () => {
      toast.success("Rascunho excluído.");
      setConfirmDeleteId(null);
      utils.studentProjects.listMine.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const isActing = submitMutation.isPending || deleteMutation.isPending;

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted">
        {/* Header */}
        <div className="bg-brand-700 pt-8 pb-16 relative overflow-hidden">
          <div className="container relative z-10">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-white/95 hover:text-white text-sm font-semibold mb-6 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Dashboard
            </Link>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-extrabold text-white mb-1">
                  Minhas Propostas
                </h1>
                <p className="text-white/95 text-sm">
                  Proponha projetos e acompanhe o processo de aprovação.
                </p>
              </div>
              <Button
                onClick={() => setShowNewForm(true)}
                className="bg-white text-brand-700 hover:bg-muted font-bold rounded-full shadow-md"
              >
                <Plus className="w-4 h-4 mr-2" /> Nova Proposta
              </Button>
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16">
          {/* Status guide */}
          <div className="bg-white rounded-2xl border border-border p-4 mb-6 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">
              Fluxo das Propostas
            </p>
            <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
              <span className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-full">
                <FileEdit className="w-3 h-3" /> Rascunho
              </span>
              <span>→</span>
              <span className="flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded-full">
                <Clock className="w-3 h-3" /> Aguardando
              </span>
              <span>→</span>
              <span className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full">
                <CheckCircle2 className="w-3 h-3" /> Aprovado
              </span>
              <span className="text-muted-foreground">ou</span>
              <span className="flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full">
                <XCircle className="w-3 h-3" /> Rejeitado
              </span>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2].map(i => (
                <div
                  key={i}
                  className="h-32 bg-gray-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : !proposals || proposals.length === 0 ? (
            <Card className="p-12 text-center bg-white rounded-2xl border border-border">
              <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
                <FileEdit className="w-8 h-8 text-brand-700/40" />
              </div>
              <h2 className="text-lg font-bold text-foreground mb-2">
                Nenhuma proposta ainda
              </h2>
              <p className="text-muted-foreground text-sm mb-6">
                Tem uma ideia de projeto? Proponha e um professor poderá
                orientar você!
              </p>
              <Button
                onClick={() => setShowNewForm(true)}
                className="bg-brand-700 hover:bg-brand-800 text-white rounded-full font-bold"
              >
                <Plus className="w-4 h-4 mr-2" /> Criar Primeira Proposta
              </Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {proposals.map(proposal => (
                <ProposalRow
                  key={proposal.project.id}
                  proposal={proposal}
                  onSubmit={id =>
                    submitMutation.mutate({ studentProjectId: id })
                  }
                  onDelete={id => setConfirmDeleteId(id)}
                  isLoading={isActing}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* New Proposal Dialog */}
      <Dialog open={showNewForm} onOpenChange={setShowNewForm}>
        <DialogContent className="max-w-2xl rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-bold text-foreground">
              Nova Proposta de Projeto
            </DialogTitle>
          </DialogHeader>
          <StudentProjectProposalForm
            onSuccess={() => {
              setShowNewForm(false);
              utils.studentProjects.listMine.invalidate();
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <Dialog
        open={confirmDeleteId !== null}
        onOpenChange={() => setConfirmDeleteId(null)}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-red-600">
              Excluir Rascunho
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir este rascunho? Esta ação não pode ser
            desfeita.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDeleteId(null)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              onClick={() =>
                confirmDeleteId !== null &&
                deleteMutation.mutate({ studentProjectId: confirmDeleteId })
              }
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
