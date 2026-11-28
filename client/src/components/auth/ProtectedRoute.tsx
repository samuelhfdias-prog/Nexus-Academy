import { useAuth } from "@/_core/hooks/useAuth";
import { Loader2 } from "lucide-react";
import { Redirect } from "wouter";
import { loginUrlWithNext } from "@/const";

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
 * - Verifica o papel do usuário para rotas com restrição de acesso.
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
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-brand-700 animate-spin" />
          <p className="text-sm text-muted-foreground font-semibold">
            Verificando acesso…
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirecionar para login local em vez de OAuth externo
    return (
      <Redirect
        to={loginUrlWithNext(window.location.pathname + window.location.search)}
      />
    );
  }

  if (
    allowedRoles.length > 0 &&
    user &&
    !allowedRoles.includes(user.role as "aluno" | "professor" | "admin")
  ) {
    return <Redirect to={fallback} />;
  }

  return <>{children}</>;
}
