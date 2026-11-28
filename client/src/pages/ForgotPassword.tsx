import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { ArrowLeft, Mail, MailCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { AuthCard } from "@/components/auth/AuthCard";

/**
 * Pedido de redefinição de senha.
 * A resposta é sempre a mesma, exista ou não a conta (não revela e-mails cadastrados).
 */
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: () => setSent(true),
    onError: e => setError(e.message),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    request.mutate({ email });
  };

  if (sent) {
    return (
      <AuthCard title="Verifique seu e-mail">
        <div
          role="status"
          className="mt-4 p-4 rounded-xl bg-secondary border border-brand-500/30 flex gap-3"
        >
          <MailCheck
            className="w-5 h-5 text-brand-700 flex-shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-sm text-foreground">
            Se houver uma conta com <strong>{email}</strong>, você vai receber
            um link para criar uma nova senha. O link vale por 30 minutos.
            Confira também a caixa de spam.
          </p>
        </div>
        <p className="text-sm text-muted-foreground mt-4">
          Não recebeu? Um administrador da plataforma também pode gerar o link
          para você.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Voltar para o
          login
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Esqueci minha senha"
      subtitle="Informe seu e-mail e enviaremos um link para criar uma nova senha."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && (
          <p
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-semibold text-foreground mb-1.5"
          >
            E-mail
          </label>
          <div className="relative">
            <Mail
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="seu.email@fatec.sp.gov.br"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-white text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={request.isPending || !email}
          className="w-full py-3 rounded-xl bg-brand-700 text-white font-bold text-sm hover:bg-brand-800 disabled:opacity-60 transition-colors"
        >
          {request.isPending ? "Enviando…" : "Enviar link"}
        </button>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Voltar para o
          login
        </Link>
      </form>
    </AuthCard>
  );
}
