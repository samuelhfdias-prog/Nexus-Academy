import { useState } from "react";
import { X } from "lucide-react";
import { DEMO_ACCOUNTS, DEMO_DEFAULT_PASSWORD } from "@shared/demo";

const DISMISS_KEY = "nexus-demo-banner-dismissed";

function wasDismissed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function DemoCredentials() {
  return (
    <p className="mt-1">
      Senha{" "}
      <code className="rounded bg-amber-200 px-1">{DEMO_DEFAULT_PASSWORD}</code>
      :{" "}
      {DEMO_ACCOUNTS.map((a, i) => (
        <span key={a.email}>
          {i > 0 && " · "}
          {a.label} <code className="rounded bg-amber-200 px-1">{a.email}</code>
        </span>
      ))}
    </p>
  );
}

/**
 * Aviso exibido apenas no build de demonstração (VITE_DEMO_MODE=1, ex.: Vercel),
 * em que o banco é temporário e é recriado periodicamente. Quando a senha
 * padrão está em uso, mostra as contas de teste. Fica fixo no rodapé (o
 * cabeçalho do site é fixo no topo) e pode ser fechado durante a sessão.
 */
export function DemoBanner() {
  const [hidden, setHidden] = useState(wasDismissed);
  if (import.meta.env.VITE_DEMO_MODE !== "1" || hidden) return null;
  const showCredentials = import.meta.env.VITE_DEMO_SHOW_CREDENTIALS === "1";
  return (
    <aside
      aria-label="Aviso: ambiente de demonstração"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-amber-300 bg-amber-100 py-2 pr-12 pl-4 text-center text-sm text-amber-950 shadow-lg"
    >
      <button
        type="button"
        onClick={() => {
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            /* sem storage: fecha só nesta página */
          }
          setHidden(true);
        }}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-2 hover:bg-amber-200"
        aria-label="Fechar aviso de demonstração"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      <p>
        <strong>Ambiente de demonstração:</strong>{" "}
        <span className="hidden sm:inline">
          qualquer visitante pode entrar como administrador e ver o que for
          cadastrado, e os dados são apagados sem aviso. Não use dados reais.
        </span>
        <span className="sm:hidden">
          dados visíveis a todos e temporários. Não use dados reais.
        </span>
      </p>
      {showCredentials && (
        <>
          {/* Celular: recolhido, para não ocupar um quarto da tela. */}
          <details className="sm:hidden mt-1">
            <summary className="cursor-pointer font-semibold underline">
              Ver contas de teste
            </summary>
            <DemoCredentials />
          </details>
          <div className="hidden sm:block">
            <DemoCredentials />
          </div>
        </>
      )}
    </aside>
  );
}
