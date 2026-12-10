/** Formato do instantâneo do relatório de participação (compartilhado servidor/PDF). */
/**
 * v1: horas, tarefas e período.
 * v2: cada registro traz horário (início/fim), link de comprovação e quem
 *     aprovou; o projeto traz o resumo mensal. Relatórios v1 continuam válidos.
 */
export const REPORT_VERSION = 2;

export type ReportEntry = {
  date: string;
  minutes: number;
  description: string;
  task: string | null;
  /** v2: HH:MM de início e fim (null se o registro não tem horário). */
  start?: string | null;
  end?: string | null;
  /** v2: link de comprovação informado pelo aluno. */
  evidenceUrl?: string | null;
  /** v2: quem aprovou e quando (AAAA-MM-DD). */
  approvedBy?: string | null;
  approvedOn?: string | null;
};

export type ReportProject = {
  id: number;
  title: string;
  thematicArea: string;
  status: string;
  advisor: string | null;
  role: string;
  /** AAAA-MM-DD: entrada no projeto. */
  since: string;
  /** AAAA-MM-DD ou null se o projeto segue em andamento. */
  until: string | null;
  daysParticipating: number;
  tasks: { assigned: number; completed: number; completedTitles: string[] };
  hours: {
    minutes: number;
    entries: number;
    firstDate: string | null;
    lastDate: string | null;
  };
  entries: ReportEntry[];
  entriesTruncated: boolean;
  /** v2: minutos aprovados por mês (AAAA-MM). */
  byMonth?: { month: string; minutes: number }[];
};

export type ReportPayload = {
  v: number;
  student: {
    name: string;
    institution: string | null;
    course: string | null;
    semester: number | null;
  };
  filters: { projectId: number | null; from: string | null; to: string | null };
  projects: ReportProject[];
  totals: {
    projects: number;
    minutes: number;
    entries: number;
    tasksAssigned: number;
    tasksCompleted: number;
    since: string | null;
    /** v2: registros com link de comprovação e com horário informado. */
    withEvidence?: number;
    withTime?: number;
  };
};

/** 125 → "2h05". */
export function formatMinutes(min: number): string {
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}

/** 2026-03-09 → 09/03/2026. */
export function formatDateBr(ymd: string): string {
  return ymd.split("-").reverse().join("/");
}

/** "14:05" → 845. */
export function hhmmToMinutes(v: string): number {
  return Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
}

/** Início + duração → fim ("14:00" + 90 → "15:30"). */
export function endTime(start: string, minutes: number): string {
  const t = hhmmToMinutes(start) + minutes;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** 2026-03 → mar/2026. */
export function formatMonthBr(ym: string): string {
  const names = [
    "jan",
    "fev",
    "mar",
    "abr",
    "mai",
    "jun",
    "jul",
    "ago",
    "set",
    "out",
    "nov",
    "dez",
  ];
  const [y, m] = ym.split("-");
  return `${names[Number(m) - 1] ?? m}/${y}`;
}
