import { Button } from "@cliente/componentes/ui/button";
import { ShieldCheck, X } from "lucide-react";
import React from "react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

const CONSENT_KEY = "nexus-academic-consentimento-dados";

export function ConsentimentoDados() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(localStorage.getItem(CONSENT_KEY) !== "aceito");
  }, []);

  if (!visible) return null;

  const aceitar = () => {
    localStorage.setItem(CONSENT_KEY, "aceito");
    setVisible(false);
  };

  return (
    <aside
      className="fixed bottom-4 left-4 right-4 z-50 rounded-2xl border border-border bg-card p-4 shadow-lg md:left-auto md:max-w-md"
      aria-label="Aviso de privacidade"
    >
      <div className="flex items-start gap-3">
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-900 text-foreground">Privacidade no piloto</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Usamos dados acadêmicos apenas para login, participação em projetos,
            comunicação e gestão do fluxo de PD&I.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" className="rounded-xl font-900" onClick={aceitar}>
              Entendi
            </Button>
            <Link
              href="/privacidade"
              className="rounded-xl px-3 py-2 text-sm font-800 text-primary hover:bg-secondary"
            >
              Ver política
            </Link>
          </div>
        </div>
        <button
          type="button"
          className="rounded-full p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          onClick={aceitar}
          aria-label="Fechar aviso de privacidade"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

export { CONSENT_KEY };
