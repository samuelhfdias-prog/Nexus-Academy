import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import App from "./App";

vi.mock("@cliente/funcionalidades/autenticacao/useAuth", () => ({
  useAuth: () => ({
    error: null,
    isAuthenticated: false,
    loading: false,
    logout: vi.fn(),
    refresh: vi.fn(),
    user: null,
  }),
}));

vi.mock("@cliente/componentes/ui/sonner", () => ({
  Toaster: () => null,
}));

vi.mock("@cliente/componentes/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./funcionalidades/tema/ThemeContext", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./componentes/ErrorBoundary", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./paginas/Home", () => ({ default: () => <div>Página inicial</div> }));
vi.mock("./paginas/Projects", () => ({ default: () => <div>Projetos</div> }));
vi.mock("./paginas/ProjectDetail", () => ({
  default: () => <div>Detalhe do projeto</div>,
}));
vi.mock("./paginas/ProjectForm", () => ({
  default: () => <div>Formulário de projeto</div>,
}));
vi.mock("./paginas/Dashboard", () => ({ default: () => <div>Painel</div> }));
vi.mock("./paginas/Profile", () => ({ default: () => <div>Perfil</div> }));
vi.mock("./paginas/Admin", () => ({ default: () => <div>Administração</div> }));
vi.mock("./paginas/Skills", () => ({ default: () => <div>Competências</div> }));
vi.mock("./paginas/About", () => ({ default: () => <div>Sobre</div> }));
vi.mock("./paginas/Login", () => ({ default: () => <div>Login</div> }));
vi.mock("./paginas/Register", () => ({ default: () => <div>Cadastro</div> }));
vi.mock("./paginas/MinhasPropostas", () => ({
  default: () => <div>Minhas propostas</div>,
}));
vi.mock("./paginas/ProjectApprovals", () => ({
  default: () => <div>Aprovações</div>,
}));
vi.mock("./paginas/NotFound", () => ({
  default: () => <div>Página não encontrada</div>,
}));

describe("rotas protegidas", () => {
  it("redireciona visitante que tenta editar projeto pela URL", async () => {
    window.history.pushState({}, "", "/projetos/42/editar");

    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
    expect(await screen.findByText("Login")).toBeInTheDocument();
    expect(screen.queryByText("Formulário de projeto")).not.toBeInTheDocument();
  });
});
