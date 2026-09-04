import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cliente/componentes/ui/select";
import { Textarea } from "@cliente/componentes/ui/textarea";
import { trpc } from "@cliente/biblioteca/trpc";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import { THEMATIC_AREAS } from "@compartilhado/const";
import type { CallApplicationStatus, CallCategory, CallStatus } from "@compartilhado/esquemas/chamadas";
import {
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle,
  Clock,
  ExternalLink,
  FileText,
  Megaphone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const ALL_CATEGORIES = "todas";
const ALL_AREAS = "todas";

const categoryLabels: Record<CallCategory, string> = {
  bolsa: "Bolsa",
  evento: "Evento",
  vaga: "Vaga",
  edital: "Edital",
  oficina: "Oficina",
};

const categoryDescriptions: Record<CallCategory, string> = {
  bolsa: "Chamadas com apoio, seleção ou iniciação científica.",
  evento: "Apresentações, bancas, encontros e mostras acadêmicas.",
  vaga: "Projetos procurando alunos para compor equipes.",
  edital: "Processos com regras, documentos e período definido.",
  oficina: "Capacitações e atividades práticas ligadas à pesquisa.",
};

const statusLabels: Record<CallStatus, string> = {
  rascunho: "Rascunho",
  publicado: "Publicado",
  encerrado: "Encerrado",
};

const applicationStatusLabels: Record<CallApplicationStatus, string> = {
  enviada: "Enviada",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  rejeitada: "Não aprovada",
};

type FormState = {
  title: string;
  summary: string;
  description: string;
  category: CallCategory;
  status: CallStatus;
  thematicArea: string;
  startsAt: string;
  endsAt: string;
  submissionUrl: string;
  contactEmail: string;
  maxSlots: string;
};

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

function nextMonthInputValue() {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString().slice(0, 10);
}

const initialFormState: FormState = {
  title: "",
  summary: "",
  description: "",
  category: "bolsa",
  status: "publicado",
  thematicArea: "",
  startsAt: todayInputValue(),
  endsAt: nextMonthInputValue(),
  submissionUrl: "",
  contactEmail: "",
  maxSlots: "",
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getPublicPeriodState(call: {
  status: CallStatus;
  startsAt: string;
  endsAt: string;
}) {
  const now = new Date();
  const startsAt = new Date(call.startsAt);
  const endsAt = new Date(call.endsAt);

  if (call.status === "encerrado" || endsAt < now) {
    return {
      label: "Encerrada",
      className: "bg-slate-100 text-slate-700 border-slate-200",
      canApply: false,
    };
  }

  if (startsAt > now) {
    return {
      label: "Em breve",
      className: "bg-blue-50 text-blue-700 border-blue-200",
      canApply: false,
    };
  }

  return {
    label: "Inscrições abertas",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    canApply: true,
  };
}

function categoriaInicial(): CallCategory | typeof ALL_CATEGORIES {
  if (typeof window === "undefined") return ALL_CATEGORIES;
  const categoria = new URLSearchParams(window.location.search).get("categoria");
  if (
    categoria === "bolsa" ||
    categoria === "evento" ||
    categoria === "vaga" ||
    categoria === "edital" ||
    categoria === "oficina"
  ) {
    return categoria;
  }
  return ALL_CATEGORIES;
}

export default function Editais() {
  const { user, isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const [category, setCategory] = useState<CallCategory | typeof ALL_CATEGORIES>(
    categoriaInicial
  );
  const [area, setArea] = useState(ALL_AREAS);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<FormState>(initialFormState);
  const [selectedCallId, setSelectedCallId] = useState<number | null>(null);

  const isAluno = user?.role === "aluno";
  const isProfessorOrAdmin =
    user?.role === "professor" || user?.role === "admin";

  const publicFilters = {
    category: category === ALL_CATEGORIES ? undefined : category,
    thematicArea: area === ALL_AREAS ? undefined : area,
    search: search.trim() || undefined,
    page: 1,
    limit: 24,
  };

  const publicCallsQuery = trpc.calls.list.useQuery(publicFilters);

  const myApplicationsQuery = trpc.calls.myApplications.useQuery(undefined, {
    enabled: isAuthenticated && isAluno,
  });

  const manageableCallsQuery = trpc.calls.manageList.useQuery(
    { page: 1, limit: 30 },
    { enabled: isProfessorOrAdmin }
  );

  const selectedManageableCallId = selectedCallId ?? manageableCallsQuery.data?.data[0]?.call.id;

  const callApplicationsQuery = trpc.calls.applicationsByCall.useQuery(
    { callId: selectedManageableCallId ?? 0 },
    { enabled: isProfessorOrAdmin && Boolean(selectedManageableCallId) }
  );

  const applicationByCall = useMemo(() => {
    return new Map(
      myApplicationsQuery.data?.map(row => [
        row.call.id,
        row.application.status,
      ]) ?? []
    );
  }, [myApplicationsQuery.data]);

  const createCallMutation = trpc.calls.create.useMutation({
    onSuccess: async () => {
      toast.success("Chamada publicada para os alunos.");
      setForm(initialFormState);
      await utils.calls.list.invalidate();
      await utils.calls.manageList.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const applyMutation = trpc.calls.applyToCall.useMutation({
    onSuccess: async () => {
      toast.success("Interesse enviado ao professor responsável.");
      await utils.calls.myApplications.invalidate();
      await utils.notifications.listMine.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const reviewMutation = trpc.calls.reviewApplication.useMutation({
    onSuccess: async () => {
      toast.success("Inscrição revisada.");
      await utils.calls.applicationsByCall.invalidate();
      await utils.notifications.listMine.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const updateCallMutation = trpc.calls.update.useMutation({
    onSuccess: async () => {
      toast.success("Chamada atualizada.");
      await utils.calls.list.invalidate();
      await utils.calls.manageList.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const deleteCallMutation = trpc.calls.delete.useMutation({
    onSuccess: async () => {
      toast.success("Chamada removida da vitrine.");
      setSelectedCallId(null);
      await utils.calls.list.invalidate();
      await utils.calls.manageList.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(current => ({ ...current, [key]: value }));
  }

  function handleCreateCall(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createCallMutation.mutate({
      title: form.title,
      summary: form.summary,
      description: form.description,
      category: form.category,
      status: form.status,
      thematicArea: form.thematicArea || null,
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      submissionUrl: form.submissionUrl,
      contactEmail: form.contactEmail,
      maxSlots: form.maxSlots ? Number(form.maxSlots) : null,
    });
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        <section className="bg-nexus-deep text-white">
          <div className="container py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-8 items-end">
              <div>
                <Badge className="mb-4 bg-white/10 text-white border-white/20">
                  <Megaphone className="w-3.5 h-3.5" />
                  Oportunidades do Nexus
                </Badge>
                <h1 className="text-3xl lg:text-4xl font-900 leading-tight mb-4">
                  Editais, bolsas, eventos e vagas em um só lugar
                </h1>
                <p className="text-white/75 text-base leading-relaxed max-w-2xl">
                  Esta área mostra oportunidades abertas para alunos entrarem em
                  pesquisa. A gestão fica com professor ou coordenação, com prazo,
                  inscrição e revisão registrados no sistema.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(["bolsa", "evento", "vaga"] as const).map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className="text-left rounded-xl border border-white/10 bg-white/10 p-4 transition-all hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center mb-3">
                      {item === "bolsa" ? (
                        <Award className="w-5 h-5 text-accent" />
                      ) : item === "evento" ? (
                        <CalendarDays className="w-5 h-5 text-accent" />
                      ) : (
                        <Users className="w-5 h-5 text-accent" />
                      )}
                    </div>
                    <p className="font-800 text-sm">{categoryLabels[item]}</p>
                    <p className="text-xs text-white/65 leading-relaxed mt-1">
                      {categoryDescriptions[item]}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="container py-8 lg:py-10 space-y-8">
          <section className="bg-white border border-border rounded-2xl p-4 lg:p-5">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px_220px] gap-3">
              <label className="relative block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/70" />
                <Input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Buscar por bolsa, edital, tema ou atividade"
                  className="pl-9 h-11"
                />
              </label>

              <Select
                value={category}
                onValueChange={value =>
                  setCategory(value as CallCategory | typeof ALL_CATEGORIES)
                }
              >
                <SelectTrigger className="w-full h-11">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_CATEGORIES}>Todos os tipos</SelectItem>
                  {Object.entries(categoryLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={area} onValueChange={setArea}>
                <SelectTrigger className="w-full h-11">
                  <SelectValue placeholder="Área" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_AREAS}>Todas as áreas</SelectItem>
                  {THEMATIC_AREAS.map(item => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </section>

          <section>
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
              <div>
                <p className="text-sm font-800 text-primary mb-1">
                  Chamadas abertas
                </p>
                <h2 className="text-2xl font-900 text-foreground">
                  Oportunidades para participar
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                {publicCallsQuery.data?.total ?? 0} oportunidade(s) encontrada(s)
              </p>
            </div>

            {publicCallsQuery.isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-64 rounded-2xl bg-white border border-border skeleton"
                  />
                ))}
              </div>
            ) : publicCallsQuery.isError ? (
              <div className="bg-white border border-red-100 rounded-2xl p-8 text-center">
                <XCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                <h3 className="font-800 text-foreground mb-2">
                  Não foi possível carregar as chamadas
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Tente novamente para atualizar a vitrine de oportunidades.
                </p>
                <Button onClick={() => publicCallsQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            ) : publicCallsQuery.data?.data.length === 0 ? (
              <div className="bg-white border border-border rounded-2xl p-8 text-center">
                <FileText className="w-10 h-10 text-primary/40 mx-auto mb-3" />
                <h3 className="font-800 text-foreground mb-2">
                  Nenhuma chamada publicada com esses filtros
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  O professor pode publicar bolsas, eventos, editais ou vagas
                  para movimentar a entrada dos alunos no projeto.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {publicCallsQuery.data?.data.map(({ call, creator }) => {
                  const periodState = getPublicPeriodState(call);
                  const applicationStatus = applicationByCall.get(call.id);
                  const canApply =
                    isAuthenticated &&
                    isAluno &&
                    periodState.canApply &&
                    !applicationStatus;

                  return (
                    <article
                      key={call.id}
                      className="bg-white rounded-2xl border border-border p-5 flex flex-col gap-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <Badge
                          variant="outline"
                          className="border-primary/20 bg-secondary text-primary/90"
                        >
                          {categoryLabels[call.category]}
                        </Badge>
                        <Badge variant="outline" className={periodState.className}>
                          {periodState.label}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="text-lg font-900 text-foreground leading-snug mb-2">
                          {call.title}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {call.summary}
                        </p>
                      </div>

                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 text-primary" />
                          {formatDate(call.startsAt)} até {formatDate(call.endsAt)}
                        </p>
                        {call.thematicArea && (
                          <p className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-primary" />
                            {call.thematicArea}
                          </p>
                        )}
                        <p className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-primary" />
                          {creator?.name ?? "Professor responsável"}
                        </p>
                      </div>

                      <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                        {call.description}
                      </p>

                      {call.maxSlots && (
                        <div className="rounded-xl bg-background border border-border px-3 py-2 text-sm text-muted-foreground">
                          Até {call.maxSlots} vaga(s) aprovada(s)
                        </div>
                      )}

                      <div className="mt-auto flex flex-wrap gap-2">
                        {canApply ? (
                          <Button
                            type="button"
                            onClick={() =>
                              applyMutation.mutate({
                                callId: call.id,
                                message:
                                  "Tenho interesse em participar desta chamada.",
                              })
                            }
                            disabled={applyMutation.isPending}
                            className="rounded-full"
                          >
                            <Send className="w-4 h-4" />
                            Tenho interesse
                          </Button>
                        ) : applicationStatus ? (
                          <Badge className="bg-nexus-deep text-white border-nexus-deep">
                            <CheckCircle className="w-3.5 h-3.5" />
                            {applicationStatusLabels[applicationStatus]}
                          </Badge>
                        ) : !isAuthenticated ? (
                          <Button asChild className="rounded-full">
                            <Link href="/login">
                              Entrar para participar
                              <ArrowRight className="w-4 h-4" />
                            </Link>
                          </Button>
                        ) : null}

                        {call.submissionUrl && (
                          <Button asChild variant="outline" className="rounded-full">
                            <a
                              href={call.submissionUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Abrir edital
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {isProfessorOrAdmin && (
            <section className="grid grid-cols-1 xl:grid-cols-[0.96fr_1.04fr] gap-6">
              <div className="bg-white rounded-2xl border border-border p-5 lg:p-6">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <Badge className="mb-3 bg-secondary text-primary border-primary/20">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Professor/Admin
                    </Badge>
                    <h2 className="text-xl font-900 text-foreground">
                      Publicar chamada
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Crie bolsas, eventos, editais ou vagas com período
                      definido para os alunos.
                    </p>
                  </div>
                  <Plus className="w-5 h-5 text-primary" />
                </div>

                <form onSubmit={handleCreateCall} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">Título</span>
                      <Input
                        value={form.title}
                        onChange={event => updateForm("title", event.target.value)}
                        required
                        minLength={3}
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">Tipo</span>
                      <Select
                        value={form.category}
                        onValueChange={value =>
                          updateForm("category", value as CallCategory)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(categoryLabels).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  </div>

                  <label className="space-y-1.5 block">
                    <span className="text-sm font-700 text-muted-foreground">
                      Resumo para a vitrine
                    </span>
                    <Input
                      value={form.summary}
                      onChange={event => updateForm("summary", event.target.value)}
                      required
                      minLength={10}
                      maxLength={280}
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-sm font-700 text-muted-foreground">
                      Descrição e critérios
                    </span>
                    <Textarea
                      value={form.description}
                      onChange={event =>
                        updateForm("description", event.target.value)
                      }
                      required
                      minLength={20}
                      className="min-h-28"
                    />
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">
                        Início
                      </span>
                      <Input
                        type="date"
                        value={form.startsAt}
                        onChange={event => updateForm("startsAt", event.target.value)}
                        required
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">
                        Encerramento
                      </span>
                      <Input
                        type="date"
                        value={form.endsAt}
                        onChange={event => updateForm("endsAt", event.target.value)}
                        required
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">Área</span>
                      <Select
                        value={form.thematicArea || ALL_AREAS}
                        onValueChange={value =>
                          updateForm("thematicArea", value === ALL_AREAS ? "" : value)
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_AREAS}>Sem área específica</SelectItem>
                          {THEMATIC_AREAS.map(item => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">
                        Vagas aprováveis
                      </span>
                      <Input
                        type="number"
                        min={1}
                        max={500}
                        value={form.maxSlots}
                        onChange={event => updateForm("maxSlots", event.target.value)}
                        placeholder="Opcional"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">
                        Link externo
                      </span>
                      <Input
                        type="url"
                        value={form.submissionUrl}
                        onChange={event =>
                          updateForm("submissionUrl", event.target.value)
                        }
                        placeholder="https://..."
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-sm font-700 text-muted-foreground">
                        E-mail de contato
                      </span>
                      <Input
                        type="email"
                        value={form.contactEmail}
                        onChange={event =>
                          updateForm("contactEmail", event.target.value)
                        }
                        placeholder="professor@instituicao.edu.br"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between pt-2">
                    <Select
                      value={form.status}
                      onValueChange={value =>
                        updateForm("status", value as CallStatus)
                      }
                    >
                      <SelectTrigger className="w-full sm:w-52">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="submit"
                      disabled={createCallMutation.isPending}
                      className="rounded-full"
                    >
                      Publicar chamada
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </form>
              </div>

              <div className="bg-white rounded-2xl border border-border p-5 lg:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div>
                    <Badge className="mb-3 bg-nexus-deep text-white border-nexus-deep">
                      <UserCheck className="w-3.5 h-3.5" />
                      Revisão
                    </Badge>
                    <h2 className="text-xl font-900 text-foreground">
                      Inscrições recebidas
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Aprove ou recuse interesses enviados pelos alunos.
                    </p>
                  </div>

                  {manageableCallsQuery.data?.data.length ? (
                    <Select
                      value={String(selectedManageableCallId)}
                      onValueChange={value => setSelectedCallId(Number(value))}
                    >
                      <SelectTrigger className="w-full sm:w-64">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {manageableCallsQuery.data.data.map(({ call }) => (
                          <SelectItem key={call.id} value={String(call.id)}>
                            {call.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}
                </div>

                {manageableCallsQuery.isLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <div
                        key={index}
                        className="h-20 rounded-xl bg-background skeleton"
                      />
                    ))}
                  </div>
                ) : manageableCallsQuery.data?.data.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                    <Clock className="w-10 h-10 text-primary/40 mx-auto mb-3" />
                    <h3 className="font-800 text-foreground mb-2">
                      Nenhuma chamada criada
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Publique a primeira chamada para começar a receber alunos.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="space-y-3">
                      {manageableCallsQuery.data?.data.slice(0, 4).map(({ call }) => (
                        <div
                          key={call.id}
                          className="rounded-xl border border-border bg-background p-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <p className="font-800 text-foreground">{call.title}</p>
                              <p className="text-xs text-muted-foreground">
                                {categoryLabels[call.category]} · {statusLabels[call.status]}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {call.status !== "encerrado" && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    updateCallMutation.mutate({
                                      id: call.id,
                                      status: "encerrado",
                                    })
                                  }
                                  disabled={updateCallMutation.isPending}
                                >
                                  Encerrar
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() =>
                                  deleteCallMutation.mutate({ id: call.id })
                                }
                                disabled={deleteCallMutation.isPending}
                              >
                                <Trash2 className="w-4 h-4" />
                                Remover
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-border pt-5">
                      {callApplicationsQuery.isLoading ? (
                        <div className="space-y-3">
                          {Array.from({ length: 2 }).map((_, index) => (
                            <div
                              key={index}
                              className="h-24 rounded-xl bg-background skeleton"
                            />
                          ))}
                        </div>
                      ) : callApplicationsQuery.data?.length === 0 ? (
                        <div className="rounded-xl bg-background border border-border p-5 text-center">
                          <p className="text-sm font-700 text-foreground">
                            Ainda não há inscrições nesta chamada.
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Quando um aluno demonstrar interesse, ele aparecerá aqui.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {callApplicationsQuery.data?.map(({ application, user: applicant }) => (
                            <div
                              key={application.id}
                              className="rounded-xl border border-border p-4"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                <div>
                                  <p className="font-800 text-foreground">
                                    {applicant.name ?? applicant.email ?? "Aluno"}
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {applicationStatusLabels[application.status]} · enviada em{" "}
                                    {formatDate(application.createdAt)}
                                  </p>
                                  {application.message && (
                                    <p className="text-sm text-muted-foreground leading-relaxed mt-3">
                                      {application.message}
                                    </p>
                                  )}
                                </div>
                                <div className="flex gap-2 shrink-0">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      reviewMutation.mutate({
                                        applicationId: application.id,
                                        approved: true,
                                      })
                                    }
                                    disabled={
                                      reviewMutation.isPending ||
                                      application.status === "aprovada"
                                    }
                                  >
                                    Aprovar
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      reviewMutation.mutate({
                                        applicationId: application.id,
                                        approved: false,
                                      })
                                    }
                                    disabled={
                                      reviewMutation.isPending ||
                                      application.status === "rejeitada"
                                    }
                                  >
                                    Recusar
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
