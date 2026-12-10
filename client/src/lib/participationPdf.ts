/**
 * Gera o PDF do relatório de participação NO NAVEGADOR (jsPDF + qrcode carregados
 * sob demanda: não pesam no pacote inicial). O conteúdo vem do instantâneo gravado
 * no servidor, então o PDF sempre coincide com o que a página pública /verificar mostra.
 *
 * v2: tabela com data, horário, duração, atividade, quem aprovou e comprovação;
 * resumo mensal por projeto; anexo com os links completos (para o papel).
 * Instantâneos v1 continuam gerando PDF (as colunas novas saem com "—").
 */
import {
  formatDateBr,
  formatMinutes,
  formatMonthBr,
  type ReportEntry,
  type ReportPayload,
} from "../../../shared/report";
import {
  BRAND,
  GRAY,
  INK,
  MARGIN,
  PAGE_W,
  newPdf,
  type Column,
} from "./pdfKit";

export type PdfInput = {
  code: string;
  payload: ReportPayload;
  payloadHash: string;
  issuedAt: string;
};

export function verificationUrl(code: string, hash: string) {
  return `${window.location.origin}/verificar/${code}?h=${hash.slice(0, 16)}`;
}

const safeUrl = (u: string | null | undefined) =>
  u && /^https?:\/\//i.test(u) ? u : null;

