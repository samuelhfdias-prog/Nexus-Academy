import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { PageLoader } from "./components/PageLoader";
import { RouteEffects } from "./components/RouteEffects";
import { DemoBanner } from "./components/DemoBanner";
import Home from "./pages/Home";

/*
 * Code splitting por rota: cada página é baixada só quando acessada.
 * A Home fica no pacote principal por ser a página de entrada mais comum.
 */
const Projects = lazy(() => import("./pages/Projects"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const ProjectForm = lazy(() => import("./pages/ProjectForm"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const Skills = lazy(() => import("./pages/Skills"));
const About = lazy(() => import("./pages/About"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const MinhasPropostas = lazy(() => import("./pages/MinhasPropostas"));
const ProjectApprovals = lazy(() => import("./pages/ProjectApprovals"));
const MinhasHoras = lazy(() => import("./pages/MinhasHoras"));
const ProjectFinance = lazy(() => import("./pages/ProjectFinance"));
const ProjectHours = lazy(() => import("./pages/ProjectHours"));
const VerificarRelatorio = lazy(() => import("./pages/VerificarRelatorio"));
const Indicadores = lazy(() => import("./pages/Indicadores"));
const Privacidade = lazy(() => import("./pages/Privacidade"));

function Router() {
  return (
    <Switch>
      {/* Public routes */}
      <Route path="/" component={Home} />
      <Route path="/projetos" component={Projects} />
      <Route path="/sobre" component={About} />
      <Route path="/privacidade" component={Privacidade} />
      <Route path="/competencias" component={Skills} />
      <Route path="/login" component={Login} />
      <Route path="/registro" component={Register} />
      <Route path="/esqueci-senha" component={ForgotPassword} />
      <Route path="/redefinir-senha" component={ResetPassword} />
      {/* Verificação pública de comprovantes (QR Code do PDF) */}
      <Route path="/verificar/:codigo" component={VerificarRelatorio} />

      {/* IMPORTANT: rotas estáticas /projetos/* devem vir ANTES de /projetos/:id
          para que o wouter não capture "novo" e "editar" como parâmetros dinâmicos */}
      <Route path="/projetos/novo">
        <ProtectedRoute allowedRoles={["professor", "admin"]}>
          <ProjectForm />
        </ProtectedRoute>
      </Route>
      {/* Qualquer usuário logado: o backend decide se é o responsável (pode ser um aluno). */}
      <Route path="/projetos/:id/editar">
        <ProtectedRoute>
          <ProjectForm />
        </ProtectedRoute>
      </Route>

      {/* O servidor restringe financeiro/horas ao responsável e administradores. */}
      <Route path="/projetos/:id/financeiro">
        <ProtectedRoute>
          <ProjectFinance />
        </ProtectedRoute>
      </Route>
      <Route path="/projetos/:id/horas">
        <ProtectedRoute>
          <ProjectHours />
        </ProtectedRoute>
      </Route>

      {/* Rota dinâmica — deve ficar APÓS as estáticas */}
      <Route path="/projetos/:id" component={ProjectDetail} />

      {/* Protected: any authenticated user */}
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

      <Route path="/minhas-horas">
        <ProtectedRoute>
          <MinhasHoras />
        </ProtectedRoute>
      </Route>

      {/* Protected: aluno only – gerenciar propostas */}
      <Route path="/minhas-propostas">
        <ProtectedRoute allowedRoles={["aluno"]}>
          <MinhasPropostas />
        </ProtectedRoute>
      </Route>

      {/* Protected: professor or admin – revisão de propostas */}
      <Route path="/aprovacoes">
        <ProtectedRoute allowedRoles={["professor", "admin"]}>
          <ProjectApprovals />
        </ProtectedRoute>
      </Route>

      {/* Protected: professor or admin – indicadores e alertas */}
      <Route path="/indicadores">
        <ProtectedRoute allowedRoles={["professor", "admin"]}>
          <Indicadores />
        </ProtectedRoute>
      </Route>

      {/* Protected: admin only */}
      <Route path="/admin">
        <ProtectedRoute allowedRoles={["admin"]}>
          <Admin />
        </ProtectedRoute>
      </Route>

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <RouteEffects />
          <DemoBanner />
          <Suspense fallback={<PageLoader />}>
            <Router />
          </Suspense>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
