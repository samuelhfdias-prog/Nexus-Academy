import { AlertCircle, CheckCircle } from "lucide-react";
import { checkPasswordPolicy, type PasswordContext } from "@shared/password";

const BAR = [
  "bg-red-500",
  "bg-orange-400",
  "bg-yellow-400",
  "bg-green-500",
  "bg-green-600",
];
const TEXT = [
  "text-red-600",
  "text-orange-600",
  "text-yellow-700",
  "text-green-700",
  "text-green-700",
];

interface Props {
  password: string;
  context?: PasswordContext;
  /** id para ligar ao campo via aria-describedby. */
  id?: string;
}

/**
 * Medidor de força calculado no navegador com as MESMAS regras do servidor
 * (shared/password.ts). A checagem contra senhas vazadas acontece no envio.
 */
export function PasswordStrengthMeter({ password, context, id }: Props) {
  if (!password) {
    return (
      <p id={id} className="mt-2 text-xs text-muted-foreground">
        Use 12 caracteres ou mais. Dica: uma frase com 3 ou 4 palavras é forte e
        fácil de lembrar.
      </p>
    );
  }
  const { score, label, errors, ok } = checkPasswordPolicy(password, context);

  return (
    <div id={id} className="mt-2 space-y-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map(i => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${i <= score ? BAR[score] : "bg-border"}`}
            />
          ))}
        </div>
        <span
          className={`text-xs font-semibold min-w-[80px] text-right ${TEXT[score]}`}
        >
          Força: {label}
        </span>
      </div>

      {errors.length > 0 && (
        <ul className="space-y-1">
          {errors.map(err => (
            <li
              key={err}
              className="flex items-start gap-1.5 text-xs text-red-600"
            >
              <AlertCircle
                className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                aria-hidden="true"
              />
              {err}
            </li>
          ))}
        </ul>
      )}

      {ok && (
        <p className="flex items-center gap-1.5 text-xs text-green-700">
          <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
          Senha dentro da política de segurança
        </p>
      )}
    </div>
  );
}
