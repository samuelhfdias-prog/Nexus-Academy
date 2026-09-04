import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Avatar, AvatarFallback } from "@cliente/componentes/ui/avatar";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { trpc } from "@cliente/biblioteca/trpc";
import { ArrowRight, BookOpen, Search, UserRoundSearch } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

function initials(name: string | null | undefined) {
  return name?.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase() ?? "NA";
}

export default function Pesquisadores() {
  const [search, setSearch] = useState("");
  const { data, isLoading, error, refetch } = trpc.phase4.publicResearchers.useQuery({
    search: search || undefined,
  });

  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <div className="container max-w-6xl">
          <section className="mb-8 rounded-2xl border border-border bg-white p-6 shadow-sm">
            <div className="grid gap-5 lg:grid-cols-[1fr_320px] lg:items-end">
              <div>
                <p className="text-sm font-800 uppercase text-primary">
                  Perfil público
                </p>
                <h1 className="mt-2 text-3xl font-900 text-foreground">
                  Pesquisadores e orientadores
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  Conheça professores, linhas de pesquisa e projetos em andamento
                  antes de escolher onde participar.
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por nome, área ou bio"
                  className="rounded-xl pl-10"
                />
              </div>
            </div>
          </section>

          {isLoading && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map(item => (
                <div key={item} className="h-52 animate-pulse rounded-2xl bg-white shadow-sm" />
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
              <p className="font-800">Não foi possível carregar os pesquisadores.</p>
              <p className="mt-1">Verifique sua conexão e tente atualizar a lista.</p>
              <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetch()}>
                Tentar novamente
              </Button>
            </div>
          )}

          {!isLoading && !error && data?.length === 0 && (
            <div className="rounded-2xl border border-border bg-white py-16 text-center shadow-sm">
              <UserRoundSearch className="mx-auto h-12 w-12 text-muted-foreground/70" />
              <p className="mt-3 text-base font-800 text-foreground">
                Nenhum pesquisador encontrado.
              </p>
              <p className="text-sm text-muted-foreground">
                Ajuste a busca ou volte mais tarde.
              </p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data?.map(({ user, projectCount }) => (
              <article
                key={user.id}
                className="flex min-h-[220px] flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  <Avatar className="h-14 w-14 border-2 border-primary/20">
                    <AvatarFallback className="bg-primary font-900 text-white">
                      {initials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 text-base font-900 text-foreground">
                      {user.name ?? "Pesquisador"}
                    </h2>
                    <p className="mt-1 text-xs font-700 uppercase text-primary">
                      {user.role === "admin" ? "Coordenação" : "Professor"}
                    </p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-4 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {user.bio ||
                    "Perfil em construção com projetos, competências e linhas de pesquisa."}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <span className="inline-flex items-center gap-2 text-xs font-800 text-muted-foreground">
                    <BookOpen className="h-4 w-4 text-primary" />
                    {projectCount} projeto{projectCount === 1 ? "" : "s"}
                  </span>
                  <Link href={`/pesquisadores/${user.id}`}>
                    <Button size="sm" variant="outline" className="rounded-xl">
                      Ver perfil
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
