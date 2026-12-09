/** Formato do instantâneo do relatório de participação (compartilhado servidor/PDF). */
export const REPORT_VERSION = 1;

export type ReportEntry = {
  date: string;
  minutes: number;
  description: string;
  task: string | null;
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
