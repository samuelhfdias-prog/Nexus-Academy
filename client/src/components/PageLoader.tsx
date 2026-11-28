/** Indicador exibido enquanto o código de uma página é baixado. */
export function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[60vh] flex items-center justify-center"
    >
      <span
        className="w-8 h-8 border-[3px] border-brand-600 border-t-transparent rounded-full animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">Carregando página…</span>
    </div>
  );
}
