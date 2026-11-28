/**
 * Onda decorativa na base dos cabeçalhos das páginas.
 * A cor acompanha o fundo da página (padrão: bg-muted), via `fill-*`.
 * O conteúdo que "sobe" sobre o cabeçalho (-mt-*) precisa de `relative z-10`
 * para ficar acima desta onda (que é absolute).
 */
export function PageWave({ className = "fill-muted" }: { className?: string }) {
  return (
    <div
      className="absolute bottom-0 left-0 w-full pointer-events-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 60"
        preserveAspectRatio="none"
        className="w-full h-10"
      >
        <path
          d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z"
          className={className}
        />
      </svg>
    </div>
  );
}
