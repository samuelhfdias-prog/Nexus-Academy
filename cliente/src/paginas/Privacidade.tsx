import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Badge } from "@cliente/componentes/ui/badge";
import { Button } from "@cliente/componentes/ui/button";
import {
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { Link } from "wouter";

const principles = [
  {
    icon: UserRoundCheck,
    title: "Mínimo necessário",
    text: "O piloto deve coletar apenas dados úteis para autenticação, participação, orientação e histórico acadêmico.",
  },
  {
    icon: Eye,
    title: "Transparência",
    text: "Aluno, professor e coordenação precisam entender quais informações aparecem em páginas públicas e quais ficam restritas.",
  },
  {
    icon: LockKeyhole,
    title: "Acesso por papel",
    text: "Dados administrativos ficam com professor e coordenação; alunos acessam o que pertence à própria participação.",
  },
  {
    icon: FileCheck2,
    title: "Rastro de decisão",
    text: "Aprovações, rejeições, convites e ajustes importantes ficam registrados para prestação de contas.",
  },
];

const dataUse = [
  ["Identificação", "nome, e-mail, instituição, curso e papel no sistema"],
  ["Perfil acadêmico", "competências, bio, links públicos como Lattes, ORCID ou ResearchGate"],
  ["Participação", "propostas, solicitações, convites, tarefas, anexos e relatórios"],
  ["Gestão", "pareceres, auditoria, indicadores, grupos e linhas de pesquisa"],
];

const beforeProduction = [
  "formalizar política institucional de privacidade e retenção de dados;",
  "definir responsável pelo tratamento e canal de atendimento ao titular;",
  "separar ambiente de produção com banco gerenciado, backup e controle de acesso;",
  "registrar base legal, termos de consentimento e rotina de exportação/exclusão;",
  "executar revisão de segurança, acessibilidade automatizada e teste de carga.",
];

export default function Privacidade() {
  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <section className="border-b border-border bg-card">
          <div className="container max-w-6xl py-16">
            <Badge className="rounded-full bg-secondary text-primary hover:bg-secondary">
              LGPD e piloto acadêmico
            </Badge>
            <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_0.8fr] lg:items-end">
              <div>
                <h1 className="text-4xl font-900 tracking-normal text-foreground md:text-5xl">
                  Política de privacidade do Nexus Academic
                </h1>
                <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground">
                  Esta página descreve como o protótipo trata dados no contexto
                  de demonstração e piloto acadêmico. Ela não substitui uma
                  política institucional definitiva, mas orienta a evolução
                  segura do projeto.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-background p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-900 text-foreground">Compromisso do piloto</p>
                    <p className="text-sm text-muted-foreground">
                      Clareza, permissão por papel e trilha de auditoria.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container max-w-6xl py-14">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {principles.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="rounded-2xl border border-border bg-card p-5">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-900 text-foreground">{item.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="container grid max-w-6xl gap-8 pb-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-900 text-foreground">
              <Database className="h-6 w-6 text-primary" />
              Quais dados entram no piloto
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              A proposta é não transformar o Nexus Academic em depósito de dado
              desnecessário. O que entra precisa sustentar um fluxo acadêmico
              claro.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {dataUse.map(([label, text]) => (
              <div key={label} className="grid gap-2 border-b border-border p-4 last:border-0 md:grid-cols-[170px_1fr]">
                <p className="font-900 text-foreground">{label}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-card">
          <div className="container grid max-w-6xl gap-8 py-14 lg:grid-cols-2">
            <article className="rounded-2xl border border-border bg-background p-6">
              <h2 className="flex items-center gap-2 text-xl font-900 text-foreground">
                <ClipboardList className="h-5 w-5 text-primary" />
                Direitos e transparência
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Em um piloto real, o aluno deve conseguir saber quais dados
                estão associados ao seu perfil e solicitar correção, exportação
                ou remoção quando a regra institucional permitir.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                O perfil público do pesquisador é controlado por preferência de
                visibilidade. Informações administrativas, pareceres e auditoria
                permanecem restritas a papéis autorizados.
              </p>
            </article>
            <article className="rounded-2xl border border-border bg-background p-6">
              <h2 className="flex items-center gap-2 text-xl font-900 text-foreground">
                <LockKeyhole className="h-5 w-5 text-primary" />
                Segurança aplicada
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                A versão atual usa autenticação por sessão, hash de senha com
                bcrypt, bloqueio por tentativas falhas, validação de entrada e
                regras de permissão no backend.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Antes de produção, a equipe deve revisar backup, monitoramento,
                gestão de incidentes e segregação entre ambientes.
              </p>
            </article>
          </div>
        </section>

        <section className="container max-w-6xl py-14">
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <h2 className="text-2xl font-900 text-foreground">
                Pendências antes de produção institucional
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                A demonstração já está organizada para defesa acadêmica, mas a
                entrada em produção exige uma camada formal de governança.
              </p>
            </div>
            <div className="space-y-3">
              {beforeProduction.map((item) => (
                <div key={item} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-sm leading-relaxed text-muted-foreground">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="container max-w-6xl">
          <div className="rounded-3xl border border-border bg-nexus-deep p-8 text-white">
            <h2 className="text-2xl font-900">Próxima decisão para o professor</h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/70">
              Validar se este modelo de privacidade atende ao piloto do LMPP e
              apontar quais dados precisam entrar ou sair antes de envolver uma
              turma real.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="rounded-xl bg-primary font-900 text-white hover:bg-primary/90">
                <Link href="/editais">Ver oportunidades</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl border-white/30 bg-transparent text-white hover:bg-white/10">
                <Link href="/sobre">Entender o projeto</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </AppLayout>
  );
}
