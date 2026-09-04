import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Button } from "@cliente/componentes/ui/button";
import { Badge } from "@cliente/componentes/ui/badge";
import { trpc } from "@cliente/biblioteca/trpc";
import { Bell, CheckCircle2, Clock, Inbox, MailCheck, XCircle } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Notificacoes() {
  const utils = trpc.useUtils();
  const { data, isLoading, error, refetch } = trpc.notifications.listMine.useQuery();
  const { data: invitations, isLoading: loadingInvites, error: invitesError, refetch: refetchInvites } =
    trpc.phase4.myInvitations.useQuery();
  const markRead = trpc.notifications.markAsRead.useMutation({
    onSuccess: () => utils.notifications.listMine.invalidate(),
  });
  const respondInvitation = trpc.phase4.respondInvitation.useMutation({
    onSuccess: () => {
      toast.success("Convite respondido.");
      utils.phase4.myInvitations.invalidate();
      utils.notifications.listMine.invalidate();
    },
    onError: (mutationError) => toast.error(mutationError.message),
  });

  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <div className="container max-w-5xl">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-800 uppercase text-primary">
                Central do usuário
              </p>
              <h1 className="mt-2 text-3xl font-900 text-foreground">
                Notificações
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Histórico de avisos, pareceres, convites e movimentos importantes
                dos projetos.
              </p>
            </div>
            <Button
              onClick={() => markRead.mutate()}
              disabled={markRead.isPending || !data?.length}
              className="rounded-xl bg-primary font-800 text-white hover:bg-primary/90"
            >
              <MailCheck className="mr-2 h-4 w-4" />
              Marcar como lidas
            </Button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-800 text-foreground">
                  Histórico completo
                </h2>
                <Badge variant="outline" className="rounded-full">
                  {data?.filter(item => !item.read).length ?? 0} novas
                </Badge>
              </div>

              {isLoading && (
                <div className="space-y-3">
                  {[1, 2, 3].map(item => (
                    <div key={item} className="h-20 rounded-xl bg-muted" />
                  ))}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                  <p className="font-800">Não foi possível carregar as notificações.</p>
                  <p className="mt-1">Tente atualizar para buscar os avisos mais recentes.</p>
                  <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetch()}>
                    Tentar novamente
                  </Button>
                </div>
              )}

              {!isLoading && !error && data?.length === 0 && (
                <div className="py-12 text-center">
                  <Inbox className="mx-auto h-10 w-10 text-muted-foreground/70" />
                  <p className="mt-3 text-sm font-700 text-foreground">
                    Nada por aqui ainda.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Quando houver pareceres, convites ou avisos, eles aparecerão
                    nesta página.
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {data?.map(notification => (
                  <article
                    key={notification.id}
                    className={`rounded-xl border p-4 ${
                      notification.read
                        ? "border-border bg-white"
                        : "border-primary/30 bg-secondary"
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-800 text-foreground">
                            {notification.title}
                          </h3>
                          {!notification.read && (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-800 text-white">
                              nova
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {notification.message}
                        </p>
                        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground/70">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDate(notification.createdAt)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <h2 className="text-base font-800 text-foreground">
                  Convites de projeto
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Responda aos convites enviados por professores.
                </p>

                {loadingInvites && (
                  <div className="mt-4 h-28 animate-pulse rounded-xl bg-muted" />
                )}

                {invitesError && (
                  <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                    <p className="font-800">Não foi possível carregar os convites.</p>
                    <p className="mt-1">Tente novamente para responder os convites pendentes.</p>
                    <Button variant="outline" className="mt-4 rounded-xl" onClick={() => refetchInvites()}>
                      Tentar novamente
                    </Button>
                  </div>
                )}

                {!loadingInvites && !invitesError && invitations?.length === 0 && (
                  <p className="mt-5 rounded-xl bg-background p-4 text-sm text-muted-foreground">
                    Nenhum convite recebido.
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  {invitations?.map(({ invitation, project, inviter }) => (
                    <div
                      key={invitation.id}
                      className="rounded-xl border border-border p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/projetos/${project.id}`}
                            className="font-800 text-foreground hover:text-primary"
                          >
                            {project.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            Enviado por {inviter.name ?? "professor"}
                          </p>
                        </div>
                        <Badge variant="outline" className="rounded-full">
                          {invitation.status}
                        </Badge>
                      </div>
                      {invitation.message && (
                        <p className="mt-3 text-sm text-muted-foreground">
                          {invitation.message}
                        </p>
                      )}
                      {invitation.status === "pendente" && (
                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              respondInvitation.mutate({
                                id: invitation.id,
                                accept: true,
                              })
                            }
                            className="rounded-xl bg-primary font-800 text-white hover:bg-primary/90"
                          >
                            <CheckCircle2 className="mr-1 h-4 w-4" />
                            Aceitar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              respondInvitation.mutate({
                                id: invitation.id,
                                accept: false,
                              })
                            }
                            className="rounded-xl"
                          >
                            <XCircle className="mr-1 h-4 w-4" />
                            Recusar
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
