import { useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { checkPasswordPolicy } from "@shared/password";
import { trpc } from "@/lib/trpc";
import { AuthCard } from "@/components/auth/AuthCard";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";

/** Criação de nova senha a partir do link recebido por e-mail (?token=…). */
export default function ResetPassword() {
  const search = useSearch();
  const token = useMemo(
    () => new URLSearchParams(search).get("token") ?? "",
    [search]
  );
  const [, navigate] = useLocation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = trpc.auth.resetPassword.useMutation({
    onError: e => setError(e.message),
  });

  const policy = checkPasswordPolicy(password);
  const mismatch = confirm.length > 0 && confirm !== password;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!policy.ok) return setError(policy.errors[0]);
    if (password !== confirm) return setError("As senhas não coincidem.");
    reset.mutate({ token, password });
  };

  if (!token) {
    return (
      <AuthCard
        title="Link incompleto"
        subtitle="Este endereço não contém um link de redefinição válido."
      >
        <Link
          href="/esqueci-senha"
          className="text-sm font-semibold text-[#1E9A78] hover:underline"
        >
          Pedir um novo link
        </Link>
      </AuthCard>
    );
  }

  if (reset.isSuccess) {
    return (
      <AuthCard title="Senha alterada">
        <div
          role="status"
          className="mt-4 flex gap-3 p-4 rounded-xl bg-[#F3F9F6] border border-[#24B68E]/30"
        >
          <CheckCircle2
            className="w-5 h-5 text-[#1E9A78] flex-shrink-0"
            aria-hidden="true"
          />
          <p className="text-sm text-[#1F2937]">
            Sua senha foi alterada e, por segurança, todas as sessões abertas
            foram encerradas.
          </p>
        </div>
        <button
          onClick={() => navigate("/login")}
          className="mt-6 w-full py-3 rounded-xl bg-[#1E9A78] text-white font-bold text-sm hover:bg-[#178466]"
        >
          Entrar com a nova senha
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar nova senha"
      subtitle="Escolha uma senha que você não usa em outros sites."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {error}{" "}
            {/inválido|expirou/i.test(error) && (
              <Link href="/esqueci-senha" className="font-semibold underline">
                Pedir novo link
              </Link>
            )}
          </div>
        )}
        <div>
          <label
            htmlFor="new-password"
            className="block text-sm font-semibold text-[#374151] mb-1.5"
          >
            Nova senha
          </label>
          <div className="relative">
            <Lock
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              id="new-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              aria-describedby="new-password-help"
              className="w-full pl-10 pr-11 py-3 rounded-xl border border-[#D1D5DB] bg-white text-sm outline-none focus:border-[#24B68E] focus:ring-2 focus:ring-[#24B68E]/30"
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              aria-label={show ? "Ocultar senha" : "Mostrar senha"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#1F2937]"
            >
              {show ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <PasswordStrengthMeter id="new-password-help" password={password} />
        </div>
        <div>
          <label
            htmlFor="confirm-password"
            className="block text-sm font-semibold text-[#374151] mb-1.5"
          >
            Confirme a nova senha
          </label>
          <input
            id="confirm-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            aria-invalid={mismatch || undefined}
            aria-describedby={mismatch ? "confirm-error" : undefined}
            className="w-full px-4 py-3 rounded-xl border border-[#D1D5DB] bg-white text-sm outline-none focus:border-[#24B68E] focus:ring-2 focus:ring-[#24B68E]/30"
          />
          {mismatch && (
            <p id="confirm-error" className="mt-1.5 text-xs text-red-600">
              As senhas não coincidem.
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={reset.isPending || !policy.ok || password !== confirm}
          className="w-full py-3 rounded-xl bg-[#1E9A78] text-white font-bold text-sm hover:bg-[#178466] disabled:opacity-60 transition-colors"
        >
          {reset.isPending ? "Salvando…" : "Salvar nova senha"}
        </button>
      </form>
    </AuthCard>
  );
}
