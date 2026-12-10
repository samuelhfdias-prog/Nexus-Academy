/**
 * Relatório financeiro completo do projeto em PDF (gerado no navegador).
 * Seções: identificação, números-chave, execução orçamentária, categorias,
 * evolução mensal com acumulado, lançamentos com documento e comprovante,
 * conformidade documental, contrapartida em horas e campos de assinatura.
 */
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import {
  formatDateBr,
  formatMinutes,
  formatMonthBr,
} from "../../../shared/report";
import { CATEGORY_LABELS, formatBRL } from "./format";
import {
  BRAND,
  GRAY,
  INK,
  LIGHT,
  MARGIN,
  PAGE_W,
  newPdf,
  type Column,
} from "./pdfKit";

export type FinanceReport = inferRouterOutputs<AppRouter>["finance"]["report"];

const STATUS: Record<string, string> = {
  ativo: "Ativo",
  concluido: "Concluído",
  em_pausa: "Em pausa",
};

const pct = (part: number, whole: number | null) =>
  whole && whole > 0
    ? `${((part / whole) * 100).toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`
    : "—";

/** Inclui os meses sem gasto entre o primeiro e o último (com R$ 0,00). */
function fillMonths(list: { month: string; totalCents: number }[]) {
  if (!list.length) return list;
  const byKey = new Map(list.map(m => [m.month, m.totalCents]));
  const sorted = Array.from(byKey.keys()).sort();
  let [y, mo] = sorted[0].split("-").map(Number);
  const last = sorted[sorted.length - 1];
  const out: { month: string; totalCents: number }[] = [];
  for (let guard = 0; guard < 240; guard++) {
    const key = `${y}-${String(mo).padStart(2, "0")}`;
    out.push({ month: key, totalCents: byKey.get(key) ?? 0 });
    if (key >= last) break;
    mo++;
    if (mo > 12) {
      mo = 1;
      y++;
    }
  }
  return out;
}

const safeUrl = (u: string | null | undefined) =>
  u && /^https?:\/\//i.test(u) ? u : null;

