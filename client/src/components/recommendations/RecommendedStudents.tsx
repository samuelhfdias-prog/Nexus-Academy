/** Alunos com perfil para um projeto (visível só ao responsável e admins). */
import { Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { HowWeScore, MatchScore } from "./MatchScore";

export function RecommendedStudents({ projectId }: { projectId: number }) {
  const { data, isLoading, error } =
    trpc.recommendations.studentsForProject.useQuery(
      { projectId },
      { retry: false }
    );
  if (error) return null;

  return (
    <section
      aria-labelledby="rec-alunos-title"
      className="bg-white rounded-2xl border border-border p-6"
    >
      <h2
        id="rec-alunos-title"
        className="font-bold text-foreground text-base flex items-center gap-2"
      >
        <Sparkles className="w-5 h-5 text-brand-700" aria-hidden="true" />
        Alunos com perfil para este projeto
      </h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4">
        Ordenados pela compatibilidade entre as competências pedidas e as
        declaradas. Convide quem fizer sentido; a decisão é sua.
      </p>
      {isLoading ? (
        <div className="h-20 skeleton rounded-xl" />
      ) : !data?.projectHasSkills ? (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          Informe as competências que o projeto procura (em Editar) para receber
          sugestões mais precisas.
        </p>
      ) : data.items.length === 0 ? (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          Nenhum aluno cadastrado tem as competências pedidas.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map(r => (
            <li
              key={r.student.id}
              className="rounded-xl border border-border p-4 flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1 min-w-0">
                <p className="font-bold text-foreground">
                  {r.student.name}
                  {r.student.requested && (
                    <span className="ml-2 text-xs font-semibold text-amber-800 bg-amber-100 rounded-full px-2 py-0.5">
                      pediu para entrar
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[
                    r.student.course,
                    r.student.semester
                      ? `${r.student.semester}º semestre`
                      : null,
                    `${r.student.activeProjects} projeto(s) ativo(s)`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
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
