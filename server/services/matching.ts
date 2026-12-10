/**
 * Recomendação explicável entre alunos e projetos (funções puras, sem banco).
 *
 * Pontuação de 0 a 100, soma de três componentes com pesos fixos e públicos:
 *
 *   competências 70%  cobertura ponderada das competências que o projeto pede:
 *                     obrigatória vale 1, desejável 0,5; o nível do aluno
 *                     multiplica (avançado 1, intermediário 0,85, básico 0,6).
 *   termos       20%  palavras relevantes em comum entre o perfil do aluno
 *                     (bio, curso, competências) e o projeto (título,
 *                     descrição, tags, área), sem acento e sem stopwords;
 *                     4 termos em comum já dão a nota máxima.
 *   experiência  10%  o aluno já participa ou participou de projeto da mesma
 *                     área temática.
 *
 * Cada resultado vem com os motivos (o que bateu e o que falta), para que a
 * pessoa entenda e conteste a sugestão: nada aqui é caixa-preta.
 */

export type Level = "basico" | "intermediario" | "avancado";

export const LEVEL_FACTOR: Record<Level, number> = {
  avancado: 1,
  intermediario: 0.85,
  basico: 0.6,
};

export const LEVEL_LABEL: Record<Level, string> = {
  avancado: "avançado",
  intermediario: "intermediário",
  basico: "básico",
};

export const WEIGHTS = { skills: 0.7, terms: 0.2, area: 0.1 } as const;
const TERMS_FOR_MAX = 4;

export type MatchProfile = {
  skills: { skillId: number; name: string; level: Level }[];
  text: string;
  areas: string[];
};

export type MatchTarget = {
  skills: { skillId: number; name: string; required: boolean }[];
  text: string;
  area: string;
};

export type MatchResult = {
  score: number;
  parts: { skills: number; terms: number; area: number };
  matched: { name: string; level: Level; required: boolean }[];
  missing: { name: string; required: boolean }[];
  commonTerms: string[];
  sameArea: boolean;
  reasons: string[];
};

const STOPWORDS = new Set(
  (
    "para pela pelo pelos pelas com sem sobre entre como mais menos muito " +
    "uma umas uns dos das nos nas num numa por que qual quais quando onde " +
    "este esta estes estas esse essa isso isto aquele aquela seus suas " +
    "meu minha nosso nossa voce voces ele ela eles elas ser sao foi tem " +
    "projeto projetos aluno alunos curso campus faculdade fatec usando " +
    "atraves partir cada todo toda todos todas outro outra ainda tambem " +
    "apoio apoiar dados"
  ) // "dados" é genérico demais aqui; a competência cobre
    .split(/\s+/)
);

/** Termos relevantes: minúsculas, sem acento, ≥ 4 letras, sem stopwords. */
export function terms(text: string): Set<string> {
  const out = new Set<string>();
  const norm = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  for (const raw of norm.split(/[^a-z0-9+#]+/)) {
    if (raw.length < 4 || STOPWORDS.has(raw) || /^\d+$/.test(raw)) continue;
    // Plural simples: "sensores" e "sensor" contam como o mesmo termo.
    const t = raw.endsWith("es") && raw.length > 5 ? raw.slice(0, -2) : raw;
    out.add(t.endsWith("s") && t.length > 4 ? t.slice(0, -1) : t);
  }
  return out;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function scoreMatch(
  profile: MatchProfile,
  target: MatchTarget
): MatchResult {
  const mine = new Map(profile.skills.map(s => [s.skillId, s]));
  let total = 0;
  let got = 0;
  const matched: MatchResult["matched"] = [];
  const missing: MatchResult["missing"] = [];
  for (const s of target.skills) {
    const w = s.required ? 1 : 0.5;
    total += w;
    const has = mine.get(s.skillId);
    if (has) {
      got += w * LEVEL_FACTOR[has.level];
      matched.push({ name: s.name, level: has.level, required: s.required });
    } else {
      missing.push({ name: s.name, required: s.required });
    }
  }
  const skills = total > 0 ? got / total : 0;

  const a = terms(profile.text);
  const b = terms(target.text);
  const commonTerms = Array.from(a)
    .filter(t => b.has(t))
    .sort();
  const termsPart = Math.min(1, commonTerms.length / TERMS_FOR_MAX);

  const sameArea = profile.areas.includes(target.area);

  const score = Math.round(
    100 *
      (WEIGHTS.skills * skills +
        WEIGHTS.terms * termsPart +
        WEIGHTS.area * (sameArea ? 1 : 0))
  );

  const reasons: string[] = [];
  if (target.skills.length === 0)
    reasons.push("O projeto ainda não informou as competências que procura.");
  else if (matched.length)
    reasons.push(
      `Cobre ${matched.length} de ${target.skills.length} competência(s): ` +
        matched.map(m => `${m.name} (${LEVEL_LABEL[m.level]})`).join(", ") +
        "."
    );
  else reasons.push("Nenhuma das competências pedidas pelo projeto.");
  if (missing.length)
    reasons.push(
      "Falta: " +
        missing
          .map(m => `${m.name}${m.required ? "" : " (desejável)"}`)
          .join(", ") +
        "."
    );
  if (commonTerms.length)
    reasons.push(
      `Termos em comum com o perfil: ${commonTerms.slice(0, 6).join(", ")}.`
    );
  if (sameArea) reasons.push(`Já atuou na área de ${target.area}.`);

  return {
    score,
    parts: {
      skills: round(skills),
      terms: round(termsPart),
      area: sameArea ? 1 : 0,
    },
    matched,
    missing,
    commonTerms,
    sameArea,
    reasons,
  };
}
