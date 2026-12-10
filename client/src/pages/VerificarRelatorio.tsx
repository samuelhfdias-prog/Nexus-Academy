/**
 * Verificação pública de comprovantes (/verificar/:codigo).
 * Mostra o instantâneo gravado no servidor no momento da emissão. Se o hash
 * impresso no PDF (?h=) não bater, avisa que o documento em mãos foi alterado.
 */
import { Link, useParams } from "wouter";
import { AlertTriangle, BadgeCheck, ShieldX } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { trpc } from "@/lib/trpc";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  formatDateBr,
  formatMinutes,
  formatMonthBr,
} from "../../../shared/report";
import { EvidenceLink } from "@/components/EvidenceLink";

export default function VerificarRelatorio() {
  const { codigo = "" } = useParams<{ codigo: string }>();
  usePageTitle("Verificar comprovante");
  const hash =
    new URLSearchParams(window.location.search).get("h") ?? undefined;
  const { data, isLoading, error } = trpc.reports.verify.useQuery(
    {
      code: codigo,
      hash: hash && /^[0-9a-fA-F]{8,64}$/.test(hash) ? hash : undefined,
    },
    { retry: false }
  );

  let banner: {
    tone: "ok" | "bad" | "warn";
    title: string;
    text: string;
  } | null = null;
  if (data) {
    if (data.revoked)
      banner = {
        tone: "bad",
        title: "Comprovante revogado",
        text: `Invalidado pelo emissor em ${new Date(data.revokedAt!).toLocaleDateString("pt-BR")}. Não vale como comprovação.`,
      };
    else if (!data.intact)
      banner = {
        tone: "bad",
        title: "Registro inconsistente",
        text: "O conteúdo guardado não confere com o hash de emissão. Não confie neste documento.",
      };
    else if (data.pdfMatches === false)
      banner = {
        tone: "warn",
        title: "O PDF em mãos NÃO corresponde ao emitido",
        text: "O código existe, mas o hash impresso no PDF difere do original. O arquivo pode ter sido alterado. Considere apenas os dados exibidos abaixo.",
      };
    else
      banner = {
        tone: "ok",
        title: "Comprovante autêntico",
        text:
          data.pdfMatches === true
            ? "Emitido por este sistema e o PDF confere com o original."
            : "Emitido por este sistema. Para confirmar o PDF, abra o link/QR Code impresso nele.",
      };
  }
  const tones = {
    ok: "bg-green-50 border-green-200 text-green-900",
    bad: "bg-red-50 border-red-200 text-red-900",
    warn: "bg-amber-50 border-amber-200 text-amber-900",
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-muted py-10">
        <div className="container max-w-3xl space-y-4">
          <h1 className="text-2xl font-extrabold">
            Verificação de comprovante
          </h1>
          <p className="text-sm text-muted-foreground">
            Código: <code className="font-mono font-semibold">{codigo}</code>
          </p>

          {isLoading && (
            <div className="h-32 bg-gray-200 rounded-xl animate-pulse" />
          )}
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 flex gap-3"
            >
              <ShieldX className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Comprovante não encontrado</p>
                <p className="text-sm">
                  {error.data?.code === "TOO_MANY_REQUESTS"
                    ? "Muitas consultas. Aguarde um minuto e tente de novo."
                    : "Confira o código digitado. Documentos sem registro neste sistema não são válidos."}
                </p>
              </div>
            </div>
          )}

          {data && banner && (
            <>
              <div
                role="status"
                className={`rounded-2xl border p-5 flex gap-3 ${tones[banner.tone]}`}
              >
                {banner.tone === "ok" ? (
                  <BadgeCheck className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-bold">{banner.title}</p>
                  <p className="text-sm">{banner.text}</p>
                </div>
              </div>

              {data.payload ? (
                <>
                  <section className="bg-white rounded-2xl border border-border p-5 shadow-sm">
                    <p className="text-lg font-bold">
                      {data.payload.student.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {[
                        data.payload.student.institution,
                        data.payload.student.course,
                        data.payload.student.semester
                          ? `${data.payload.student.semester}º semestre`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Emitido em{" "}
                      {new Date(data.issuedAt).toLocaleString("pt-BR")}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
                      {[
                        [
                          "Horas aprovadas",
                          formatMinutes(data.payload.totals.minutes),
                        ],
                        ["Projetos", String(data.payload.totals.projects)],
                        [
                          "Tarefas concluídas",
                          `${data.payload.totals.tasksCompleted}/${data.payload.totals.tasksAssigned}`,
                        ],
                        [
                          "Desde",
                          data.payload.totals.since
                            ? formatDateBr(data.payload.totals.since)
                            : "—",
                        ],
                      ].map(([l, v]) => (
                        <div key={l} className="rounded-xl bg-muted p-3">
                          <p className="text-xs text-muted-foreground">{l}</p>
                          <p className="font-extrabold text-lg">{v}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {data.payload.projects.map(p => (
                    <section
                      key={p.id}
                      className="bg-white rounded-2xl border border-border p-5 shadow-sm text-sm"
                    >
                      <h2 className="font-bold text-base">{p.title}</h2>
                      <p className="text-muted-foreground">
                        {p.thematicArea} · {p.role}
                        {p.advisor ? ` · Orientação: ${p.advisor}` : ""}
                      </p>
                      <p className="mt-2">
                        {formatDateBr(p.since)} a{" "}
                        {p.until ? formatDateBr(p.until) : "atual"} (
                        {p.daysParticipating} dias) ·{" "}
                        <strong>{formatMinutes(p.hours.minutes)}</strong> em{" "}
                        {p.hours.entries} registro(s) · tarefas{" "}
                        {p.tasks.completed}/{p.tasks.assigned}
                      </p>
                      {p.byMonth && p.byMonth.length > 0 && (
                        <p className="mt-1 text-muted-foreground">
                          Por mês:{" "}
                          {p.byMonth
                            .map(
                              m =>
                                `${formatMonthBr(m.month)} ${formatMinutes(m.minutes)}`
                            )
                            .join(" · ")}
                        </p>
                      )}
                      {p.entries.length > 0 && (
                        <details className="mt-3">
                          <summary className="cursor-pointer font-semibold text-brand-700">
                            Ver os {p.entries.length} registro(s) de horas
                          </summary>
                          <ul className="mt-2 divide-y divide-border">
                            {p.entries.map((e, i) => (
                              <li key={i} className="py-2">
                                <p>
                                  <strong>{formatDateBr(e.date)}</strong>
                                  {e.start && e.end
                                    ? ` · ${e.start}–${e.end}`
                                    : ""}{" "}
                                  · {formatMinutes(e.minutes)}
                                  {e.task ? ` · ${e.task}` : ""}
                                </p>
                                <p className="text-muted-foreground">
                                  {e.description}
                                </p>
                                {e.approvedBy && (
                                  <p className="text-xs text-muted-foreground">
                                    Aprovado por {e.approvedBy}
                                    {e.approvedOn
                                      ? ` em ${formatDateBr(e.approvedOn)}`
                                      : ""}
                                  </p>
                                )}
                                <EvidenceLink url={e.evidenceUrl} />
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </section>
                  ))}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  O conteúdo de comprovantes revogados não é exibido, para
                  proteger os dados pessoais de quem o emitiu.
                </p>
              )}

              <p className="text-xs text-muted-foreground break-all">
                SHA-256: <code>{data.hash}</code>
              </p>
            </>
          )}
          <Link href="/" className="text-sm text-brand-700 underline">
            Ir para o início
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
