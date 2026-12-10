import { Link } from "wouter";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";

/**
 * Aviso para quem ainda não declarou ciência da versão atual da política
 * (contas antigas ou política alterada). Não bloqueia o uso: a base legal do
 * tratamento não é o consentimento, então o aviso informa e registra a ciência.
 */
export function PrivacyNotice() {
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const { data } = trpc.privacy.status.useQuery(undefined, {
    enabled: isAuthenticated,
    staleTime: 5 * 60_000,
  });
  const accept = trpc.privacy.accept.useMutation({
    onSuccess: () => {
      utils.privacy.status.invalidate();
      toast.success("Obrigado! Ciência registrada.");
    },
    onError: err => toast.error(err.message),
  });

  if (!isAuthenticated || !data?.needsAcceptance) return null;

  return (
    <section
      aria-label="Aviso de privacidade"
      className="border-b border-brand-500/20 bg-secondary"
    >
      <div className="container flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm text-foreground">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
            aria-hidden="true"
          />
          <span>
            {data.acceptedVersion
              ? "A Política de Privacidade foi atualizada."
              : "Conheça a Política de Privacidade do Nexus."}{" "}
            <Link
              href="/privacidade"
              className="font-semibold text-brand-700 underline underline-offset-2"
            >
              Ler a política
            </Link>
          </span>
        </p>
        <Button
          size="sm"
          className="shrink-0 rounded-xl bg-brand-700 text-white hover:bg-brand-800"
          disabled={accept.isPending}
          onClick={() => accept.mutate({ version: data.version })}
        >
          Li e estou ciente
        </Button>
      </div>
    </section>
  );
}
