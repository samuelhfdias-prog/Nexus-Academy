import { Toaster } from "@cliente/componentes/ui/sonner";
import { TooltipProvider } from "@cliente/componentes/ui/tooltip";
import NotFound from "@cliente/paginas/NotFound";
import React from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./componentes/ErrorBoundary";
import { ThemeProvider } from "./funcionalidades/tema/ThemeContext";
import { ProtectedRoute } from "./componentes/auth/ProtectedRoute";
import Home from "./paginas/Home";
import Projects from "./paginas/Projects";
import ProjectDetail from "./paginas/ProjectDetail";
import ProjectForm from "./paginas/ProjectForm";
import Dashboard from "./paginas/Dashboard";
import Profile from "./paginas/Profile";
import Admin from "./paginas/Admin";
import Skills from "./paginas/Skills";
import Editais from "./paginas/Editais";
import Compatibilidade from "./paginas/Compatibilidade";
import GestaoAcademica from "./paginas/GestaoAcademica";
import About from "./paginas/About";
import Login from "./paginas/Login";
import Register from "./paginas/Register";
import MinhasPropostas from "./paginas/MinhasPropostas";
import Notificacoes from "./paginas/Notificacoes";
import PesquisadorPublico from "./paginas/PesquisadorPublico";
import Pesquisadores from "./paginas/Pesquisadores";
import ProjetoOperacional from "./paginas/ProjetoOperacional";
import ProjectApprovals from "./paginas/ProjectApprovals";
import RecuperarSenha from "./paginas/RecuperarSenha";
import RedefinirSenha from "./paginas/RedefinirSenha";

function Router() {
  return (
    <Switch>
      {/* Rotas públicas */}
      <Route path="/" component={Home} />
      <Route path="/projetos" component={Projects} />
      <Route path="/sobre" component={About} />
      <Route path="/editais" component={Editais} />
      <Route path="/pesquisadores" component={Pesquisadores} />
      <Route path="/pesquisadores/:id" component={PesquisadorPublico} />
      <Route path="/competencias" component={Skills} />
      <Route path="/login" component={Login} />
      <Route path="/registro" component={Register} />
      <Route path="/recuperar-senha" component={RecuperarSenha} />
      <Route path="/redefinir-senha" component={RedefinirSenha} />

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
      <Route path="/projetos/:id" component={ProjectDetail} />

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

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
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
