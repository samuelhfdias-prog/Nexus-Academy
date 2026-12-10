/** Oferece um conteúdo gerado no navegador como arquivo para baixar. */
export function saveFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Data/hora do banco (UTC, "AAAA-MM-DD HH:MM:SS" ou ISO) no fuso local. */
export function formatDbDateTime(v: string | null | undefined) {
  if (!v) return "";
  const iso = v.includes("T") ? v : v.replace(" ", "T") + "Z";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
