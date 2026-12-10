/**
 * Link de comprovação (horas ou gasto). Só renderiza http(s): mesmo que algo
 * passe pelas validações do servidor e do banco, nada de javascript: na tela.
 */
import { ExternalLink } from "lucide-react";

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function EvidenceLink({
  url,
  label = "Comprovação",
  className = "",
}: {
  url: string | null | undefined;
  label?: string;
  className?: string;
}) {
  if (!isSafeHttpUrl(url)) return null;
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    /* já validado acima */
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={`inline-flex items-center gap-1 text-xs font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800 ${className}`}
    >
      <ExternalLink className="w-3 h-3" aria-hidden="true" />
      {label}
      <span className="sr-only"> (abre em nova aba, {host})</span>
      <span className="text-muted-foreground font-normal" aria-hidden="true">
        · {host}
      </span>
    </a>
  );
}
