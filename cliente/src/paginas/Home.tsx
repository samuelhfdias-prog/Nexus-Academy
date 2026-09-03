import { Logo } from "@cliente/componentes/Logo";
import { Link } from "wouter";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  CheckCircle,
  ClipboardList,
  FileText,
  GraduationCap,
  Handshake,
  Lightbulb,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";

function HeroSection() {
  const { isAuthenticated } = useAuth();

  const opportunityLinks = [
    { icon: Award, title: "Bolsas", text: "Chamadas e oportunidades em destaque", href: "/projetos?oportunidade=bolsas" },
    { icon: CalendarDays, title: "Eventos", text: "Apresentações, oficinas e bancas", href: "/projetos?oportunidade=eventos" },
    { icon: Handshake, title: "Vagas", text: "Equipes abertas para novos alunos", href: "/projetos?oportunidade=vagas" },
  ];

  return (
    <section
      className="relative overflow-hidden"
      style={{ backgroundColor: "#24B68E", paddingTop: "1.5rem", paddingBottom: "8rem" }}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(36,182,142,0.95),rgba(30,154,120,0.9))]" />
        <div className="absolute right-0 top-0 h-full w-1/2 bg-white/5" />
        <div className="absolute bottom-0 left-0 h-24 w-full bg-black/5" />
      </div>

      <div className="container relative z-10">
        <div className="h-16" />

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.02fr)_minmax(360px,0.78fr)] gap-12 items-center mt-8">
          <div className="text-white fade-up stagger-1">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 text-white/90 text-sm font-600 mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              LMPP · Gestão de projetos de pesquisa
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-5xl font-900 leading-tight mb-5">
              Nexus Academic aproxima alunos, professores e pesquisa real
            </h1>
            <p className="text-white/80 text-lg leading-relaxed mb-8 max-w-xl">
              Uma plataforma para transformar ideias em projetos acompanháveis: proposta, orientação,
              equipe, cronograma, diário de bordo, entregas e indicadores no mesmo ambiente.
            </p>

            <div className="flex flex-wrap gap-3 mb-10">
              <a
                href={isAuthenticated ? "/projetos" : "/registro"}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#1E9A78] rounded-full font-700 text-sm shadow-lg hover:bg-[#F9FAFB] transition-all duration-200 active:scale-[0.97]"
              >
                {isAuthenticated ? "Explorar projetos" : "Quero participar"}
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                href="/sobre"
                className="inline-flex items-center gap-2 px-6 py-3 border border-white/40 text-white rounded-full font-700 text-sm hover:bg-white/10 transition-all duration-200 active:scale-[0.97]"
              >
                Apresentar ao professor
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
              {opportunityLinks.map((item) => (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group block bg-white/10 border border-white/20 rounded-xl p-4 transition-all hover:bg-white/15 hover:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <item.icon className="w-5 h-5 text-white mb-2" />
                  <p className="font-800 text-sm flex items-center gap-1">
                    {item.title}
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
                  </p>
                  <p className="text-xs text-white/70 leading-relaxed">{item.text}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden lg:flex justify-end items-center fade-up stagger-2">
            <div className="relative w-full max-w-[420px] aspect-square">
              <div className="absolute inset-10 rounded-full bg-white/10 border border-white/20" />
              <div className="absolute inset-12 rounded-full bg-white/10" />
              <div className="absolute inset-12 overflow-hidden rounded-full shadow-2xl border border-white/25">
                <img
                  src="/images/student.png"
                  alt="Aluna participando de projeto acadêmico"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute right-0 top-8 bg-white rounded-xl p-4 shadow-xl w-40">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-[#F3F9F6] flex items-center justify-center">
                    <ClipboardList className="w-4 h-4 text-[#24B68E]" />
                  </div>
                  <span className="text-sm font-800 text-[#1F2937]">Fluxo claro</span>
                </div>
                <p className="text-xs text-[#6B7280] leading-relaxed">
                  Proposta, revisão, projeto ativo e relatório final.
                </p>
              </div>
              <div className="absolute left-0 bottom-10 bg-white rounded-xl p-4 shadow-xl w-44">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4 text-amber-600" />
                  </div>
                  <span className="text-sm font-800 text-[#1F2937]">Indicadores</span>
                </div>
                <p className="text-xs text-[#6B7280] leading-relaxed">
                  Status, participação, entregas e evolução.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-none">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w-full h-24 lg:h-28">
          <path d="M0,58 C330,112 1020,6 1440,62 L1440,120 L0,120 Z" fill="#F9FAFB" />
        </svg>
      </div>
    </section>
  );
}

function StudentAttractionSection() {
  const opportunities = [
    {
      icon: Award,
      title: "Bolsas e chamadas",
      description: "Espaço para destacar editais, bolsas de iniciação científica e oportunidades abertas por área.",
      border: "border-amber-200",
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      href: "/projetos?oportunidade=bolsas",
    },
    {
      icon: CalendarDays,
      title: "Eventos do projeto",
      description: "Agenda para apresentações, oficinas, visitas técnicas, bancas e encontros de pesquisa.",
      border: "border-blue-200",
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      href: "/projetos?oportunidade=eventos",
    },
    {
      icon: Megaphone,
      title: "Projetos procurando alunos",
      description: "Vitrine de equipes que precisam de perfis específicos, com competências e curso desejados.",
      border: "border-rose-200",
      badge: "bg-rose-50 text-rose-700 border-rose-200",
      href: "/projetos?oportunidade=vagas",
    },
  ];

  return (
    <section className="section-padding bg-[#F9FAFB]">
      <div className="container">
        <div className="grid grid-cols-1 lg:grid-cols-[0.82fr_1.18fr] gap-10 items-start">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#24B68E]/10 text-[#24B68E] text-sm font-700 mb-4">
              <GraduationCap className="w-3.5 h-3.5" />
              Para o aluno
            </span>
            <h2 className="text-3xl lg:text-4xl font-800 text-[#1F2937] mb-4">
              Um motivo visível para entrar no projeto
            </h2>
            <p className="text-[#6B7280] text-base leading-relaxed mb-6">
              A tela inicial apresenta oportunidades concretas antes da burocracia: bolsas, eventos,
              equipes abertas e caminhos para publicar, testar protótipos e criar portfólio acadêmico.
            </p>
            <Link
              href="/projetos"
              className="inline-flex items-center gap-2 text-sm font-800 text-[#24B68E] hover:text-[#1E9A78]"
            >
              Ver projetos disponíveis <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {opportunities.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className={`group bg-white rounded-xl border ${item.border} p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24B68E]/40`}
              >
                <div className={`w-11 h-11 rounded-xl border ${item.badge} flex items-center justify-center mb-4`}>
                  <item.icon className="w-5 h-5" />
                </div>
                <h3 className="font-800 text-[#1F2937] text-base mb-2 flex items-center gap-1">
                  {item.title}
                  <ArrowRight className="w-3.5 h-3.5 text-[#24B68E] opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
                </h3>
                <p className="text-sm text-[#6B7280] leading-relaxed">{item.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ResearchFlowSection() {
  const flow = [
    {
      icon: ClipboardList,
      title: "Cadastro geral",
      description: "Código, título, curso, área, linha de pesquisa, orientador, coorientador, alunos e status.",
    },
    {
      icon: BookOpenCheck,
      title: "Plano de pesquisa",
      description: "Problema, justificativa, hipótese, objetivos, metodologia, materiais e resultados esperados.",
    },
    {
      icon: Users,
      title: "Equipe vinculada",
      description: "Alunos e professores conectados ao projeto, com papéis claros para colaboração.",
    },
    {
      icon: CalendarDays,
      title: "Cronograma",
      description: "Atividades, responsáveis, prazos, situação e percentual de execução.",
    },
    {
      icon: FileText,
      title: "Diário e entregas",
      description: "Registro de andamento, dificuldades, soluções, relatórios, artigos, protótipos e apresentação final.",
    },
    {
      icon: BarChart3,
      title: "Indicadores",
      description: "Visão gerencial com projetos ativos, atrasos, participação, produção científica e evolução.",
    },
  ];

  return (
    <section className="section-padding bg-white">
      <div className="container">
        <div className="text-center mb-12">
          <span className="inline-flex max-w-full items-center justify-center gap-2 px-3 py-1.5 rounded-xl sm:rounded-full bg-[#24B68E]/10 text-[#24B68E] text-sm font-700 mb-4 whitespace-normal">
            <Logo className="w-3.5 h-3.5" />
            Fluxo LMPP
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-800 text-[#1F2937] mb-4 break-words">
            Da proposta ao encerramento, tudo fica rastreável
          </h2>
          <p className="text-[#6B7280] text-lg max-w-2xl mx-auto leading-relaxed">
            O site apresenta o fluxo de pesquisa com linguagem simples para alunos e profundidade suficiente
            para o professor enxergar controle, histórico e indicadores.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {flow.map((item) => (
            <div key={item.title} className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] p-5">
              <div className="w-11 h-11 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center mb-4">
                <item.icon className="w-5 h-5 text-[#24B68E]" />
              </div>
              <h3 className="font-800 text-[#1F2937] text-base mb-2">{item.title}</h3>
              <p className="text-sm text-[#6B7280] leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProfessorSection() {
  const { isAuthenticated } = useAuth();
  const items = [
    "Aprovação de propostas enviadas por alunos",
    "Acompanhamento de prazos, entregas e status",
    "Base para diário de bordo, relatórios e evidências",
    "Indicadores de produção, participação e encerramento",
  ];

  return (
    <section className="section-padding bg-[#111827]">
      <div className="container">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-white text-sm font-700 mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              Área do professor
            </span>
            <h2 className="text-3xl lg:text-4xl font-800 text-white mb-4">
              A parte administrativa aparece onde ela faz sentido
            </h2>
            <p className="text-white/70 text-base leading-relaxed">
              Para o aluno, o Nexus Academic mostra oportunidade e pertencimento. Para o professor,
              organiza aprovação, orientação, acompanhamento e indicadores do projeto.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-white/10">
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#F3F9F6] flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4 text-[#24B68E]" />
                  </div>
                  <p className="text-sm font-600 text-[#1F2937] leading-relaxed">{item}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={isAuthenticated ? "/aprovacoes" : "/login"}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#24B68E] text-white rounded-full font-700 text-sm hover:bg-[#1E9A78] transition-colors"
              >
                {isAuthenticated ? "Revisar propostas" : "Entrar como professor"} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={isAuthenticated ? "/dashboard" : "/sobre"}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#E5E7EB] text-[#1F2937] rounded-full font-700 text-sm hover:bg-[#F9FAFB] transition-colors"
              >
                {isAuthenticated ? "Ver indicadores" : "Ver estrutura"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    { number: "01", title: "Aluno propõe ou encontra uma vaga", description: "Ideias podem nascer do aluno ou de projetos já abertos por professores." },
    { number: "02", title: "Professor revisa", description: "A proposta passa por análise, ajustes e aprovação antes de virar projeto oficial." },
    { number: "03", title: "Equipe executa", description: "O projeto ganha equipe, cronograma, tarefas, registros de andamento e entregas." },
    { number: "04", title: "Resultados aparecem", description: "Relatórios, artigos, protótipos e indicadores fortalecem a apresentação institucional." },
  ];

  return (
    <section className="section-padding bg-[#F3F9F6]">
      <div className="container">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white text-[#24B68E] text-sm font-700 mb-4">
            <Lightbulb className="w-3.5 h-3.5" />
            Jornada simples
          </span>
          <h2 className="text-3xl lg:text-4xl font-800 text-[#1F2937] mb-4">
            Completo para a gestão, leve para participar
          </h2>
          <p className="text-[#6B7280] text-lg max-w-xl mx-auto">
            A complexidade fica organizada no sistema; a experiência do aluno continua direta e convidativa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((step, i) => (
            <div key={step.number} className={`relative fade-up stagger-${i + 1}`}>
              <div className="bg-white rounded-xl border border-[#D8EFE7] p-5 h-full">
                <div className="w-12 h-12 rounded-xl bg-[#24B68E] text-white font-900 text-lg flex items-center justify-center mb-4">
                  {step.number}
                </div>
                <h3 className="font-800 text-[#1F2937] text-base mb-2">{step.title}</h3>
                <p className="text-sm text-[#6B7280] leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  const { isAuthenticated } = useAuth();

  return (
    <section className="section-padding" style={{ backgroundColor: "#24B68E" }}>
      <div className="container text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl lg:text-4xl font-800 text-white mb-4">
            Uma ideia pronta para ser apresentada, testada e evoluída
          </h2>
          <p className="text-white/80 text-lg mb-8 leading-relaxed">
            O Nexus Academic já mostra valor para o aluno e estrutura para o professor:
            atração, proposta, aprovação, acompanhamento e indicadores em um só caminho.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href={isAuthenticated ? "/projetos" : "/registro"}
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-white text-[#24B68E] rounded-full font-700 text-sm shadow-lg hover:bg-[#F9FAFB] transition-all duration-200 active:scale-[0.97]"
            >
              {isAuthenticated ? "Ver projetos" : "Criar conta"}
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              href={isAuthenticated ? "/dashboard" : "/sobre"}
              className="inline-flex items-center gap-2 px-8 py-3.5 border-2 border-white/40 text-white rounded-full font-700 text-sm hover:bg-white/10 transition-all duration-200 active:scale-[0.97]"
            >
              {isAuthenticated ? "Ver painel" : "Ver estrutura"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <AppLayout transparentNav hideFooter={false}>
      <HeroSection />
      <StudentAttractionSection />
      <ResearchFlowSection />
      <ProfessorSection />
      <HowItWorksSection />
      <CTASection />
    </AppLayout>
  );
}
