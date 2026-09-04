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
  const { data, isLoading, error } = trpc.notifications.listMine.useQuery();
  const { data: invitations, isLoading: loadingInvites } =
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
      <main className="min-h-screen bg-[#F9FAFB] pt-28 pb-16">
        <div className="container max-w-5xl">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-800 uppercase text-[#24B68E]">
                Central do usuário
              </p>
              <h1 className="mt-2 text-3xl font-900 text-[#1F2937]">
                Notificações
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6B7280]">
                Histórico de avisos, pareceres, convites e movimentos importantes
                dos projetos.
              </p>
            </div>
            <Button
              onClick={() => markRead.mutate()}
              disabled={markRead.isPending || !data?.length}
              className="rounded-xl bg-[#24B68E] font-800 text-white hover:bg-[#1E9A78]"
            >
              <MailCheck className="mr-2 h-4 w-4" />
              Marcar como lidas
            </Button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-800 text-[#1F2937]">
                  Histórico completo
                </h2>
                <Badge variant="outline" className="rounded-full">
                  {data?.filter(item => !item.read).length ?? 0} novas
                </Badge>
              </div>

              {isLoading && (
                <div className="space-y-3">
                  {[1, 2, 3].map(item => (
                    <div key={item} className="h-20 rounded-xl bg-[#F3F4F6]" />
                  ))}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                  Não foi possível carregar as notificações.
                </div>
              )}

              {!isLoading && !error && data?.length === 0 && (
                <div className="py-12 text-center">
                  <Inbox className="mx-auto h-10 w-10 text-[#9CA3AF]" />
                  <p className="mt-3 text-sm font-700 text-[#1F2937]">
                    Nada por aqui ainda.
                  </p>
                  <p className="text-sm text-[#6B7280]">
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
                        ? "border-[#E5E7EB] bg-white"
                        : "border-[#24B68E]/30 bg-[#F3F9F6]"
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#24B68E] shadow-sm">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-800 text-[#1F2937]">
                            {notification.title}
                          </h3>
                          {!notification.read && (
                            <span className="rounded-full bg-[#24B68E] px-2 py-0.5 text-[11px] font-800 text-white">
                              nova
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                          {notification.message}
                        </p>
                        <p className="mt-2 flex items-center gap-1 text-xs text-[#9CA3AF]">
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
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <h2 className="text-base font-800 text-[#1F2937]">
                  Convites de projeto
                </h2>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Responda aos convites enviados por professores.
                </p>

                {loadingInvites && (
                  <div className="mt-4 h-28 rounded-xl bg-[#F3F4F6]" />
                )}

                {!loadingInvites && invitations?.length === 0 && (
                  <p className="mt-5 rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#6B7280]">
                    Nenhum convite recebido.
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  {invitations?.map(({ invitation, project, inviter }) => (
                    <div
                      key={invitation.id}
                      className="rounded-xl border border-[#E5E7EB] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/projetos/${project.id}`}
                            className="font-800 text-[#1F2937] hover:text-[#24B68E]"
                          >
                            {project.title}
                          </Link>
                          <p className="text-xs text-[#6B7280]">
                            Enviado por {inviter.name ?? "professor"}
                          </p>
                        </div>
                        <Badge variant="outline" className="rounded-full">
                          {invitation.status}
                        </Badge>
                      </div>
                      {invitation.message && (
                        <p className="mt-3 text-sm text-[#4B5563]">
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
                            className="rounded-xl bg-[#24B68E] font-800 text-white hover:bg-[#1E9A78]"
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
