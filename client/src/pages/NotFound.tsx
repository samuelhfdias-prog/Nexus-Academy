import { Link } from "wouter";
import { ArrowLeft, Compass, FolderKanban } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";

export default function NotFound() {
  return (
    <AppLayout>
      <section className="flex-1 flex items-center justify-center bg-muted px-4 py-24">
        <div className="max-w-md text-center">
          <div
            className="mx-auto mb-6 w-16 h-16 rounded-2xl bg-brand-100 flex items-center justify-center"
            aria-hidden="true"
          >
            <Compass className="w-8 h-8 text-brand-700" />
          </div>
          <p className="text-sm font-bold text-brand-700 mb-2">Erro 404</p>
          <h1 className="text-3xl font-extrabold text-foreground mb-3">
            Página não encontrada
          </h1>
          <p className="text-muted-foreground mb-8">
            O endereço pode ter mudado ou o conteúdo foi removido. Confira o
            link ou siga por um dos caminhos abaixo.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-700 text-white font-bold text-sm hover:bg-brand-800"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Página
              inicial
            </Link>
            <Link
              href="/projetos"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-border bg-white text-foreground font-bold text-sm hover:bg-secondary"
            >
              <FolderKanban className="w-4 h-4" aria-hidden="true" /> Ver
              projetos
            </Link>
          </div>
        </div>
      </section>
    </AppLayout>
  );
}
