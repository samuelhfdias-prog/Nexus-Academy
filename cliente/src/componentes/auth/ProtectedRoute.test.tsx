import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProtectedRoute } from "./ProtectedRoute";

type AuthState = {
  isAuthenticated: boolean;
  loading: boolean;
  user: { role: "aluno" | "professor" | "admin" } | null;
};

let authState: AuthState = {
  isAuthenticated: false,
  loading: false,
  user: null,
};

vi.mock("@cliente/funcionalidades/autenticacao/useAuth", () => ({
  useAuth: () => authState,
}));

describe("ProtectedRoute", () => {
  beforeEach(() => {
    authState = {
      isAuthenticated: false,
      loading: false,
      user: null,
    };
    window.history.pushState({}, "", "/area-protegida");
  });

  it("mostra estado de carregamento acessível enquanto verifica acesso", () => {
    authState = {
      isAuthenticated: false,
      loading: true,
      user: null,
    };

    render(
      <ProtectedRoute>
        <div>Conteúdo protegido</div>
      </ProtectedRoute>
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Verificando seu acesso."
    );
    expect(screen.queryByText("Conteúdo protegido")).not.toBeInTheDocument();
  });

  it("redireciona visitante para login local", async () => {
    render(
      <ProtectedRoute>
        <div>Conteúdo protegido</div>
      </ProtectedRoute>
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
  });

  it("redireciona usuário autenticado sem papel permitido", async () => {
    authState = {
      isAuthenticated: true,
      loading: false,
      user: { role: "aluno" },
    };

    render(
      <ProtectedRoute allowedRoles={["professor"]} fallback="/dashboard">
        <div>Área do professor</div>
      </ProtectedRoute>
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe("/dashboard");
    });
    expect(screen.queryByText("Área do professor")).not.toBeInTheDocument();
  });

  it("renderiza conteúdo quando o papel é permitido", () => {
    authState = {
      isAuthenticated: true,
      loading: false,
      user: { role: "professor" },
    };

    render(
      <ProtectedRoute allowedRoles={["professor", "admin"]}>
        <div>Área do professor</div>
      </ProtectedRoute>
    );

    expect(screen.getByText("Área do professor")).toBeInTheDocument();
  });
});