export async function downloadParticipationPdf(report: PdfInput) {
  const QRCode = await import("qrcode");
  const { payload, code, payloadHash, issuedAt } = report;
  const url = verificationUrl(code, payloadHash);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240 });

  const pdf = await newPdf();
  const { doc } = pdf;
  pdf.banner(
    "Relatório de Participação e Comprovações",
    "Nexus Academic · horas aprovadas, horários, atividades e evidências"
  );

  // Aluno
  const s = payload.student;
  pdf.text(s.name, 15, "bold", BRAND);
  pdf.y += 1;
  const meta = [
    s.institution,
    s.course,
    s.semester ? `${s.semester}º semestre` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (meta) pdf.text(meta, 10, "normal", GRAY);
  const f = payload.filters;
  pdf.text(
    f.from || f.to
      ? `Período filtrado: ${f.from ? formatDateBr(f.from) : "início"} a ${f.to ? formatDateBr(f.to) : "hoje"}`
      : "Período: todo o histórico",
    9,
    "normal",
    GRAY
  );
  pdf.text(
    `Emitido em ${new Date(issuedAt).toLocaleString("pt-BR")}`,
    9,
    "normal",
    GRAY
  );
  pdf.y += 4;

  // Totais
  const t = payload.totals;
  pdf.kpis([
    ["Horas aprovadas", formatMinutes(t.minutes)],
    ["Projetos", String(t.projects)],
    ["Tarefas concluídas", `${t.tasksCompleted}/${t.tasksAssigned}`],
    ["Registros com comprovação", `${t.withEvidence ?? 0}/${t.entries}`],
    ["Participa desde", t.since ? formatDateBr(t.since) : "—"],
  ]);
  pdf.text(
    "Só entram neste relatório horas APROVADAS pelo responsável de cada projeto. " +
      "Horas pendentes ou rejeitadas não são contadas.",
    8.5,
    "normal",
    GRAY
  );
  pdf.y += 3;

  // Links completos vão para um anexo numerado (no papel o link não é clicável).
  const evidence: { n: number; url: string; label: string }[] = [];
  const evidenceRef = (e: ReportEntry, project: string) => {
    const u = safeUrl(e.evidenceUrl);
    if (!u) return null;
    const n = evidence.length + 1;
    evidence.push({
      n,
      url: u,
      label: `${formatDateBr(e.date)} · ${project} · ${e.description}`,
    });
    return n;
  };

  for (const p of payload.projects) {
    pdf.ensure(40);
    pdf.rule();
    pdf.text(p.title, 12, "bold", BRAND);
    pdf.text(
      `${p.thematicArea} · Papel: ${p.role}${p.advisor ? ` · Orientação: ${p.advisor}` : ""}`,
      9,
      "normal",
      GRAY
    );
    pdf.text(
      `Participação: ${formatDateBr(p.since)} a ${p.until ? formatDateBr(p.until) : "atual"} (${p.daysParticipating} dias)`,
      9
    );
    pdf.text(
      `Horas aprovadas: ${formatMinutes(p.hours.minutes)} em ${p.hours.entries} registro(s) · Tarefas concluídas: ${p.tasks.completed} de ${p.tasks.assigned}`,
      9,
      "bold"
    );

    if (p.byMonth && p.byMonth.length) {
      pdf.y += 1;
      pdf.text(
        "Resumo mensal: " +
          p.byMonth
            .map(m => `${formatMonthBr(m.month)} ${formatMinutes(m.minutes)}`)
            .join(" · "),
        8.5
      );
    }

    if (p.tasks.completedTitles.length) {
      pdf.y += 1;
      pdf.text("Tarefas concluídas:", 9, "bold");
      p.tasks.completedTitles.forEach(title =>
        pdf.text(`• ${title}`, 9, "normal", INK, 2)
      );
    }

    if (p.entries.length) {
      pdf.y += 2;
      pdf.text("Registro de horas aprovadas", 9, "bold");
      pdf.y += 1;
      type Row = ReportEntry & { ref: number | null };
      const rows: Row[] = p.entries.map(e => ({
        ...e,
        ref: evidenceRef(e, p.title),
      }));
      const cols: Column<Row>[] = [
        { header: "Data", width: 18, value: r => formatDateBr(r.date) },
        {
          header: "Horário",
          width: 21,
          value: r => (r.start && r.end ? `${r.start}–${r.end}` : "—"),
        },
        {
          header: "Duração",
          width: 15,
          align: "right",
          value: r => formatMinutes(r.minutes),
          bold: true,
        },
        {
          header: "Atividade",
          width: 70,
          value: r => (r.task ? `${r.description} [${r.task}]` : r.description),
        },
        {
          header: "Aprovação",
          width: 32,
          value: r =>
            r.approvedBy
              ? `${r.approvedBy}${r.approvedOn ? ` em ${formatDateBr(r.approvedOn)}` : ""}`
              : "—",
        },
        {
          header: "Comprov.",
          width: 22,
          value: r => (r.ref ? `abrir [${r.ref}]` : "—"),
          link: r => safeUrl(r.evidenceUrl),
        },
      ];
      pdf.table(cols, rows);
      if (p.entriesTruncated)
        pdf.text(
          `(Lista limitada a ${p.entries.length} registros; o total de horas acima considera todos.)`,
          8,
          "normal",
          GRAY
        );
    }
    pdf.y += 3;
  }

  if (evidence.length) {
    pdf.heading("Anexo · links de comprovação");
    pdf.text(
      "Links informados pelo aluno e conferidos pelo responsável ao aprovar as horas. O conteúdo de cada link é de responsabilidade de quem o publicou.",
      8.5,
      "normal",
      GRAY
    );
    pdf.y += 1;
    for (const e of evidence) {
      pdf.ensure(10);
      pdf.text(`[${e.n}] ${e.label}`, 8.5, "bold");
      doc
        .setFont("helvetica", "normal")
        .setFontSize(8)
        .setTextColor(...BRAND);
      const lines = doc.splitTextToSize(
        e.url,
        PAGE_W - 2 * MARGIN - 4
      ) as string[];
      for (const l of lines) {
        pdf.ensure(4);
        doc.textWithLink(l, MARGIN + 4, pdf.y, { url: e.url });
        pdf.y += 3.6;
      }
      pdf.y += 1;
    }
  }

  // Verificação
  pdf.ensure(52);
  pdf.rule();
  const y = pdf.y;
  doc.addImage(qr, "PNG", MARGIN, y, 34, 34);
  const x = MARGIN + 40;
  doc
    .setFont("helvetica", "bold")
    .setFontSize(11)
    .setTextColor(...BRAND);
  doc.text("Verificação de autenticidade", x, y + 5);
  doc
    .setFont("helvetica", "normal")
    .setFontSize(9)
    .setTextColor(...INK);
  doc.text(
    doc.splitTextToSize(
      "Leia o QR Code ou acesse o endereço abaixo para conferir este documento no sistema. Só contam horas aprovadas pelo responsável do projeto; o documento pode ser revogado pelo emissor.",
      PAGE_W - x - MARGIN
    ) as string[],
    x,
    y + 11
  );
  doc.setFont("helvetica", "bold").setFontSize(10);
  doc.text(`Código: ${code}`, x, y + 24);
  doc.setFont("helvetica", "normal").setFontSize(8);
  doc.text(
    doc.splitTextToSize(`Endereço: ${url}`, PAGE_W - x - MARGIN) as string[],
    x,
    y + 28
  );
  doc
    .setFont("courier", "normal")
    .setFontSize(7.5)
    .setTextColor(...GRAY);
  doc.text(`SHA-256: ${payloadHash}`.match(/.{1,70}/g) ?? [], x, y + 36);
  pdf.y = y + 44;

  pdf.footer(`Código ${code} · verifique em ${window.location.host}/verificar`);
  doc.save(`relatorio-participacao-${code}.pdf`);
}