export async function downloadFinancePdf(r: FinanceReport) {
  const pdf = await newPdf();
  const { doc } = pdf;
  const issued = new Date(r.generatedAt);
  pdf.banner(
    "Relatório Financeiro do Projeto",
    "Nexus Academic · orçamento, execução, lançamentos e comprovantes"
  );

  // 1. Identificação
  pdf.text(r.project.title, 14, "bold", BRAND);
  pdf.y += 1;
  pdf.text(
    `${r.project.thematicArea} · Situação: ${STATUS[r.project.status] ?? r.project.status}`,
    9.5,
    "normal",
    GRAY
  );
  pdf.text(
    `Vigência: ${formatDateBr(r.project.startDate.slice(0, 10))} a ${r.project.endDate ? formatDateBr(r.project.endDate.slice(0, 10)) : "em andamento"}` +
      (r.project.owner ? ` · Responsável: ${r.project.owner}` : ""),
    9.5,
    "normal",
    GRAY
  );
  pdf.text(
    `Emitido por ${r.generatedBy} em ${issued.toLocaleString("pt-BR")}`,
    9,
    "normal",
    GRAY
  );
  pdf.y += 4;

  // 2. Números-chave
  const over = r.remainingCents !== null && r.remainingCents < 0;
  pdf.kpis([
    [
      "Orçamento previsto",
      r.budgetCents === null ? "—" : formatBRL(r.budgetCents),
    ],
    ["Executado", formatBRL(r.spentCents)],
    [
      over ? "Acima do orçamento" : "Saldo",
      r.remainingCents === null ? "—" : formatBRL(Math.abs(r.remainingCents)),
    ],
    ["Execução", pct(r.spentCents, r.budgetCents)],
    ["Lançamentos", String(r.expenseCount)],
  ]);

  // 3. Barra de execução
  if (r.budgetCents) {
    pdf.ensure(12);
    const w = PAGE_W - 2 * MARGIN;
    const ratio = Math.min(1, r.spentCents / r.budgetCents);
    doc.setFillColor(...LIGHT).roundedRect(MARGIN, pdf.y, w, 4, 2, 2, "F");
    doc
      .setFillColor(
        ...((over ? [185, 28, 28] : BRAND) as [number, number, number])
      )
      .roundedRect(MARGIN, pdf.y, Math.max(2, w * ratio), 4, 2, 2, "F");
    pdf.y += 8;
    if (over)
      pdf.text(
        `Atenção: os gastos superam o orçamento previsto em ${formatBRL(-r.remainingCents!)}.`,
        9,
        "bold",
        [185, 28, 28]
      );
  } else {
    pdf.text(
      "Orçamento previsto não definido: percentuais de execução não se aplicam.",
      9,
      "normal",
      GRAY
    );
  }

  // 4. Por categoria
  if (r.byCategory.length) {
    pdf.heading("Execução por categoria");
    const total = Math.max(1, r.spentCents);
    pdf.table(
      [
        {
          header: "Categoria",
          width: 62,
          value: c => CATEGORY_LABELS[c.category] ?? c.category,
        },
        {
          header: "Lançamentos",
          width: 26,
          align: "right",
          value: c => String(c.count),
        },
        {
          header: "Valor",
          width: 34,
          align: "right",
          value: c => formatBRL(c.totalCents),
          bold: true,
        },
        {
          header: "% do executado",
          width: 28,
          align: "right",
          value: c => pct(c.totalCents, total),
        },
        {
          header: "% do orçamento",
          width: 28,
          align: "right",
          value: c => pct(c.totalCents, r.budgetCents),
        },
      ] satisfies Column<FinanceReport["byCategory"][number]>[],
      r.byCategory,
      8.5
    );
  }

  // 5. Evolução mensal
  if (r.byMonth.length) {
    pdf.heading("Evolução mensal");
    let acc = 0;
    const rows = fillMonths(r.byMonth).map(m => ({
      ...m,
      acc: (acc += m.totalCents),
    }));
    pdf.table(
      [
        { header: "Mês", width: 40, value: m => formatMonthBr(m.month) },
        {
          header: "Gasto no mês",
          width: 46,
          align: "right",
          value: m => formatBRL(m.totalCents),
        },
        {
          header: "Acumulado",
          width: 46,
          align: "right",
          value: m => formatBRL(m.acc),
          bold: true,
        },
        {
          header: "% do orçamento (acum.)",
          width: 46,
          align: "right",
          value: m => pct(m.acc, r.budgetCents),
        },
      ],
      rows,
      8.5
    );
  }

  // 6. Lançamentos
  pdf.heading("Lançamentos detalhados");
  if (r.expenses.length === 0)
    pdf.text("Nenhum gasto lançado.", 9, "normal", GRAY);
  else {
    type Row = FinanceReport["expenses"][number];
    pdf.table<Row>(
      [
        { header: "Data", width: 18, value: x => formatDateBr(x.spentOn) },
        {
          header: "Categoria",
          width: 27,
          value: x => CATEGORY_LABELS[x.category] ?? x.category,
        },
        {
          header: "Descrição / fornecedor",
          width: 58,
          value: x =>
            [
              x.description,
              x.supplier ? `(${x.supplier})` : null,
              x.notes ? `Obs.: ${x.notes}` : null,
            ]
              .filter(Boolean)
              .join(" "),
        },
        { header: "Documento", width: 24, value: x => x.documentNumber ?? "—" },
        {
          header: "Comprov.",
          width: 20,
          value: x => (safeUrl(x.receiptUrl) ? "abrir" : "—"),
          link: x => safeUrl(x.receiptUrl),
        },
        {
          header: "Valor",
          width: 31,
          align: "right",
          value: x => formatBRL(x.amountCents),
          bold: true,
        },
      ],
      r.expenses,
      8
    );
    pdf.ensure(8);
    doc
      .setFont("helvetica", "bold")
      .setFontSize(10)
      .setTextColor(...INK);
    doc.text(
      `Total executado: ${formatBRL(r.spentCents)}`,
      PAGE_W - MARGIN,
      pdf.y,
      {
        align: "right",
      }
    );
    pdf.y += 6;
    if (r.truncated)
      pdf.text(
        "Lista limitada a 5.000 lançamentos; os totais acima consideram todos.",
        8,
        "normal",
        GRAY
      );
  }

  // 7. Conformidade documental
  pdf.heading("Conformidade documental");
  const withDoc = r.expenses.filter(x => x.documentNumber).length;
  const withLink = r.expenses.filter(x => safeUrl(x.receiptUrl)).length;
  const missing = r.expenses.filter(
    x => !x.documentNumber && !safeUrl(x.receiptUrl)
  );
  pdf.text(
    `${withDoc} de ${r.expenses.length} lançamento(s) com nº de documento fiscal · ` +
      `${withLink} com comprovante digitalizado · ${missing.length} sem nenhuma comprovação.`,
    9
  );
  if (missing.length) {
    pdf.y += 1;
    pdf.text(
      "Pendências (providenciar nota fiscal ou recibo):",
      9,
      "bold",
      [146, 64, 14]
    );
    for (const x of missing.slice(0, 50))
      pdf.text(
        `• ${formatDateBr(x.spentOn)} · ${x.description} · ${formatBRL(x.amountCents)}`,
        8.5,
        "normal",
        INK,
        2
      );
    if (missing.length > 50)
      pdf.text(`… e mais ${missing.length - 50}.`, 8.5, "normal", GRAY, 2);
  }

  // 8. Contrapartida em horas
  pdf.heading("Contrapartida em horas de dedicação (aprovadas)");
  if (r.hours.length === 0)
    pdf.text("Nenhuma hora aprovada até o momento.", 9, "normal", GRAY);
  else {
    pdf.table(
      [
        { header: "Participante", width: 98, value: h => h.name },
        {
          header: "Registros",
          width: 30,
          align: "right",
          value: h => String(h.entries),
        },
        {
          header: "Horas aprovadas",
          width: 50,
          align: "right",
          value: h => formatMinutes(h.minutes),
          bold: true,
        },
      ],
      r.hours,
      8.5
    );
    pdf.text(
      `Total: ${formatMinutes(r.hours.reduce((a, h) => a + h.minutes, 0))} aprovadas pelo responsável do projeto.`,
      9,
      "bold"
    );
  }

  // 9. Assinaturas
  pdf.ensure(40);
  pdf.y += 14;
  const half = (PAGE_W - 2 * MARGIN - 12) / 2;
  doc.setDrawColor(...GRAY).setLineWidth(0.3);
  doc.line(MARGIN, pdf.y, MARGIN + half, pdf.y);
  doc.line(MARGIN + half + 12, pdf.y, PAGE_W - MARGIN, pdf.y);
  doc
    .setFont("helvetica", "normal")
    .setFontSize(8.5)
    .setTextColor(...INK);
  doc.text(
    `Responsável pelo projeto${r.project.owner ? ` · ${r.project.owner}` : ""}`,
    MARGIN,
    pdf.y + 5
  );
  doc.text("Coordenação / setor financeiro", MARGIN + half + 12, pdf.y + 5);
  pdf.y += 12;
  pdf.text(
    "Documento gerado pelo Nexus Academic a partir dos lançamentos registrados. Valores em reais (R$).",
    8,
    "normal",
    GRAY
  );

  pdf.footer(
    `Relatório financeiro · ${r.project.title.slice(0, 60)} · ${issued.toLocaleDateString("pt-BR")}`
  );
  doc.save(
    `relatorio-financeiro-projeto-${r.project.id}-${issued.toISOString().slice(0, 10)}.pdf`
  );
}
