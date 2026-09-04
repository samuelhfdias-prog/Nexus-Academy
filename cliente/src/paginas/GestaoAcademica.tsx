import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { Label } from "@cliente/componentes/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cliente/componentes/ui/select";
import { Textarea } from "@cliente/componentes/ui/textarea";
import { downloadBase64File, downloadTextFile } from "@cliente/biblioteca/arquivos";
import { trpc } from "@cliente/biblioteca/trpc";
import { THEMATIC_AREAS } from "@compartilhado/const";
import {
  Activity,
  BarChart3,
  CalendarClock,
  Download,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Inbox,
  Layers3,
  Plus,
  Send,
} from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";

function formatDate(value: string | null | undefined) {
  if (!value) return "Sem data";
  return new Date(value).toLocaleDateString("pt-BR");
}

export default function GestaoAcademica() {
  const utils = trpc.useUtils();
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [lineName, setLineName] = useState("");
  const [lineDescription, setLineDescription] = useState("");
  const [thematicArea, setThematicArea] = useState(THEMATIC_AREAS[0]);
  const [coordinatorId, setCoordinatorId] = useState("");

  const coordinationQuery = trpc.phase4.coordination.useQuery();
  const groupsQuery = trpc.phase4.researchGroups.useQuery();
  const researchersQuery = trpc.phase4.publicResearchers.useQuery();
  const digestQuery = trpc.phase4.weeklyDigestPreview.useQuery();
  const csvQuery = trpc.phase4.exportProjectsCsv.useQuery(undefined, { enabled: false });
  const pdfQuery = trpc.phase4.exportProjectsPdf.useQuery(undefined, { enabled: false });

  const createGroup = trpc.phase4.createResearchGroup.useMutation({
    onSuccess: () => {
      toast.success("Grupo e linha de pesquisa criados.");
      setGroupName("");
      setGroupDescription("");
      setLineName("");
      setLineDescription("");
      setCoordinatorId("");
      utils.phase4.researchGroups.invalidate();
      utils.phase4.coordination.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const overview = coordinationQuery.data?.overview;
  const stats = [
    {
      label: "Projetos ativos",
      value: overview?.activeProjects ?? 0,
      icon: FolderKanban,
      tone: "text-[#24B68E]",
    },
    {
      label: "Relatórios pendentes",
      value: overview?.pendingReports ?? 0,
      icon: FileText,
      tone: "text-blue-700",
    },
    {
      label: "Prazos críticos",
      value: overview?.lateReports ?? 0,
      icon: CalendarClock,
      tone: "text-amber-700",
    },
    {
      label: "Convites abertos",
      value: overview?.pendingInvitations ?? 0,
      icon: Send,
      tone: "text-rose-700",
    },
  ];

  return (
    <AppLayout>
      <main className="min-h-screen bg-[#F9FAFB] pt-28 pb-16">
        <div className="container max-w-7xl">
          <section className="mb-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
              <div>
                <p className="text-sm font-900 uppercase text-[#24B68E]">
                  Professor e coordenação
                </p>
                <h1 className="mt-2 text-3xl font-900 text-[#1F2937]">
                  Painel de gestão acadêmica
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#6B7280]">
                  Acompanhamento administrativo dos projetos: relatórios,
                  editais, grupos, pareceres, convites, indicadores e
                  exportações.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={async () => {
                    const result = await csvQuery.refetch();
                    if (result.data) {
                      downloadTextFile(
                        result.data.fileName,
                        result.data.contentType,
                        result.data.data
                      );
                    }
                  }}
                  className="rounded-xl"
                >
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Exportar CSV
                </Button>
                <Button
                  onClick={async () => {
                    const result = await pdfQuery.refetch();
                    if (result.data) {
                      downloadBase64File(
                        result.data.fileName,
                        result.data.contentType,
                        result.data.base64
                      );
                    }
                  }}
                  className="rounded-xl bg-[#24B68E] font-900 text-white hover:bg-[#1E9A78]"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Exportar PDF
                </Button>
              </div>
            </div>
          </section>

          {coordinationQuery.error && (
            <div className="mb-6 rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
              Não foi possível carregar o painel de coordenação.
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(stat => {
              const Icon = stat.icon;
              return (
                <article key={stat.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-800 text-[#6B7280]">{stat.label}</p>
                      <p className="mt-2 text-3xl font-900 text-[#1F2937]">{stat.value}</p>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F9FAFB]">
                      <Icon className={`h-6 w-6 ${stat.tone}`} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-6">
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-base font-900 text-[#1F2937]">
                    <CalendarClock className="h-5 w-5 text-[#24B68E]" />
                    Relatórios próximos
                  </h2>
                  <Badge variant="outline" className="rounded-full">
                    prazos
                  </Badge>
                </div>

                {coordinationQuery.isLoading && <div className="h-36 rounded-xl bg-[#F3F4F6]" />}
                {!coordinationQuery.isLoading && overview?.upcomingReports.length === 0 && (
                  <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#6B7280]">
                    Nenhum relatório pendente no momento.
                  </p>
                )}

                <div className="space-y-3">
                  {overview?.upcomingReports.map(({ report, project }) => (
                    <Link key={report.id} href={`/projetos/${project.id}/operacional`}>
                      <article className="rounded-xl border border-[#E5E7EB] p-4 transition hover:border-[#24B68E]/40">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="font-900 text-[#1F2937]">{report.title}</h3>
                            <p className="text-sm text-[#6B7280]">{project.title}</p>
                          </div>
                          <Badge variant="outline" className="rounded-full">
                            {report.status}
                          </Badge>
                        </div>
                        <p className="mt-2 text-xs font-800 text-[#24B68E]">
                          Prazo: {formatDate(report.dueDate)}
                        </p>
                      </article>
                    </Link>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-[#1F2937]">
                  <Activity className="h-5 w-5 text-[#24B68E]" />
                  Atividade recente
                </h2>
                {coordinationQuery.isLoading && <div className="h-40 rounded-xl bg-[#F3F4F6]" />}
                {!coordinationQuery.isLoading && coordinationQuery.data?.feed.length === 0 && (
                  <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#6B7280]">
                    A atividade aparecerá conforme os fluxos forem utilizados.
                  </p>
                )}
                <div className="space-y-3">
                  {coordinationQuery.data?.feed.map(({ log, actor }) => (
                    <article key={log.id} className="rounded-xl border border-[#E5E7EB] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-900 text-[#1F2937]">{log.action}</p>
                        <span className="text-xs text-[#9CA3AF]">{formatDate(log.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-[#6B7280]">
                        {actor?.name ?? "Sistema"} em {log.entity}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-[#1F2937]">
                  <Layers3 className="h-5 w-5 text-[#24B68E]" />
                  Grupos e linhas de pesquisa
                </h2>

                <form
                  className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    createGroup.mutate({
                      name: groupName,
                      description: groupDescription || undefined,
                      coordinatorId: coordinatorId ? Number(coordinatorId) : undefined,
                      lineName,
                      thematicArea,
                      lineDescription: lineDescription || undefined,
                    });
                  }}
                >
                  <div>
                    <Label>Nome do grupo</Label>
                    <Input
                      value={groupName}
                      onChange={(event) => setGroupName(event.target.value)}
                      className="mt-1 rounded-xl bg-white"
                      placeholder="Laboratório, núcleo ou grupo"
                    />
                  </div>
                  <Textarea
                    value={groupDescription}
                    onChange={(event) => setGroupDescription(event.target.value)}
                    className="min-h-[70px] rounded-xl bg-white"
                    placeholder="Descrição do grupo"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Linha</Label>
                      <Input
                        value={lineName}
                        onChange={(event) => setLineName(event.target.value)}
                        className="mt-1 rounded-xl bg-white"
                        placeholder="Ex.: IA aplicada"
                      />
                    </div>
                    <div>
                      <Label>Área</Label>
                      <Select value={thematicArea} onValueChange={(value) => setThematicArea(value as typeof thematicArea)}>
                        <SelectTrigger className="mt-1 rounded-xl bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {THEMATIC_AREAS.map(area => (
                            <SelectItem key={area} value={area}>{area}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Textarea
                    value={lineDescription}
                    onChange={(event) => setLineDescription(event.target.value)}
                    className="min-h-[70px] rounded-xl bg-white"
                    placeholder="Descrição da linha"
                  />
                  <Select value={coordinatorId || "atual"} onValueChange={(value) => setCoordinatorId(value === "atual" ? "" : value)}>
                    <SelectTrigger className="rounded-xl bg-white">
                      <SelectValue placeholder="Coordenador" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="atual">Eu coordeno</SelectItem>
                      {researchersQuery.data?.map(({ user }) => (
                        <SelectItem key={user.id} value={String(user.id)}>
                          {user.name ?? user.email ?? "Pesquisador"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    disabled={createGroup.isPending}
                    className="w-full rounded-xl bg-[#24B68E] font-900 text-white hover:bg-[#1E9A78]"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Criar grupo e linha
                  </Button>
                </form>

                <div className="mt-4 space-y-3">
                  {groupsQuery.data?.length === 0 && (
                    <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#6B7280]">
                      Nenhum grupo criado.
                    </p>
                  )}
                  {groupsQuery.data?.map(({ group, coordinator, lines }) => (
                    <article key={group.id} className="rounded-xl border border-[#E5E7EB] p-4">
                      <h3 className="font-900 text-[#1F2937]">{group.name}</h3>
                      <p className="text-xs text-[#6B7280]">
                        Coordenação: {coordinator?.name ?? "não definida"}
                      </p>
                      {group.description && (
                        <p className="mt-2 text-sm text-[#6B7280]">{group.description}</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {lines.map(line => (
                          <span key={line.id} className="rounded-full bg-[#F3F9F6] px-3 py-1 text-xs font-800 text-[#24B68E]">
                            {line.name}
                          </span>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-[#1F2937]">
                  <BarChart3 className="h-5 w-5 text-[#24B68E]" />
                  Editais e inscrições
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  {overview?.callsSummary.map(item => (
                    <div key={item.status} className="rounded-xl border border-[#E5E7EB] p-3 text-center">
                      <p className="text-2xl font-900 text-[#1F2937]">{item.count}</p>
                      <p className="text-xs font-800 text-[#6B7280]">{item.status}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E5E7EB] p-3">
                    <p className="text-2xl font-900 text-[#1F2937]">
                      {overview?.pendingApplications ?? 0}
                    </p>
                    <p className="text-xs font-800 text-[#6B7280]">
                      inscrições em análise
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E7EB] p-3">
                    <p className="text-2xl font-900 text-[#1F2937]">
                      {overview?.pendingProposals ?? 0}
                    </p>
                    <p className="text-xs font-800 text-[#6B7280]">
                      propostas pendentes
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <h2 className="mb-4 flex items-center gap-2 text-base font-900 text-[#1F2937]">
                  <Inbox className="h-5 w-5 text-[#24B68E]" />
                  Resumo semanal
                </h2>
                <p className="text-sm leading-relaxed text-[#6B7280]">
                  Prévia do digest que resume notificações e projetos recentes.
                </p>
                <div className="mt-4 space-y-3">
                  {digestQuery.data?.recentNotifications.slice(0, 4).map(notification => (
                    <article key={notification.id} className="rounded-xl border border-[#E5E7EB] p-3">
                      <p className="font-900 text-[#1F2937]">{notification.title}</p>
                      <p className="line-clamp-2 text-sm text-[#6B7280]">{notification.message}</p>
                    </article>
                  ))}
                  {digestQuery.data?.recentNotifications.length === 0 && (
                    <p className="rounded-xl bg-[#F9FAFB] p-3 text-sm text-[#6B7280]">
                      Sem notificações recentes para compor o digest.
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
