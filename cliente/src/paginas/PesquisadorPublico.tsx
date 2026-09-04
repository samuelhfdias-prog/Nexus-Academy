import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Avatar, AvatarFallback } from "@cliente/componentes/ui/avatar";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import { StatusBadge } from "@cliente/componentes/ui/StatusBadge";
import { trpc } from "@cliente/biblioteca/trpc";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Link2,
  Microscope,
} from "lucide-react";
import { Link, useParams } from "wouter";

function initials(name: string | null | undefined) {
  return name?.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase() ?? "NA";
}

export default function PesquisadorPublico() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id ?? 0);
  const { data, isLoading, error } = trpc.phase4.publicResearcher.useQuery(
    { id },
    { enabled: id > 0 }
  );

  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <div className="container max-w-5xl">
          <Link
            href="/pesquisadores"
            className="mb-6 inline-flex items-center gap-2 text-sm font-800 text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar aos pesquisadores
          </Link>

          {isLoading && <div className="h-80 rounded-2xl bg-white shadow-sm" />}

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-sm text-red-700">
              Não foi possível carregar este perfil público.
            </div>
          )}

          {data && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-6 md:flex-row md:items-start">
                  <Avatar className="h-24 w-24 border-4 border-primary/20">
                    <AvatarFallback className="bg-primary text-2xl font-900 text-white">
                      {initials(data.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <Badge className="rounded-full bg-secondary text-primary hover:bg-secondary">
                      {data.user.role === "admin" ? "Coordenação" : "Professor pesquisador"}
                    </Badge>
                    <h1 className="mt-3 text-3xl font-900 text-foreground">
                      {data.user.name ?? "Pesquisador"}
                    </h1>
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                      {data.user.bio ||
                        "Perfil público em construção para apresentação das linhas de pesquisa e projetos orientados."}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {data.user.institution && (
                        <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-800 text-muted-foreground">
                          <GraduationCap className="h-3.5 w-3.5 text-primary" />
                          {data.user.institution}
                        </span>
                      )}
                      {data.user.orcid && (
                        <a
                          href={`https://orcid.org/${data.user.orcid}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-800 text-muted-foreground hover:text-primary"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          ORCID
                        </a>
                      )}
                      {data.user.lattesUrl && (
                        <a
                          href={data.user.lattesUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-800 text-muted-foreground hover:text-primary"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Lattes
                        </a>
                      )}
                      {data.user.researchGateUrl && (
                        <a
                          href={data.user.researchGateUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-800 text-muted-foreground hover:text-primary"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          ResearchGate
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
                <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                  <h2 className="flex items-center gap-2 text-base font-900 text-foreground">
                    <Microscope className="h-5 w-5 text-primary" />
                    Competências
                  </h2>
                  {data.skills.length === 0 ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Nenhuma competência pública registrada.
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {data.skills.map(({ skill, userSkill }) => (
                        <span
                          key={skill.id}
                          className="rounded-full border border-primary/20 bg-secondary px-3 py-1 text-xs font-800 text-primary"
                        >
                          {skill.name} · {userSkill.level}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                  <h2 className="flex items-center gap-2 text-base font-900 text-foreground">
                    <BookOpen className="h-5 w-5 text-primary" />
                    Projetos orientados
                  </h2>
                  {data.projects.length === 0 ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Ainda não há projetos públicos vinculados.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {data.projects.map(project => (
                        <Link key={project.id} href={`/projetos/${project.id}`}>
                          <article className="rounded-xl border border-border p-4 transition hover:border-primary/40">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-900 text-foreground">
                                {project.title}
                              </h3>
                              <StatusBadge status={project.status} />
                            </div>
                            <p className="mt-1 text-xs font-800 text-primary">
                              {project.thematicArea}
                            </p>
                            <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                              {project.description}
                            </p>
                          </article>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="text-base font-900 text-foreground">
                  Grupos e linhas de pesquisa
                </h2>
                {data.groups.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Nenhum grupo coordenado publicado no momento.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {data.groups.map(group => (
                      <div
                        key={group.id}
                        className="rounded-xl border border-border p-4"
                      >
                        <h3 className="font-900 text-foreground">{group.name}</h3>
                        {group.description && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {group.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <Link href={`/projetos?orientador=${data.user.id}`}>
                <Button className="rounded-xl bg-primary font-900 text-white hover:bg-primary/90">
                  Ver projetos desse pesquisador
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </main>
    </AppLayout>
  );
}
