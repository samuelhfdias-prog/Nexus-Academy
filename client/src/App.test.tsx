import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import App from "./App";

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    error: null,
    isAuthenticated: false,
    loading: false,
    logout: vi.fn(),
    refresh: vi.fn(),
    user: null,
  }),
}));

vi.mock("@/components/ui/sonner", () => ({
  Toaster: () => null,
}));

vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./contexts/ThemeContext", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./components/ErrorBoundary", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./pages/Home", () => ({ default: () => <div>Página inicial</div> }));
vi.mock("./pages/Projects", () => ({ default: () => <div>Projetos</div> }));
vi.mock("./pages/ProjectDetail", () => ({
  default: () => <div>Detalhe do projeto</div>,
}));
vi.mock("./pages/ProjectForm", () => ({
  default: () => <div>Formulário de projeto</div>,
}));
vi.mock("./pages/Dashboard", () => ({ default: () => <div>Painel</div> }));
vi.mock("./pages/Profile", () => ({ default: () => <div>Perfil</div> }));
vi.mock("./pages/Admin", () => ({ default: () => <div>Administração</div> }));
vi.mock("./pages/Skills", () => ({ default: () => <div>Competências</div> }));
vi.mock("./pages/About", () => ({ default: () => <div>Sobre</div> }));
vi.mock("./pages/Login", () => ({ default: () => <div>Login</div> }));
vi.mock("./pages/Register", () => ({ default: () => <div>Cadastro</div> }));
vi.mock("./pages/MinhasPropostas", () => ({
  default: () => <div>Minhas propostas</div>,
}));
vi.mock("./pages/ProjectApprovals", () => ({
  default: () => <div>Aprovações</div>,
}));
vi.mock("./pages/NotFound", () => ({
  default: () => <div>Página não encontrada</div>,
}));

describe("rotas protegidas", () => {
  it("redireciona visitante que tenta editar projeto pela URL", async () => {
    window.history.pushState({}, "", "/projetos/42/editar");

    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
    expect(screen.getByText("Login")).toBeInTheDocument();
    expect(screen.queryByText("Formulário de projeto")).not.toBeInTheDocument();
  });
});
