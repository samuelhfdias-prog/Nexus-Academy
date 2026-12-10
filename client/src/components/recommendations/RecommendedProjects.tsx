/** Projetos recomendados para o aluno logado, com os motivos de cada sugestão. */
import { Link } from "wouter";
import { ArrowRight, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { HowWeScore, MatchScore } from "./MatchScore";

export function RecommendedProjects() {
  const { data, isLoading } = trpc.recommendations.projectsForMe.useQuery();

  return (
    <section
      aria-labelledby="rec-proj-title"
      className="bg-white rounded-2xl border border-border p-6"
    >
      <h2
        id="rec-proj-title"
        className="font-bold text-foreground text-base flex items-center gap-2"
      >
        <Sparkles className="w-5 h-5 text-brand-700" aria-hidden="true" />
        Projetos recomendados para você
      </h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4">
        Sugestões com base nas suas competências, no seu perfil e nas áreas em
        que já atuou.
      </p>

      {isLoading ? (
        <div className="h-24 skeleton rounded-xl" />
      ) : !data?.hasSkills ? (
        <div className="rounded-xl bg-muted p-4 text-sm">
          Cadastre suas competências para receber recomendações.{" "}
          <Link href="/perfil" className="font-bold text-brand-700 underline">
            Ir para o perfil
          </Link>
        </div>
      ) : data.items.length === 0 ? (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          Nenhum projeto aberto combina com o seu perfil agora. Novos projetos
          aparecem aqui assim que forem aprovados.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map(r => (
            <li
              key={r.project.id}
              className="rounded-xl border border-border p-4 flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1 min-w-0">
                <Link
                  href={`/projetos/${r.project.id}`}
                  className="font-bold text-foreground hover:text-brand-800 inline-flex items-center gap-1"
                >
                  {r.project.title}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <p className="text-xs text-muted-foreground">
                  {r.project.thematicArea}
                  {r.project.owner ? ` · ${r.project.owner}` : ""}
                  {r.project.vacancies != null
                    ? ` · ${r.project.vacancies} vaga(s)`
                    : ""}
                </p>
                <ul className="mt-2 space-y-0.5 text-sm text-muted-foreground list-disc pl-5">
                  {r.reasons.map(reason => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
              <MatchScore score={r.score} />
            </li>
          ))}
        </ul>
      )}
      <HowWeScore />
    </section>
  );
}
