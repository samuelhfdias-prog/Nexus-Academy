import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Converte datas vindas do banco em Date.
 * O SQLite grava CURRENT_TIMESTAMP como "AAAA-MM-DD HH:MM:SS" em UTC, SEM o
 * sufixo "Z"; `new Date()` interpretaria isso como horário local (3 h de erro
 * no Brasil). Datas ISO completas ou só "AAAA-MM-DD" passam como estão.
 */
export function parseDbDate(
  value: string | number | Date | null | undefined
): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date || typeof value === "number")
    return new Date(value);
  const sqliteUtc = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  return new Date(
    sqliteUtc.test(value) ? `${value.replace(" ", "T")}Z` : value
  );
}

/** "há 5 minutos", "há 2 dias" — para listas como notificações. */
export function timeAgo(value: Parameters<typeof parseDbDate>[0]): string {
  const date = parseDbDate(value);
  if (!date || Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, secs] of units) {
    if (Math.abs(seconds) >= secs)
      return rtf.format(Math.round(seconds / secs), unit);
  }
  return "agora há pouco";
}
