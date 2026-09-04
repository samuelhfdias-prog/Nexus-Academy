import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import { trpc } from "@cliente/biblioteca/trpc";
import {
  ArrowRight,
  Gauge,
  GraduationCap,
  Lightbulb,
  Target,
  Users,
} from "lucide-react";
import { Link } from "wouter";

export default function Compatibilidade() {
  const { data, isLoading, error } = trpc.phase4.matches.useQuery();

  return (
    <AppLayout>
      <main className="min-h-screen bg-[#F9FAFB] pt-28 pb-16">
        <div className="container max-w-6xl">
          <section className="mb-8 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <div className="grid gap-5 lg:grid-cols-[1fr_260px] lg:items-center">
              <div>
                <p className="text-sm font-800 uppercase text-[#24B68E]">
                  Encontre seu lugar
                </p>
                <h1 className="mt-2 text-3xl font-900 text-[#1F2937]">
                  Projetos compatíveis com suas competências
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6B7280]">
                  O Nexus cruza as habilidades do seu perfil com as competências
                  pedidas pelos projetos ativos e mostra onde sua participação
                  faz mais sentido.
                </p>
              </div>
              <Link href="/perfil">
                <Button className="w-full rounded-xl bg-[#24B68E] font-900 text-white hover:bg-[#1E9A78]">
                  Atualizar competências
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </section>

          {isLoading && (
            <div className="grid gap-4 lg:grid-cols-2">
              {[1, 2, 3, 4].map(item => (
                <div key={item} className="h-64 rounded-2xl bg-white shadow-sm" />
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
              Não foi possível calcular as compatibilidades.
            </div>
          )}

          {!isLoading && !error && data?.length === 0 && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white py-16 text-center shadow-sm">
              <GraduationCap className="mx-auto h-12 w-12 text-[#9CA3AF]" />
              <p className="mt-3 text-base font-900 text-[#1F2937]">
                Cadastre competências para receber indicações melhores.
              </p>
              <p className="text-sm text-[#6B7280]">
                Quanto mais completo estiver seu perfil, mais preciso fica o
                matching.
              </p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {data?.map(match => (
              <article
                key={match.project.id}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <Badge className="rounded-full bg-[#F3F9F6] text-[#24B68E] hover:bg-[#F3F9F6]">
                      {match.project.thematicArea}
                    </Badge>
                    <h2 className="mt-3 line-clamp-2 text-xl font-900 text-[#1F2937]">
                      {match.project.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#6B7280]">
                      {match.project.description}
                    </p>
                  </div>
                  <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#F3F9F6]">
                    <span className="text-2xl font-900 text-[#24B68E]">
                      {match.score}%
                    </span>
                    <span className="text-[11px] font-800 text-[#6B7280]">
                      aderência
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5E7EB] p-3">
                    <Gauge className="h-4 w-4 text-[#24B68E]" />
                    <p className="mt-2 text-xs font-800 text-[#1F2937]">
                      {match.scoreLabel}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E7EB] p-3">
                    <Target className="h-4 w-4 text-[#24B68E]" />
                    <p className="mt-2 text-xs font-800 text-[#1F2937]">
                      {match.matchedSkills.length} competência{match.matchedSkills.length === 1 ? "" : "s"} em comum
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E7EB] p-3">
                    <Users className="h-4 w-4 text-[#24B68E]" />
                    <p className="mt-2 text-xs font-800 text-[#1F2937]">
                      {match.openSlots} vaga{match.openSlots === 1 ? "" : "s"} aberta{match.openSlots === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  {match.matchedSkills.length > 0 && (
                    <div>
                      <p className="text-xs font-900 uppercase text-[#24B68E]">
                        Você já contribui com
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {match.matchedSkills.map(skill => (
                          <span
                            key={skill.id}
                            className="rounded-full border border-[#24B68E]/20 bg-[#F3F9F6] px-3 py-1 text-xs font-800 text-[#24B68E]"
                          >
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {match.missingRequiredSkills.length > 0 && (
                    <div>
                      <p className="flex items-center gap-1 text-xs font-900 uppercase text-amber-700">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Pode desenvolver
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {match.missingRequiredSkills.map(skill => (
                          <span
                            key={skill.id}
                            className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-800 text-amber-700"
                          >
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-4">
                  <p className="text-xs text-[#6B7280]">
                    Orientação: {match.owner?.name ?? "não informada"}
                  </p>
                  <Link href={`/projetos/${match.project.id}`}>
                    <Button size="sm" className="rounded-xl bg-[#24B68E] font-800 text-white hover:bg-[#1E9A78]">
                      Ver projeto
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
