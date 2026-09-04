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
  const { data, isLoading, error } = trpc.phase4.publicResearchers.useQuery({
    search: search || undefined,
  });

  return (
    <AppLayout>
      <main className="min-h-screen bg-[#F9FAFB] pt-28 pb-16">
        <div className="container max-w-6xl">
          <section className="mb-8 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <div className="grid gap-5 lg:grid-cols-[1fr_320px] lg:items-end">
              <div>
                <p className="text-sm font-800 uppercase text-[#24B68E]">
                  Perfil público
                </p>
                <h1 className="mt-2 text-3xl font-900 text-[#1F2937]">
                  Pesquisadores e orientadores
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6B7280]">
                  Conheça professores, linhas de pesquisa e projetos em andamento
                  antes de escolher onde participar.
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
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
                <div key={item} className="h-52 rounded-2xl bg-white shadow-sm" />
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
              Não foi possível carregar os pesquisadores.
            </div>
          )}

          {!isLoading && !error && data?.length === 0 && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white py-16 text-center shadow-sm">
              <UserRoundSearch className="mx-auto h-12 w-12 text-[#9CA3AF]" />
              <p className="mt-3 text-base font-800 text-[#1F2937]">
                Nenhum pesquisador encontrado.
              </p>
              <p className="text-sm text-[#6B7280]">
                Ajuste a busca ou volte mais tarde.
              </p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data?.map(({ user, projectCount }) => (
              <article
                key={user.id}
                className="flex min-h-[220px] flex-col rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm transition hover:border-[#24B68E]/40 hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  <Avatar className="h-14 w-14 border-2 border-[#24B68E]/20">
                    <AvatarFallback className="bg-[#24B68E] font-900 text-white">
                      {initials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 text-base font-900 text-[#1F2937]">
                      {user.name ?? "Pesquisador"}
                    </h2>
                    <p className="mt-1 text-xs font-700 uppercase text-[#24B68E]">
                      {user.role === "admin" ? "Coordenação" : "Professor"}
                    </p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-4 flex-1 text-sm leading-relaxed text-[#4B5563]">
                  {user.bio ||
                    "Perfil em construção com projetos, competências e linhas de pesquisa."}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-[#F3F4F6] pt-4">
                  <span className="inline-flex items-center gap-2 text-xs font-800 text-[#6B7280]">
                    <BookOpen className="h-4 w-4 text-[#24B68E]" />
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
