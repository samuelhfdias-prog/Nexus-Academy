/** Formatação e leitura de valores em pt-BR (dinheiro em centavos, horas em minutos). */

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export const formatBRL = (cents: number) => brl.format(cents / 100);

/** "1.234,56" | "1234.56" | "12" → centavos; null se inválido. */
export function parseBRLToCents(input: string): number | null {
  let s = input.replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) ?? []).length > 1) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** "1:30" | "1h30" | "90m" | "1,5" (horas) → minutos; null se inválido. */
export function parseDurationToMinutes(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, "");
  let m = s.match(/^(\d{1,2})(?::|h)(\d{1,2})?m?$/);
  if (m) {
    const min = Number(m[2] ?? 0);
    return min < 60 ? Number(m[1]) * 60 + min : null;
  }
  m = s.match(/^(\d{1,4})m(?:in)?$/);
  if (m) return Number(m[1]);
  m = s.match(/^(\d{1,2})(?:[.,](\d{1,2}))?h?$/);
  if (m) return Math.round(parseFloat(`${m[1]}.${m[2] ?? 0}`) * 60);
  return null;
}

export const centsToInput = (cents: number) =>
  (cents / 100).toFixed(2).replace(".", ",");

export const todayLocalYmd = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const CATEGORY_LABELS: Record<string, string> = {
  material: "Material de consumo",
  equipamento: "Equipamentos",
  software: "Software / licenças",
  servicos: "Serviços de terceiros",
  viagem: "Viagens e eventos",
  bolsa: "Bolsas e auxílios",
  outros: "Outros",
};

export const ENTRY_STATUS: Record<
  string,
  { label: string; className: string }
> = {
  pendente: {
    label: "Aguardando aprovação",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  aprovado: {
    label: "Aprovado",
    className: "bg-green-100 text-green-800 border-green-200",
  },
  rejeitado: {
    label: "Rejeitado",
    className: "bg-red-100 text-red-800 border-red-200",
  },
};
