/**
 * Financeiro do projeto — orçamento previsto, lançamento de gastos e resumo.
 * Visível apenas para o responsável pelo projeto e administradores (o servidor garante).
 */
import { useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft,
  Download,
  FileText,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageWave } from "@/components/layout/PageWave";
import { trpc } from "@/lib/trpc";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/button";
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
  CATEGORY_LABELS,
  centsToInput,
  formatBRL,
  parseBRLToCents,
  todayLocalYmd,
} from "@/lib/format";
import type { ProjectExpense } from "../../../drizzle/schema";
import { toCsv } from "../../../shared/csv";
import { formatDateBr } from "../../../shared/report";
import { EvidenceLink } from "@/components/EvidenceLink";

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Category = ProjectExpense["category"];

type Form = {
  id?: number;
  category: string;
  description: string;
  supplier: string;
  amount: string;
  spentOn: string;
  notes: string;
  documentNumber: string;
  receiptUrl: string;
};
const emptyForm = (): Form => ({
  category: "material",
  description: "",
  supplier: "",
  amount: "",
  spentOn: todayLocalYmd(),
  notes: "",
  documentNumber: "",
  receiptUrl: "",
});

function ExpenseDialog({
  projectId,
  form,
  setForm,
}: {
  projectId: number;
  form: Form | null;
  setForm: (f: Form | null) => void;
}) {
  const utils = trpc.useUtils();
  const done = () => {
    toast.success("Gasto salvo.");
    utils.finance.invalidate();
    setForm(null);
  };
  const onError = (e: { message: string }) => toast.error(e.message);
  const create = trpc.finance.create.useMutation({ onSuccess: done, onError });
  const update = trpc.finance.update.useMutation({ onSuccess: done, onError });
  if (!form) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseBRLToCents(form.amount);
    if (!amountCents)
      return toast.error("Informe um valor válido (ex.: 1.234,56).");
    const data = {
      category: form.category as Category,
      description: form.description.trim(),
      supplier: form.supplier.trim() || undefined,
      amountCents,
      spentOn: form.spentOn,
      notes: form.notes.trim() || undefined,
      documentNumber: form.documentNumber.trim() || undefined,
      receiptUrl: form.receiptUrl.trim() || null,
    };
    if (form.id) update.mutate({ id: form.id, ...data });
    else create.mutate({ projectId, ...data });
  };

  return (
    <Dialog open onOpenChange={o => !o && setForm(null)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar gasto" : "Novo gasto"}</DialogTitle>
          <DialogDescription>
            Valores em reais. A data não pode ser futura.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="e-cat">Categoria</Label>
              <select
                id="e-cat"
                className={SELECT_CLASS}
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="e-amount">Valor (R$)</Label>
              <Input
                id="e-amount"
                inputMode="decimal"
                placeholder="0,00"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="e-desc">Descrição</Label>
            <Input
              id="e-desc"
              maxLength={200}
              minLength={3}
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="e-date">Data do gasto</Label>
              <Input
                id="e-date"
                type="date"
                min="2000-01-01"
                max={todayLocalYmd()}
                value={form.spentOn}
                onChange={e => setForm({ ...form, spentOn: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="e-sup">Fornecedor (opcional)</Label>
              <Input
                id="e-sup"
                maxLength={120}
                value={form.supplier}
                onChange={e => setForm({ ...form, supplier: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="e-doc">Nº da nota fiscal / recibo</Label>
              <Input
                id="e-doc"
                maxLength={60}
                placeholder="Ex.: NF 000123"
                value={form.documentNumber}
                onChange={e =>
                  setForm({ ...form, documentNumber: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="e-receipt">Link do comprovante</Label>
              <Input
                id="e-receipt"
                type="url"
                inputMode="url"
                maxLength={500}
                placeholder="https://…"
                value={form.receiptUrl}
                onChange={e => setForm({ ...form, receiptUrl: e.target.value })}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground -mt-2">
            Sem nº de documento nem comprovante, o gasto aparece como pendência
            no relatório financeiro e nos indicadores.
          </p>
          <div>
            <Label htmlFor="e-notes">Observações (opcional)</Label>
            <Textarea
              id="e-notes"
              rows={2}
              maxLength={500}
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setForm(null)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={create.isPending || update.isPending}
            >
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ProjectFinance() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);
  usePageTitle("Financeiro do projeto");
  const utils = trpc.useUtils();
  const [form, setForm] = useState<Form | null>(null);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [budget, setBudget] = useState<string | null>(null);

  const project = trpc.projects.byId.useQuery({ id: projectId });
  const summary = trpc.finance.summary.useQuery(
    { projectId },
    { retry: false }
  );
  const list = trpc.finance.list.useQuery(
    {
      projectId,
      page,
      limit: 20,
      category: (category || undefined) as Category | undefined,
    },
    { enabled: summary.isSuccess }
  );

  const setBudgetMut = trpc.finance.setBudget.useMutation({
    onSuccess: () => {
      toast.success("Orçamento atualizado.");
      setBudget(null);
      utils.finance.summary.invalidate();
    },
    onError: e => toast.error(e.message),
  });
  const del = trpc.finance.delete.useMutation({
    onSuccess: () => {
      toast.success("Gasto excluído.");
      utils.finance.invalidate();
    },
    onError: e => toast.error(e.message),
  });

  const exportCsv = async () => {
    try {
      const rows = await utils.finance.export.fetch({ projectId });
      const csv = toCsv([
        [
          "Data",
          "Categoria",
          "Descrição",
          "Fornecedor",
          "Valor (R$)",
          "Nº documento",
          "Comprovante",
          "Observações",
        ],
        ...rows.map(x => [
          formatDateBr(x.spentOn),
          CATEGORY_LABELS[x.category] ?? x.category,
          x.description,
          x.supplier,
          (x.amountCents / 100).toFixed(2).replace(".", ","),
          x.documentNumber,
          x.receiptUrl,
          x.notes,
        ]),
      ]);
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `gastos-projeto-${projectId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar.");
    }
  };

  const [pdfBusy, setPdfBusy] = useState(false);
  const exportPdf = async () => {
    setPdfBusy(true);
    try {
      const [data, { downloadFinancePdf }] = await Promise.all([
        utils.finance.report.fetch({ projectId }),
        import("@/lib/financePdf"),
      ]);
      await downloadFinancePdf(data);
      toast.success("Relatório financeiro gerado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar o PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const s = summary.data;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 20));
  const pct = s?.budgetCents
    ? Math.min(100, (s.spentCents / s.budgetCents) * 100)
    : 0;
  // Participação de cada categoria no total gasto (soma 100%): evita que a
  // barra da maior categoria pareça "orçamento consumido".
  const totalByCategory = Math.max(
    1,
    (s?.byCategory ?? []).reduce((acc, c) => acc + c.totalCents, 0)
  );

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
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-2xl font-extrabold text-white mb-1">
                  Financeiro
                </h1>
                <p className="text-white/95 text-sm">
                  {project.data?.project.title ?? "Projeto"}
                </p>
              </div>
              {s && (
                <Button
                  onClick={() => setForm(emptyForm())}
                  className="bg-white text-brand-700 hover:bg-muted font-bold rounded-full shadow-md"
                >
                  <Plus className="w-4 h-4 mr-2" /> Novo gasto
                </Button>
              )}
            </div>
          </div>
          <PageWave />
        </div>

        <div className="container relative z-10 -mt-6 pb-16 space-y-6">
          {summary.error ? (
            <div className="bg-white rounded-2xl border border-border p-8 text-center">
              <h2 className="font-bold mb-1">Acesso restrito</h2>
              <p className="text-sm text-muted-foreground">
                O financeiro é visível apenas para o responsável pelo projeto e
                administradores.
              </p>
            </div>
          ) : (
            <>
              <section
                aria-labelledby="fin-resumo"
                className="bg-white rounded-2xl border border-border p-5 shadow-sm"
              >
                <h2 id="fin-resumo" className="sr-only">
                  Resumo
                </h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground font-semibold">
                      Orçamento previsto
                    </p>
                    <p className="text-2xl font-extrabold">
                      {s?.budgetCents == null ? "—" : formatBRL(s.budgetCents)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground font-semibold">
                      Gasto até agora
                    </p>
                    <p className="text-2xl font-extrabold">
                      {formatBRL(s?.spentCents ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground font-semibold">
                      {s?.overBudget ? "Acima do orçamento" : "Saldo"}
                    </p>
                    <p
                      className={`text-2xl font-extrabold ${s?.overBudget ? "text-red-700" : "text-green-700"}`}
                    >
                      {s?.remainingCents == null
                        ? "—"
                        : formatBRL(Math.abs(s.remainingCents))}
                    </p>
                  </div>
                </div>
                {s?.budgetCents ? (
                  <div
                    className="mt-4 h-2.5 rounded-full bg-muted overflow-hidden"
                    role="progressbar"
                    aria-label="Orçamento utilizado"
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`h-full ${s.overBudget ? "bg-red-600" : "bg-brand-700"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                ) : null}

                <div className="mt-4 flex items-end gap-2 flex-wrap">
                  {budget === null ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setBudget(
                          s?.budgetCents == null
                            ? ""
                            : centsToInput(s.budgetCents)
                        )
                      }
                    >
                      <PiggyBank className="w-4 h-4 mr-1" />
                      {s?.budgetCents == null
                        ? "Definir orçamento"
                        : "Alterar orçamento"}
                    </Button>
                  ) : (
                    <form
                      className="flex items-end gap-2 flex-wrap"
                      onSubmit={e => {
                        e.preventDefault();
                        if (budget.trim() === "")
                          return setBudgetMut.mutate({
                            projectId,
                            budgetCents: null,
                          });
                        const c = parseBRLToCents(budget);
                        if (c === null) return toast.error("Valor inválido.");
                        setBudgetMut.mutate({ projectId, budgetCents: c });
                      }}
                    >
                      <div>
                        <Label htmlFor="budget">
                          Orçamento (R$) — vazio remove
                        </Label>
                        <Input
                          id="budget"
                          inputMode="decimal"
                          value={budget}
                          onChange={e => setBudget(e.target.value)}
                        />
                      </div>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={setBudgetMut.isPending}
                      >
                        Salvar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setBudget(null)}
                      >
                        Cancelar
                      </Button>
                    </form>
                  )}
                </div>
              </section>

              {s && s.byCategory.length > 0 && (
                <section
                  aria-labelledby="fin-cat"
                  className="bg-white rounded-2xl border border-border p-5 shadow-sm"
                >
                  <h2 id="fin-cat" className="text-lg font-bold mb-3">
                    Gastos por categoria
                  </h2>
                  <ul className="space-y-2">
                    {s.byCategory.map(c => (
                      <li key={c.category} className="text-sm">
                        <div className="flex justify-between">
                          <span>
                            {CATEGORY_LABELS[c.category] ?? c.category}{" "}
                            <span className="text-muted-foreground">
                              ({c.count})
                            </span>
                          </span>
                          <span>
                            <strong>{formatBRL(c.totalCents)}</strong>{" "}
                            <span className="text-muted-foreground">
                              ·{" "}
                              {Math.round(
                                (c.totalCents / totalByCategory) * 100
                              )}
                              % do total
                            </span>
                          </span>
                        </div>
                        <div
                          className="h-1.5 rounded-full bg-muted mt-1"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-brand-700"
                            style={{
                              width: `${(c.totalCents / totalByCategory) * 100}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                  {s.byMonth.length > 0 && (
                    <>
                      <h3 className="text-sm font-bold mt-5 mb-2">Por mês</h3>
                      <ul className="grid sm:grid-cols-3 gap-2 text-sm">
                        {s.byMonth.map(m => (
                          <li
                            key={m.month}
                            className="flex justify-between rounded-lg bg-muted px-3 py-2"
                          >
                            <span>
                              {m.month.split("-").reverse().join("/")}
                            </span>
                            <strong>{formatBRL(m.totalCents)}</strong>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}

              <section
                aria-labelledby="fin-lanc"
                className="bg-white rounded-2xl border border-border p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <h2 id="fin-lanc" className="text-lg font-bold">
                    Lançamentos
                  </h2>
                  <div className="flex gap-2 items-center flex-wrap">
                    <Label htmlFor="fin-filter" className="sr-only">
                      Filtrar por categoria
                    </Label>
                    <select
                      id="fin-filter"
                      className={SELECT_CLASS}
                      value={category}
                      onChange={e => {
                        setCategory(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="">Todas as categorias</option>
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <Button variant="outline" onClick={exportCsv}>
                      <Download className="w-4 h-4 mr-1" /> CSV
                    </Button>
                    <Button
                      variant="outline"
                      onClick={exportPdf}
                      disabled={pdfBusy}
                    >
                      <FileText className="w-4 h-4 mr-1" />
                      {pdfBusy ? "Gerando…" : "Relatório PDF"}
                    </Button>
                  </div>
                </div>

                {!list.data || list.data.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    Nenhum gasto lançado.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {list.data.data.map(({ expense: x, createdByName }) => (
                      <li key={x.id} className="py-3 flex gap-3 flex-wrap">
                        <div className="flex-1 min-w-[220px]">
                          <p className="font-semibold text-sm">
                            {x.description}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {CATEGORY_LABELS[x.category] ?? x.category}
                            {x.supplier ? ` · ${x.supplier}` : ""} ·{" "}
                            {formatDateBr(x.spentOn)}
                            {createdByName
                              ? ` · lançado por ${createdByName}`
                              : ""}
                          </p>
                          {x.notes && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {x.notes}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-x-3 mt-0.5">
                            {x.documentNumber ? (
                              <span className="text-xs text-muted-foreground">
                                Doc.: {x.documentNumber}
                              </span>
                            ) : null}
                            <EvidenceLink
                              url={x.receiptUrl}
                              label="Comprovante"
                            />
                            {!x.documentNumber && !x.receiptUrl && (
                              <span className="text-xs font-semibold text-amber-800">
                                Sem comprovação
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="font-bold text-sm">
                          {formatBRL(x.amountCents)}
                        </p>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Editar gasto"
                            onClick={() =>
                              setForm({
                                id: x.id,
                                category: x.category,
                                description: x.description,
                                supplier: x.supplier ?? "",
                                amount: centsToInput(x.amountCents),
                                spentOn: x.spentOn,
                                notes: x.notes ?? "",
                                documentNumber: x.documentNumber ?? "",
                                receiptUrl: x.receiptUrl ?? "",
                              })
                            }
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-red-600"
                            aria-label="Excluir gasto"
                            onClick={() => {
                              if (window.confirm("Excluir este gasto?"))
                                del.mutate({ id: x.id });
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </li>
                    ))}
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
            </>
          )}
        </div>
      </div>
      <ExpenseDialog projectId={projectId} form={form} setForm={setForm} />
    </AppLayout>
  );
}
