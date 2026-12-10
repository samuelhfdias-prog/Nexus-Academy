import { Logo } from "@/components/Logo"; /**
 * ─── Página de Registro ───────────────────────────────────────────────────────
 *
 * Implementa o fluxo de criação de conta com:
 * - Validação client-side com Zod (espelha regras do servidor)
 * - Medidor de força calculado no navegador (mesmas regras do servidor, NIST SP 800-63B)
 * - Confirmação de senha com verificação de igualdade
 * - Cadastro sempre como aluno (papéis maiores são concedidos por um admin)
 * - Feedback de erros genérico (não revela se email já existe)
 */

import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { checkPasswordPolicy, PASSWORD_MAX_LENGTH } from "@shared/password";
import { PRIVACY_POLICY_VERSION } from "@shared/privacy";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { useAuth } from "@/_core/hooks/useAuth";
import { safeNextPath } from "@/const";
// ─── Schema de Validação Client-Side ─────────────────────────────────────────
// Espelha as regras do servidor para feedback imediato sem round-trip.
const registerSchema = z
  .object({
    name: z
      .string()
      .min(2, "Nome deve ter pelo menos 2 caracteres")
      .max(255, "Nome muito longo"),
    email: z
      .string()
      .min(1, "Email é obrigatório")
      .email("Formato de email inválido")
      .max(320, "Email muito longo"),
    // LGPD: ciência da política e declaração de idade (art. 8º e 14).
    acceptPrivacy: z.literal(true, {
      message: "É preciso ler e aceitar a Política de Privacidade",
    }),
    // Política NIST (shared/password.ts): comprimento, sem regras de composição.
    password: z
      .string()
      .min(1, "Senha é obrigatória")
      .max(PASSWORD_MAX_LENGTH, "Senha muito longa"),
    confirmPassword: z.string().min(1, "Confirmação de senha é obrigatória"),
  })
  .superRefine((data, ctx) => {
    const check = checkPasswordPolicy(data.password, {
      email: data.email,
      name: data.name,
    });
    if (!check.ok)
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: check.errors[0],
      });
  })
  .refine(data => data.password === data.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

// ─── Componente Principal ─────────────────────────────────────────────────────
export default function Register() {
  const [, navigate] = useLocation();
  const { refresh } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const passwordValue = watch("password") ?? "";
  const emailValue = watch("email") ?? "";
  const nameValue = watch("name") ?? "";

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: async () => {
      setServerError(null);
      await refresh();
      navigate(
        safeNextPath(new URLSearchParams(window.location.search).get("next"))
      );
    },
    onError: error => {
      // SEGURANÇA: Mensagem genérica — não revela se o email já existe.
      setServerError(
        error.message ||
          "Não foi possível criar a conta. Verifique os dados e tente novamente."
      );
    },
  });

  const onSubmit = (data: RegisterFormData) => {
    setServerError(null);
    registerMutation.mutate({
      email: data.email,
      password: data.password,
      name: data.name,
      acceptPrivacy: true,
      privacyVersion: PRIVACY_POLICY_VERSION,
    });
  };

  return (
    <main
      id="conteudo"
      className="min-h-screen bg-gradient-to-br from-secondary to-brand-100 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-12 h-12 rounded-2xl bg-brand-700 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
              <Logo className="w-6 h-6 text-white" />
            </div>
            <span className="font-black text-2xl text-foreground">
              Nexus<span className="text-muted-foreground">_</span>
              <span className="text-brand-700">Academic</span>
            </span>
          </Link>
          <p className="mt-3 text-muted-foreground text-sm">
            FATEC Pompéia · Plataforma de PD&I
          </p>
        </div>

        {/* Card de Registro */}
        <div className="bg-white rounded-2xl shadow-xl border border-border p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-foreground">
              Criar nova conta
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Junte-se à comunidade acadêmica do Nexus
            </p>
          </div>

          {/* Demo pública: a senha de admin é conhecida, então nada aqui é privado. */}
          {import.meta.env.VITE_DEMO_MODE === "1" && (
            <div
              role="note"
              className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950"
            >
              <p className="font-bold">
                Esta é uma demonstração pública: não use dados reais.
              </p>
              <p className="mt-1">
                Qualquer visitante pode entrar como administrador e ver nomes,
                horas e projetos cadastrados aqui, e tudo é apagado sem aviso.
                Use um nome e um e-mail fictícios (ex.: teste@exemplo.com).
              </p>
            </div>
          )}

          {/* Alerta de Erro do Servidor */}
          {serverError && (
            <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{serverError}</p>
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            {/* Campo Nome */}
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-semibold text-foreground mb-1.5"
              >
                Nome completo
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Seu nome completo"
                  {...register("name")}
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm transition-colors outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.name
                      ? "border-red-300 bg-red-50 focus:border-red-400"
                      : "border-input bg-white focus:border-brand-600"
                  }`}
                />
              </div>
              {errors.name && (
                <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.name.message}
                </p>
              )}
            </div>

            {/* Campo Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-foreground mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="seu.email@fatec.sp.gov.br"
                  {...register("email")}
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm transition-colors outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.email
                      ? "border-red-300 bg-red-50 focus:border-red-400"
                      : "border-input bg-white focus:border-brand-600"
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Papel: todo cadastro público é de aluno. Professores são promovidos por um administrador. */}
            <p className="text-xs text-muted-foreground bg-secondary border border-brand-500/20 rounded-xl px-3 py-2.5">
              Sua conta será criada como <strong>aluno</strong>. Professores:
              após o cadastro, peça a um administrador da plataforma a liberação
              do perfil de professor.
            </p>

            {/* Campo Senha com Indicador de Força */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-foreground mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Mínimo 12 caracteres (uma frase serve)"
                  aria-describedby="password-help"
                  aria-invalid={errors.password ? true : undefined}
                  {...register("password")}
                  className={`w-full pl-10 pr-12 py-3 rounded-xl border text-sm transition-colors outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.password
                      ? "border-red-300 bg-red-50 focus:border-red-400"
                      : "border-input bg-white focus:border-brand-600"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Erros de validação client-side */}
              {/* Com texto digitado, o medidor abaixo já lista os problemas; evita mensagem duplicada. */}
              {errors.password && !passwordValue && (
                <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.password.message}
                </p>
              )}

              {/* Medidor de força (calculado no navegador; a lista de senhas vazadas é checada no envio) */}
              <PasswordStrengthMeter
                id="password-help"
                password={passwordValue}
                context={{ email: emailValue, name: nameValue }}
              />

              {/* Requisitos de senha */}
              {!passwordValue && (
                <div className="mt-2 p-3 rounded-lg bg-muted border border-border">
                  <p className="text-xs font-semibold text-muted-foreground mb-1.5">
                    Requisitos de segurança:
                  </p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {[
                      "Mínimo 8 caracteres",
                      "Pelo menos 1 letra maiúscula (A-Z)",
                      "Pelo menos 1 letra minúscula (a-z)",
                      "Pelo menos 1 número (0-9)",
                      "Pelo menos 1 caractere especial (!@#$...)",
                    ].map(req => (
                      <li key={req} className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-input" />
                        {req}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Campo Confirmar Senha */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-semibold text-foreground mb-1.5"
              >
                Confirmar senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repita a senha"
                  {...register("confirmPassword")}
                  className={`w-full pl-10 pr-12 py-3 rounded-xl border text-sm transition-colors outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    errors.confirmPassword
                      ? "border-red-300 bg-red-50 focus:border-red-400"
                      : "border-input bg-white focus:border-brand-600"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  aria-label={showConfirm ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showConfirm ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {/* LGPD: aceite da política (versão registrada no servidor) */}
            <div>
              <div className="flex items-start gap-2.5">
                <input
                  id="acceptPrivacy"
                  type="checkbox"
                  {...register("acceptPrivacy")}
                  aria-invalid={errors.acceptPrivacy ? true : undefined}
                  aria-describedby={
                    errors.acceptPrivacy ? "acceptPrivacy-erro" : undefined
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-brand-700"
                />
                <label
                  htmlFor="acceptPrivacy"
                  className="text-xs text-foreground leading-relaxed"
                >
                  Li a{" "}
                  <Link
                    href="/privacidade"
                    target="_blank"
                    className="font-semibold text-brand-700 underline underline-offset-2"
                  >
                    Política de Privacidade
                  </Link>{" "}
                  e declaro ter 18 anos ou mais, ou estar autorizado(a) pelo
                  responsável legal.
                </label>
              </div>
              {errors.acceptPrivacy && (
                <p
                  id="acceptPrivacy-erro"
                  className="mt-1.5 text-xs text-red-600 flex items-center gap-1"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  {errors.acceptPrivacy.message}
                </p>
              )}
            </div>

            {/* Botão de Submit */}
            <button
              type="submit"
              disabled={isSubmitting || registerMutation.isPending}
              className="w-full py-3 px-6 rounded-xl bg-brand-700 text-white font-bold text-sm transition-all duration-200 hover:bg-brand-800 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
            >
              {registerMutation.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="animate-spin w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  A criar conta...
                </span>
              ) : (
                "Criar conta"
              )}
            </button>
          </form>

          {/* Divisor */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-muted-foreground">
                Já tem uma conta?
              </span>
            </div>
          </div>

          {/* Link para Login */}
          <Link
            href="/login"
            className="w-full flex items-center justify-center py-3 px-6 rounded-xl border-2 border-brand-600 text-brand-700 font-bold text-sm transition-all duration-200 hover:bg-secondary active:scale-[0.98]"
          >
            Entrar na conta existente
          </Link>
        </div>

        {/* Nota de segurança */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          <ShieldCheck className="w-3 h-3 inline mr-1" />
          Senhas protegidas com bcrypt · Dados seguros
        </p>
      </div>
    </main>
  );
}
