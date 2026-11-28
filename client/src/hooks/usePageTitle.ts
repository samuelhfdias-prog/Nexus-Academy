import { useEffect } from "react";

const SUFFIX = "Nexus Academic";

/** Define o título da aba ("Projetos · Nexus Academic"). Leitores de tela anunciam a troca de página por ele. */
export function setPageTitle(title?: string | null) {
  document.title = title
    ? `${title} · ${SUFFIX}`
    : `${SUFFIX} — Gestão de PD&I`;
}

export function usePageTitle(title?: string | null) {
  useEffect(() => {
    if (title) setPageTitle(title);
  }, [title]);
}
