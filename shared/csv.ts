/**
 * Geração de CSV segura para planilhas.
 *
 * Células que começam com = + - @ (ou tab/CR) são interpretadas como fórmula
 * pelo Excel/Sheets ("CSV injection"): o conteúdo vem de usuários, então é
 * prefixado com apóstrofo. O valor continua legível e a fórmula não executa.
 */
export function csvCell(value: string | number | null | undefined): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /[";\r\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Linhas separadas por ";" (padrão do Excel em pt-BR) e BOM para acentos. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return "﻿" + rows.map(r => r.map(csvCell).join(";")).join("\r\n");
}
