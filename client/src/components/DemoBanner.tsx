/**
 * Aviso exibido apenas no build de demonstração (VITE_DEMO_MODE=1, ex.: Vercel),
 * em que o banco é temporário e é recriado periodicamente.
 */
export function DemoBanner() {
  if (import.meta.env.VITE_DEMO_MODE !== "1") return null;
  return (
    <div
      role="note"
      className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950"
    >
      <strong>Ambiente de demonstração:</strong> os dados são temporários e
      podem ser apagados a qualquer momento. Não cadastre informações reais.
    </div>
  );
}
