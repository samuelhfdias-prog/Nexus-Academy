/**
 * Utilitários comuns aos PDFs (comprovante do aluno e relatório financeiro):
 * cursor vertical com quebra de página, texto com quebra de linha, tabelas
 * com cabeçalho repetido e rodapé numerado. jsPDF é carregado sob demanda.
 */
import type { jsPDF as JsPdf } from "jspdf";

export type Rgb = [number, number, number];
export const BRAND: Rgb = [30, 64, 120];
export const GRAY: Rgb = [90, 90, 90];
export const INK: Rgb = [30, 30, 30];
export const LIGHT: Rgb = [238, 243, 250];

export const PAGE_W = 210;
export const MARGIN = 16;
const BOTTOM = 280;

export type Column<T> = {
  header: string;
  width: number;
  align?: "left" | "right";
  value: (row: T) => string;
  /** Se devolver uma URL, o texto da célula vira link clicável. */
  link?: (row: T) => string | null;
  bold?: boolean;
};

export class PdfWriter {
  y = 0;
  constructor(public doc: JsPdf) {}

  ensure(h: number) {
    if (this.y + h > BOTTOM) {
      this.doc.addPage();
      this.y = MARGIN;
      return true;
    }
    return false;
  }

  text(
    s: string,
    size = 10,
    style: "normal" | "bold" = "normal",
    color: Rgb = INK,
    indent = 0
  ) {
    const { doc } = this;
    doc
      .setFont("helvetica", style)
      .setFontSize(size)
      .setTextColor(...color);
    const lines = doc.splitTextToSize(
      s,
      PAGE_W - 2 * MARGIN - indent
    ) as string[];
    for (const l of lines) {
      this.ensure(size * 0.45);
      doc.text(l, MARGIN + indent, this.y);
      this.y += size * 0.45;
    }
  }

  heading(s: string) {
    this.ensure(14);
    this.y += 4;
    this.text(s, 11, "bold", BRAND);
    this.y += 1;
  }

  rule(color: Rgb = BRAND) {
    this.ensure(4);
    this.doc
      .setDrawColor(...color)
      .setLineWidth(0.3)
      .line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
    this.y += 5;
  }

  /** Faixa de cabeçalho da primeira página. */
  banner(title: string, subtitle: string) {
    const { doc } = this;
    doc.setFillColor(...BRAND).rect(0, 0, PAGE_W, 30, "F");
    doc
      .setTextColor(255, 255, 255)
      .setFont("helvetica", "bold")
      .setFontSize(17)
      .text(title, MARGIN, 14);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(10)
      .text(subtitle, MARGIN, 22);
    this.y = 42;
  }

  /** Caixas de números-chave lado a lado. */
  kpis(cells: [string, string][]) {
    const { doc } = this;
    this.ensure(24);
    const w = PAGE_W - 2 * MARGIN;
    doc.setFillColor(...LIGHT).roundedRect(MARGIN, this.y, w, 20, 2, 2, "F");
    const step = (w - 8) / cells.length;
    cells.forEach(([label, value], i) => {
      const x = MARGIN + 4 + i * step;
      doc
        .setFont("helvetica", "bold")
        .setFontSize(cells.length > 4 ? 11 : 13)
        .setTextColor(...BRAND);
      doc.text(value, x, this.y + 9);
      doc
        .setFont("helvetica", "normal")
        .setFontSize(7.5)
        .setTextColor(...GRAY);
      doc.text(
        doc.splitTextToSize(label, step - 2) as string[],
        x,
        this.y + 14
      );
    });
    this.y += 26;
  }

  /** Tabela com quebra de linha nas células e cabeçalho repetido a cada página. */
  table<T>(columns: Column<T>[], rows: T[], size = 8) {
    const { doc } = this;
    const lineH = size * 0.42;
    const pad = 1.4;
    const header = () => {
      doc.setFillColor(...BRAND);
      doc.rect(MARGIN, this.y, PAGE_W - 2 * MARGIN, lineH + 2 * pad, "F");
      doc
        .setFont("helvetica", "bold")
        .setFontSize(size)
        .setTextColor(255, 255, 255);
      let x = MARGIN;
      for (const c of columns) {
        const tx = c.align === "right" ? x + c.width - pad : x + pad;
        doc.text(c.header, tx, this.y + pad + lineH * 0.8, {
          align: c.align === "right" ? "right" : "left",
        });
        x += c.width;
      }
      this.y += lineH + 2 * pad;
    };
    this.ensure(lineH * 3 + 4 * pad);
    header();
    rows.forEach((row, i) => {
      const cells = columns.map(
        c =>
          doc
            .setFont("helvetica", c.bold ? "bold" : "normal")
            .setFontSize(size)
            .splitTextToSize(c.value(row) || "—", c.width - 2 * pad) as string[]
      );
      const h = Math.max(...cells.map(c => c.length)) * lineH + 2 * pad;
      if (this.ensure(h)) header();
      if (i % 2 === 1) {
        doc.setFillColor(247, 249, 252);
        doc.rect(MARGIN, this.y, PAGE_W - 2 * MARGIN, h, "F");
      }
      let x = MARGIN;
      columns.forEach((c, ci) => {
        const url = c.link?.(row) ?? null;
        doc
          .setFont("helvetica", c.bold ? "bold" : "normal")
          .setFontSize(size)
          .setTextColor(...(url ? BRAND : INK));
        cells[ci].forEach((line, li) => {
          const ty = this.y + pad + lineH * (li + 0.8);
          const tx = c.align === "right" ? x + c.width - pad : x + pad;
          if (url) doc.textWithLink(line, tx, ty, { url });
          else
            doc.text(line, tx, ty, {
              align: c.align === "right" ? "right" : "left",
            });
        });
        x += c.width;
      });
      this.y += h;
    });
    doc.setDrawColor(210, 214, 220).setLineWidth(0.2);
    doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
    this.y += 4;
  }

  /** Rodapé em todas as páginas: "texto · página i/n". */
  footer(text: string) {
    const { doc } = this;
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc
        .setFont("helvetica", "normal")
        .setFontSize(8)
        .setTextColor(...GRAY);
      doc.text(`${text} · página ${i}/${n}`, PAGE_W / 2, 289, {
        align: "center",
      });
    }
  }
}

export async function newPdf() {
  const { jsPDF } = await import("jspdf");
  return new PdfWriter(new jsPDF({ unit: "mm", format: "a4" }));
}
