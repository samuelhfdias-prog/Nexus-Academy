import { cn } from "@/lib/utils";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Captura erros de renderização. O stack trace só aparece em desenvolvimento:
 * em produção ele expunha detalhes internos do bundle ao usuário.
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV)
      console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main
        role="alert"
        className="flex items-center justify-center min-h-screen p-8 bg-background"
      >
        <div className="flex flex-col items-center text-center w-full max-w-2xl p-8">
          <AlertTriangle
            size={48}
            className="text-destructive mb-6 flex-shrink-0"
            aria-hidden="true"
          />

          <h1 className="text-xl font-bold mb-2">Algo deu errado</h1>
          <p className="text-muted-foreground mb-6">
            Ocorreu um erro inesperado ao exibir esta página. Tente novamente;
            se o problema continuar, volte à página inicial.
          </p>

          {import.meta.env.DEV && (
            <div className="p-4 w-full rounded bg-muted overflow-auto mb-6 text-left">
              <pre className="text-sm text-muted-foreground whitespace-break-spaces">
                {this.state.error?.stack}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap gap-3 justify-center">
            <button
              onClick={() => window.location.reload()}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg",
                "bg-primary text-primary-foreground hover:opacity-90 cursor-pointer"
              )}
            >
              <RotateCcw size={16} aria-hidden="true" />
              Tentar novamente
            </button>
            <a
              href="/"
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border hover:bg-muted"
            >
              <Home size={16} aria-hidden="true" />
              Página inicial
            </a>
          </div>
        </div>
      </main>
    );
  }
}

export default ErrorBoundary;
