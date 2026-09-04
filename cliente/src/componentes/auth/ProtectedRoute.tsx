import { useAuth } from "@cliente/funcionalidades/autenticacao/useAuth";
import React from "react";
import { Redirect } from "wouter";

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Roles allowed to access this route. If empty, any authenticated user is allowed. */
  allowedRoles?: Array<"aluno" | "professor" | "admin">;
  /** Redirect path when access is denied (defaults to "/") */
  fallback?: string;
}

/**
 * Route guard that enforces authentication and optional role-based access.
 *
 * Segurança:
 * - Redireciona para /login (autenticação local) em vez de OAuth externo.
 * - Verifica papel do utilizador para rotas com restrição de acesso.
 *
 * Usage:
 *   <ProtectedRoute allowedRoles={["admin"]}>
 *     <AdminPage />
 *   </ProtectedRoute>
 */
export function ProtectedRoute({
  children,
  allowedRoles = [],
  fallback = "/",
}: ProtectedRouteProps) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-full max-w-md space-y-4 px-6" role="status" aria-live="polite">
          <div className="h-7 w-40 animate-pulse rounded-xl bg-muted" />
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-4 h-4 w-4/5 animate-pulse rounded bg-muted" />
            <div className="mb-2 h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
          <span className="sr-only">Verificando seu acesso.</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirecionar para login local em vez de OAuth externo
    return <Redirect to="/login" />;
  }

  if (allowedRoles.length > 0 && user && !allowedRoles.includes(user.role as "aluno" | "professor" | "admin")) {
    return <Redirect to={fallback} />;
  }

  return <>{children}</>;
}
