/** Barra de compatibilidade (0–100) com rótulo textual para leitores de tela. */
export function MatchScore({ score }: { score: number }) {
  const tone =
    score >= 70
      ? "bg-brand-700"
      : score >= 40
        ? "bg-brand-500"
        : "bg-muted-foreground";
  return (
    <div className="min-w-[96px]">
      <p className="text-xs font-semibold text-muted-foreground">
        Compatibilidade{" "}
        <strong className="text-foreground text-sm">{score}%</strong>
      </p>
      <div
        className="h-1.5 rounded-full bg-muted mt-1 overflow-hidden"
        aria-hidden="true"
      >
        <div className={`h-full ${tone}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

/** Explicação curta e honesta de como a nota é calculada. */
export function HowWeScore() {
  return (
    <details className="text-xs text-muted-foreground mt-3">
      <summary className="cursor-pointer font-semibold text-brand-700">
        Como a compatibilidade é calculada
      </summary>
      <p className="mt-1 leading-relaxed">
        70% competências (as obrigatórias valem o dobro das desejáveis e o nível
        declarado pesa: avançado 100%, intermediário 85%, básico 60%), 20%
        termos em comum entre o perfil e a descrição do projeto e 10% por já ter
        atuado na mesma área. É uma sugestão a partir do que está cadastrado:
        competências desatualizadas geram sugestões piores.
      </p>
    </details>
  );
}
