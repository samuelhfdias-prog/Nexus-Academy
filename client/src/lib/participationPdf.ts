/**
 * Gera o PDF do relatório de participação NO NAVEGADOR (jsPDF + qrcode carregados
 * sob demanda: não pesam no pacote inicial). O conteúdo vem do instantâneo gravado
 * no servidor, então o PDF sempre coincide com o que a página pública /verificar mostra.
 */
import {
  formatDateBr,
  formatMinutes,
  type ReportPayload,
} from "../../../shared/report";

export type PdfInput = {
  code: string;
  payload: ReportPayload;
  payloadHash: string;
  issuedAt: string;
};

const BRAND: [number, number, number] = [30, 64, 120];
const GRAY: [number, number, number] = [90, 90, 90];

export function verificationUrl(code: string, hash: string) {
  return `${window.location.origin}/verificar/${code}?h=${hash.slice(0, 16)}`;
}

export async function downloadParticipationPdf(report: PdfInput) {
  const [{ jsPDF }, QRCode] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const { payload, code, payloadHash, issuedAt } = report;
  const url = verificationUrl(code, payloadHash);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240 });

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 16;
  let y = 0;

  const footer = () => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc
        .setFont("helvetica", "normal")
        .setFontSize(8)
        .setTextColor(...GRAY);
      doc.text(
        `Código ${code} · verifique em ${window.location.host}/verificar · página ${i}/${n}`,
        W / 2,
        289,
        { align: "center" }
      );
    }
  };
  const ensure = (h: number) => {
    if (y + h > 280) {
      doc.addPage();
      y = M;
    }
  };
  const text = (
    s: string,
    size = 10,
    style: "normal" | "bold" = "normal",
    color: [number, number, number] = [30, 30, 30]
  ) => {
    doc
      .setFont("helvetica", style)
      .setFontSize(size)
      .setTextColor(...color);
    const lines = doc.splitTextToSize(s, W - 2 * M) as string[];
    for (const l of lines) {
      ensure(size * 0.45);
      doc.text(l, M, y);
      y += size * 0.45;
    }
  };

  // Cabeçalho
  doc.setFillColor(...BRAND).rect(0, 0, W, 30, "F");
  doc
    .setTextColor(255, 255, 255)
    .setFont("helvetica", "bold")
    .setFontSize(18)
    .text("Comprovante de Participação em Projetos", M, 14);
  doc
    .setFont("helvetica", "normal")
    .setFontSize(10)
    .text("Nexus Academic · horas de dedicação e atividades concluídas", M, 22);
  y = 42;

  // Aluno
  const s = payload.student;
  text(s.name, 15, "bold", BRAND);
  y += 1;
  const meta = [
    s.institution,
    s.course,
    s.semester ? `${s.semester}º semestre` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (meta) text(meta, 10, "normal", GRAY);
  const f = payload.filters;
  const period =
    f.from || f.to
      ? `Período filtrado: ${f.from ? formatDateBr(f.from) : "início"} a ${f.to ? formatDateBr(f.to) : "hoje"}`
      : "Período: todo o histórico";
  text(period, 9, "normal", GRAY);
  text(
    `Emitido em ${new Date(issuedAt).toLocaleString("pt-BR")}`,
    9,
    "normal",
    GRAY
  );
  y += 4;

  // Totais
  const t = payload.totals;
  doc.setFillColor(238, 243, 250).roundedRect(M, y, W - 2 * M, 20, 2, 2, "F");
  const cells: [string, string][] = [
    ["Horas aprovadas", formatMinutes(t.minutes)],
    ["Projetos", String(t.projects)],
    ["Tarefas concluídas", `${t.tasksCompleted}/${t.tasksAssigned}`],
    ["Participa desde", t.since ? formatDateBr(t.since) : "—"],
  ];
  cells.forEach(([label, value], i) => {
    const x = M + 4 + i * ((W - 2 * M - 8) / 4);
    doc
      .setFont("helvetica", "bold")
      .setFontSize(13)
      .setTextColor(...BRAND);
    doc.text(value, x, y + 9);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(...GRAY);
    doc.text(label, x, y + 15);
  });
  y += 28;

  // Projetos
  for (const p of payload.projects) {
    ensure(40);
    doc
      .setDrawColor(...BRAND)
      .setLineWidth(0.4)
      .line(M, y, W - M, y);
    y += 6;
    text(p.title, 12, "bold", BRAND);
    text(
      `${p.thematicArea} · Papel: ${p.role}${p.advisor ? ` · Orientação: ${p.advisor}` : ""}`,
      9,
      "normal",
      GRAY
    );
    text(
      `Participação: ${formatDateBr(p.since)} a ${p.until ? formatDateBr(p.until) : "atual"} (${p.daysParticipating} dias)`,
      9
    );
    text(
      `Horas aprovadas: ${formatMinutes(p.hours.minutes)} em ${p.hours.entries} registro(s) · Tarefas concluídas: ${p.tasks.completed} de ${p.tasks.assigned}`,
      9,
      "bold"
    );
    if (p.tasks.completedTitles.length) {
      y += 1;
      text("Tarefas concluídas:", 9, "bold");
      p.tasks.completedTitles.forEach(title => text(`• ${title}`, 9));
    }
    if (p.entries.length) {
      y += 2;
      text("Registro de horas", 9, "bold");
      for (const e of p.entries) {
        const line = `${formatDateBr(e.date)}  ${formatMinutes(e.minutes).padStart(5)}  ${e.description}${e.task ? ` [${e.task}]` : ""}`;
        text(line, 8.5);
      }
      if (p.entriesTruncated)
        text(
          `(Lista limitada a ${p.entries.length} registros; o total de horas acima considera todos.)`,
          8,
          "normal",
          GRAY
        );
    }
    y += 5;
  }

  // Verificação
  ensure(52);
  doc.setDrawColor(...BRAND).line(M, y, W - M, y);
  y += 6;
  doc.addImage(qr, "PNG", M, y, 34, 34);
  const x = M + 40;
  doc
    .setFont("helvetica", "bold")
    .setFontSize(11)
    .setTextColor(...BRAND);
  doc.text("Verificação de autenticidade", x, y + 5);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(30, 30, 30);
  const msg = doc.splitTextToSize(
    "Leia o QR Code ou acesse o endereço abaixo para conferir este documento no sistema. Só contam horas aprovadas pelo responsável do projeto; o documento pode ser revogado pelo emissor.",
    W - x - M
  ) as string[];
  doc.text(msg, x, y + 11);
  doc.setFont("helvetica", "bold").setFontSize(10);
  doc.text(`Código: ${code}`, x, y + 24);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(30, 30, 30);
  doc.text(
    doc.splitTextToSize(`Endereço: ${url}`, W - x - M) as string[],
    x,
    y + 28
  );
  doc
    .setFont("courier", "normal")
    .setFontSize(7.5)
    .setTextColor(...GRAY);
  doc.text(`SHA-256: ${payloadHash}`.match(/.{1,70}/g) ?? [], x, y + 36);

  footer();
  doc.save(`comprovante-participacao-${code}.pdf`);
}
