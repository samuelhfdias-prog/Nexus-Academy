import { Toaster } from "@cliente/componentes/ui/sonner";
import { TooltipProvider } from "@cliente/componentes/ui/tooltip";
import React, { lazy, Suspense, useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./componentes/ErrorBoundary";
import { ThemeProvider } from "./funcionalidades/tema/ThemeContext";
import { ProtectedRoute } from "./componentes/auth/ProtectedRoute";

const Home = lazy(() => import("./paginas/Home"));
const Projects = lazy(() => import("./paginas/Projects"));
const ProjectDetail = lazy(() => import("./paginas/ProjectDetail"));
const ProjectForm = lazy(() => import("./paginas/ProjectForm"));
const Dashboard = lazy(() => import("./paginas/Dashboard"));
const Profile = lazy(() => import("./paginas/Profile"));
const Admin = lazy(() => import("./paginas/Admin"));
const Skills = lazy(() => import("./paginas/Skills"));
const Editais = lazy(() => import("./paginas/Editais"));
const Compatibilidade = lazy(() => import("./paginas/Compatibilidade"));
const GestaoAcademica = lazy(() => import("./paginas/GestaoAcademica"));
const About = lazy(() => import("./paginas/About"));
const Privacidade = lazy(() => import("./paginas/Privacidade"));
const Login = lazy(() => import("./paginas/Login"));
const Register = lazy(() => import("./paginas/Register"));
const MinhasPropostas = lazy(() => import("./paginas/MinhasPropostas"));
const Notificacoes = lazy(() => import("./paginas/Notificacoes"));
const PesquisadorPublico = lazy(() => import("./paginas/PesquisadorPublico"));
const Pesquisadores = lazy(() => import("./paginas/Pesquisadores"));
const ProjetoOperacional = lazy(() => import("./paginas/ProjetoOperacional"));
const ProjectApprovals = lazy(() => import("./paginas/ProjectApprovals"));
const RecuperarSenha = lazy(() => import("./paginas/RecuperarSenha"));
const RedefinirSenha = lazy(() => import("./paginas/RedefinirSenha"));
const NotFound = lazy(() => import("@cliente/paginas/NotFound"));

function getRouteTitle(pathname: string) {
  if (pathname === "/") return "Nexus Academic";
  if (pathname.startsWith("/projetos/") && pathname.endsWith("/operacional")) return "Projeto em acompanhamento";
  if (pathname.startsWith("/projetos/") && pathname.endsWith("/editar")) return "Editar projeto";
  if (pathname.startsWith("/projetos/")) return "Detalhes do projeto";
  if (pathname.startsWith("/pesquisadores/")) return "Perfil público de pesquisador";

  const titles: Record<string, string> = {
    "/admin": "Administração",
    "/aprovacoes": "Aprovações",
    "/compatibilidade": "Projetos compatíveis",
    "/competencias": "Competências",
    "/dashboard": "Painel",
    "/editais": "Editais e chamadas",
    "/gestao": "Gestão acadêmica",
    "/login": "Entrar",
    "/minhas-propostas": "Minhas propostas",
    "/notificacoes": "Notificações",
    "/perfil": "Meu perfil",
    "/pesquisadores": "Pesquisadores",
    "/privacidade": "Privacidade e LGPD",
    "/projetos": "Projetos",
    "/projetos/novo": "Novo projeto",
    "/recuperar-senha": "Recuperar senha",
    "/redefinir-senha": "Redefinir senha",
    "/registro": "Criar conta",
    "/sobre": "Sobre o Nexus Academic",
  };

  return titles[pathname] ?? "Página não encontrada";
}

function PageFallback() {
  return (
    <div className="min-h-screen bg-background px-4 pt-28">
      <div className="container space-y-4" role="status" aria-live="polite">
        <div className="h-8 w-64 max-w-full animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-32 animate-pulse rounded-xl border border-border bg-card" />
          <div className="h-32 animate-pulse rounded-xl border border-border bg-card" />
          <div className="h-32 animate-pulse rounded-xl border border-border bg-card" />
        </div>
        <span className="sr-only">Carregando a próxima tela.</span>
      </div>
    </div>
  );
}

function Router() {
  const [location] = useLocation();

  useEffect(() => {
    const pathname = location.split("?")[0] || "/";
    document.title = `${getRouteTitle(pathname)} | Nexus Academic`;
  }, [location]);

  return (
    <Suspense fallback={<PageFallback />}>
      <Switch>
        {/* Rotas públicas */}
        <Route path="/"><Home /></Route>
        <Route path="/projetos"><Projects /></Route>
        <Route path="/sobre"><About /></Route>
        <Route path="/privacidade"><Privacidade /></Route>
        <Route path="/editais"><Editais /></Route>
        <Route path="/pesquisadores"><Pesquisadores /></Route>
        <Route path="/pesquisadores/:id"><PesquisadorPublico /></Route>
        <Route path="/competencias"><Skills /></Route>
        <Route path="/login"><Login /></Route>
        <Route path="/registro"><Register /></Route>
        <Route path="/recuperar-senha"><RecuperarSenha /></Route>
        <Route path="/redefinir-senha"><RedefinirSenha /></Route>

        {/* IMPORTANT: rotas estáticas /projetos/* devem vir ANTES de /projetos/:id
            para que o wouter não capture "novo" e "editar" como parâmetros dinâmicos */}
        <Route path="/projetos/novo">
          <ProtectedRoute allowedRoles={["professor", "admin"]}>
            <ProjectForm />
          </ProtectedRoute>
        </Route>
        <Route path="/projetos/:id/editar">
          <ProtectedRoute>
            <ProjectForm />
          </ProtectedRoute>
        </Route>
        <Route path="/projetos/:id/operacional">
          <ProtectedRoute>
            <ProjetoOperacional />
          </ProtectedRoute>
        </Route>

        {/* Rota dinâmica — deve ficar APÓS as estáticas */}
        <Route path="/projetos/:id"><ProjectDetail /></Route>

        {/* Rotas protegidas: qualquer usuário autenticado */}
        <Route path="/dashboard">
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        </Route>
        <Route path="/perfil">
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        </Route>
        <Route path="/notificacoes">
          <ProtectedRoute>
            <Notificacoes />
          </ProtectedRoute>
        </Route>
        <Route path="/compatibilidade">
          <ProtectedRoute allowedRoles={["aluno"]}>
            <Compatibilidade />
          </ProtectedRoute>
        </Route>

        {/* Rotas protegidas: apenas alunos gerenciam propostas */}
        <Route path="/minhas-propostas">
          <ProtectedRoute allowedRoles={["aluno"]}>
            <MinhasPropostas />
          </ProtectedRoute>
        </Route>

        {/* Rotas protegidas: professor ou admin revisa propostas */}
        <Route path="/aprovacoes">
          <ProtectedRoute allowedRoles={["professor", "admin"]}>
            <ProjectApprovals />
          </ProtectedRoute>
        </Route>
        <Route path="/gestao">
          <ProtectedRoute allowedRoles={["professor", "admin"]}>
            <GestaoAcademica />
          </ProtectedRoute>
        </Route>

        {/* Rotas protegidas: apenas admin */}
        <Route path="/admin">
          <ProtectedRoute allowedRoles={["admin"]}>
            <Admin />
          </ProtectedRoute>
        </Route>

        <Route path="/404"><NotFound /></Route>
        <Route><NotFound /></Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
