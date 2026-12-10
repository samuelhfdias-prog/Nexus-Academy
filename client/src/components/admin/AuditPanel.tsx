import { useState } from "react";
import { Download, Eraser, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AUDIT_ACTIONS, type AuditAction } from "@shared/audit";
import { toCsv } from "@shared/csv";
import { formatDbDateTime, saveFile } from "@/lib/download";

const PAGE_SIZE = 25;
const ALL = "todas";

function label(action: string) {
  return AUDIT_ACTIONS[action as AuditAction] ?? action;
}

const TARGET_LABELS: Record<string, string> = {
  user: "usuário",
  project: "projeto",
  expense: "gasto",
  participation_request: "pedido",
  student_project: "proposta",
  time_entry: "horas",
  report: "comprovante",
};

function target(r: {
  action: string;
  targetType: string | null;
  targetId: number | null;
  projectId: number | null;
}) {
  const parts: string[] = [];
  if (r.targetType) {
    const name = TARGET_LABELS[r.targetType] ?? r.targetType;
    if (r.targetId != null) parts.push(`${name} #${r.targetId}`);
    else if (r.action === "auth.login_failed")
      parts.push("e-mail não cadastrado");
    else parts.push(name);
  }
  if (r.projectId && r.targetType !== "project")
    parts.push(`projeto #${r.projectId}`);
  return parts.join(" · ");
}

/**
 * Trilha de auditoria (LGPD, art. 37): quem fez o quê e quando. Os registros
 * são imutáveis no banco; o IP só existe em eventos de acesso e some após 6
 * meses pela rotina de retenção.
 */
export function AuditPanel() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>(ALL);
  const [actorId, setActorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filters = {
    action: action === ALL ? undefined : (action as AuditAction),
    actorId: /^\d+$/.test(actorId) ? Number(actorId) : undefined,
    from: from || undefined,
    to: to || undefined,
  };

  const { data, isLoading } = trpc.admin.audit.useQuery({
    ...filters,
    page,
    limit: PAGE_SIZE,
  });
  const utils = trpc.useUtils();

  const exportCsv = trpc.admin.auditExport.useMutation({
    onSuccess: res => {
      const csv = toCsv([
        [
          "Quando",
          "Ação",
          "Quem (id)",
          "Nome",
          "Papel",
          "Alvo",
          "IP",
          "Detalhes",
        ],
        ...res.data.map(r => [
          formatDbDateTime(r.at),
          label(r.action),
          r.actorId,
          r.actorName,
          r.actorRole,
          target(r),
          r.ip,
          r.meta,
        ]),
      ]);
      saveFile(
        csv,
        `auditoria-${new Date().toISOString().slice(0, 10)}.csv`,
        "text/csv;charset=utf-8"
      );
      toast.success(
        res.truncated
          ? `Exportados ${res.data.length} de ${res.total} registros (limite).`
          : `${res.data.length} registros exportados.`
      );
      utils.admin.audit.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const retention = trpc.admin.runRetention.useMutation({
    onSuccess: r => {
      const total = Object.values(r).reduce((a, b) => a + b, 0);
      toast.success(
        total === 0
          ? "Retenção executada: nada vencido."
          : `Retenção executada: ${total} itens apagados ou anonimizados.`
      );
      utils.admin.audit.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const resetPage = () => setPage(1);

  return (
    <div className="bg-white rounded-2xl border border-border p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
        <h2 className="font-bold text-foreground flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-brand-700" aria-hidden="true" />
          Trilha de auditoria
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={exportCsv.isPending}
            onClick={() => exportCsv.mutate(filters)}
          >
            <Download className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
            Exportar CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            disabled={retention.isPending}
            onClick={() => retention.mutate()}
          >
            <Eraser className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
            Executar retenção agora
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div>
          <Label htmlFor="audit-acao" className="text-xs font-bold">
            Ação
          </Label>
          <Select
            value={action}
            onValueChange={v => {
              setAction(v);
              resetPage();
            }}
          >
            <SelectTrigger id="audit-acao" className="mt-1 rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas</SelectItem>
              {Object.entries(AUDIT_ACTIONS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="audit-ator" className="text-xs font-bold">
            Id de quem agiu
          </Label>
          <Input
            id="audit-ator"
            inputMode="numeric"
            value={actorId}
            onChange={e => {
              setActorId(e.target.value.replace(/\D/g, ""));
              resetPage();
            }}
            className="mt-1 rounded-xl"
          />
        </div>
        <div>
          <Label htmlFor="audit-de" className="text-xs font-bold">
            De
          </Label>
          <Input
            id="audit-de"
            type="date"
            value={from}
            onChange={e => {
              setFrom(e.target.value);
              resetPage();
            }}
            className="mt-1 rounded-xl [color-scheme:light]"
          />
        </div>
        <div>
          <Label htmlFor="audit-ate" className="text-xs font-bold">
            Até
          </Label>
          <Input
            id="audit-ate"
            type="date"
            value={to}
            onChange={e => {
              setTo(e.target.value);
              resetPage();
            }}
            className="mt-1 rounded-xl [color-scheme:light]"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : !data || data.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum registro para estes filtros.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <caption className="sr-only">
              Registros da trilha de auditoria, do mais recente ao mais antigo
            </caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Quando
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Ação
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Quem
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Alvo
                </th>
                <th scope="col" className="py-2 font-semibold">
                  IP
                </th>
              </tr>
            </thead>
            <tbody>
              {data.data.map(r => (
                <tr key={r.id} className="border-b border-border/60 align-top">
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {formatDbDateTime(r.at)}
                  </td>
                  <td className="py-2 pr-3">
                    {label(r.action)}
                    {r.meta && (
                      <span className="block text-[11px] text-muted-foreground break-all">
                        {r.meta}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    {r.actorId ? `${r.actorName ?? "?"} (#${r.actorId})` : "—"}
                  </td>
                  <td className="py-2 pr-3">{target(r) || "—"}</td>
                  <td className="py-2 font-mono text-[11px]">{r.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-muted-foreground">
            Página {page} de {totalPages} · {data.total} registros
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
