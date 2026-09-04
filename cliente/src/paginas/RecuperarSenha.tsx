import { AppLayout } from "@cliente/componentes/layout/AppLayout";
import { Button } from "@cliente/componentes/ui/button";
import { Input } from "@cliente/componentes/ui/input";
import { Label } from "@cliente/componentes/ui/label";
import { trpc } from "@cliente/biblioteca/trpc";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";

export default function RecuperarSenha() {
  const [email, setEmail] = useState("");
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const mutation = trpc.phase4.requestPasswordReset.useMutation({
    onSuccess: (result) => {
      setSent(true);
      setPreviewToken(result.previewToken ?? null);
      toast.success("Se o e-mail estiver cadastrado, enviaremos as instruções.");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AppLayout>
      <main className="min-h-screen bg-background pt-28 pb-16">
        <div className="container max-w-lg">
          <Link
            href="/login"
            className="mb-6 inline-flex items-center gap-2 text-sm font-700 text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao login
          </Link>

          <section className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Mail className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-800 text-foreground">
              Recuperar senha
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Informe seu e-mail institucional para receber um link seguro de
              redefinição.
            </p>

            <form
              className="mt-6 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                mutation.mutate({ email });
              }}
            >
              <div>
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="seu.email@fatec.sp.gov.br"
                  className="mt-1 rounded-xl"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="w-full rounded-xl bg-primary font-800 text-white hover:bg-primary/90"
              >
                {mutation.isPending ? "Enviando..." : "Enviar instruções"}
              </Button>
            </form>

            {sent && (
              <div className="mt-5 rounded-xl border border-primary/20 bg-secondary p-4 text-sm text-foreground">
                <div className="flex gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-800">Solicitação registrada.</p>
                    <p className="mt-1 text-muted-foreground">
                      Por segurança, a mensagem é neutra mesmo quando o e-mail
                      não existe na base.
                    </p>
                    {previewToken && (
                      <Link
                        href={`/redefinir-senha?token=${encodeURIComponent(previewToken)}`}
                        className="mt-3 inline-flex font-800 text-primary"
                      >
                        Abrir redefinição local
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </AppLayout>
  );
}
