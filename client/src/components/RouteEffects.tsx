import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { setPageTitle } from "@/hooks/usePageTitle";

/** Títulos por rota (páginas com conteúdo dinâmico refinam via usePageTitle). */
const TITLES: [RegExp, string][] = [
  [/^\/$/, ""],
  [/^\/projetos\/novo$/, "Novo projeto"],
  [/^\/projetos\/\d+\/editar$/, "Editar projeto"],
  [/^\/projetos\/\d+$/, "Projeto"],
  [/^\/projetos$/, "Projetos"],
  [/^\/competencias$/, "Competências"],
  [/^\/sobre$/, "Sobre"],
  [/^\/login$/, "Entrar"],
  [/^\/registro$/, "Criar conta"],
  [/^\/esqueci-senha$/, "Esqueci minha senha"],
  [/^\/redefinir-senha$/, "Nova senha"],
  [/^\/dashboard$/, "Dashboard"],
  [/^\/perfil$/, "Meu perfil"],
  [/^\/minhas-propostas$/, "Minhas propostas"],
  [/^\/aprovacoes$/, "Aprovações"],
  [/^\/admin$/, "Administração"],
];

/**
 * Efeitos de navegação de um SPA que o navegador faria sozinho em páginas comuns:
 * título da aba, rolagem ao topo e foco no conteúdo principal (sem o foco, o
 * leitor de tela continua no link clicado e não percebe a troca de página).
 */
export function RouteEffects() {
  const [location] = useLocation();
  const first = useRef(true);

  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(location));
    setPageTitle(match ? match[1] : "Página não encontrada");

    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    const main = document.getElementById("conteudo");
    main?.focus({ preventScroll: true });
  }, [location]);

  return null;
}
