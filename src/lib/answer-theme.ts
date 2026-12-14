export type AnswerTone = "neutral" | "red" | "green" | "blue" | "orange" | "violet";

export interface AnswerThemeTokens {
  tone: AnswerTone;
  bg: string;
  deep: string;
  ink: string;
  soft: string;
  fg: string;
}

export const ANSWER_THEME_TOKENS: Record<AnswerTone, AnswerThemeTokens> = {
  neutral: {
    tone: "neutral",
    bg: "#FFFFFF",
    deep: "#F7F8F7",
    ink: "#161817",
    soft: "#F7F8F7",
    fg: "#161817",
  },
  red: {
    tone: "red",
    bg: "#D1383D",
    deep: "#AD262B",
    ink: "#8F1C20",
    soft: "rgba(209, 56, 61, 0.12)",
    fg: "#FFFFFF",
  },
  green: {
    tone: "green",
    bg: "#288050",
    deep: "#1B5E39",
    ink: "#14472B",
    soft: "rgba(40, 128, 80, 0.12)",
    fg: "#FFFFFF",
  },
  blue: {
    tone: "blue",
    bg: "#2A64D8",
    deep: "#1E4FB5",
    ink: "#163B8A",
    soft: "rgba(42, 100, 216, 0.12)",
    fg: "#FFFFFF",
  },
  orange: {
    tone: "orange",
    bg: "#BD520B",
    deep: "#993F06",
    ink: "#783003",
    soft: "rgba(189, 82, 11, 0.14)",
    fg: "#FFFFFF",
  },
  violet: {
    tone: "violet",
    bg: "#6E49C9",
    deep: "#5434A6",
    ink: "#3F2582",
    soft: "rgba(110, 73, 201, 0.12)",
    fg: "#FFFFFF",
  },
};

function hasMatrixOrBasketConflict(program: string): boolean {
  const verdictStatus = program.match(/\bVerdict\(\s*"([^"]+)"/i)?.[1]?.toLowerCase().replace(/[\s-]+/g, "_");
  if (
    verdictStatus === "contains" ||
    verdictStatus === "danger" ||
    verdictStatus === "may_contain" ||
    verdictStatus === "warning"
  ) {
    return true;
  }

  for (const m of program.matchAll(/\b(?:BasketRow|PeopleMatrix)\(([^\n]+)\)/gi)) {
    const args = m[1] ?? "";
    if (/\b(?:contains|may_contain|may contain|trace|traces|alert|avoid|fail|palm oil|unsafe)\b/i.test(args)) {
      return true;
    }
  }
  return false;
}

/**
 * Maps an OpenUI Lang program (complete or streaming) to its Direction D colour-block theme tokens.
 */
export function answerTheme(program: string): AnswerThemeTokens {
  if (!program || !program.trim()) {
    return ANSWER_THEME_TOKENS.neutral;
  }

  if (/\b(?:MealPlan|IngredientList|CookSteps)\s*\(/i.test(program)) {
    return ANSWER_THEME_TOKENS.orange;
  }

  if (/\bNutrientCompare\s*\(/i.test(program)) {
    return ANSWER_THEME_TOKENS.blue;
  }

  if (/\b(?:BasketTable|BasketRow|PeopleMatrix)\s*\(/i.test(program)) {
    return hasMatrixOrBasketConflict(program)
      ? ANSWER_THEME_TOKENS.red
      : ANSWER_THEME_TOKENS.green;
  }

  const verdictStatus = program
    .match(/\bVerdict\(\s*"([^"]+)"/i)?.[1]
    ?.toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (
    verdictStatus === "contains" ||
    verdictStatus === "danger" ||
    verdictStatus === "may_contain" ||
    verdictStatus === "warning"
  ) {
    return ANSWER_THEME_TOKENS.red;
  }

  if (verdictStatus === "clear" || verdictStatus === "safe" || verdictStatus === "ok") {
    return ANSWER_THEME_TOKENS.green;
  }

  if (/\b(?:SwapIdea|FilterChips|ProductList)\s*\(/i.test(program)) {
    return ANSWER_THEME_TOKENS.green;
  }

  if (/\b(?:AdditiveCard|PricePer100g)\s*\(/i.test(program) || verdictStatus === "info") {
    return ANSWER_THEME_TOKENS.violet;
  }

  return ANSWER_THEME_TOKENS.neutral;
}

const PROPER_CASE_RESTORATIONS: Array<[RegExp, string]> = [
  [/\bnutri[\s-]?score\b/gi, "Nutri-Score"],
  [/\bnova\b/gi, "NOVA"],
  [/\bok\b/gi, "OK"],
  [/\beu\b/gi, "EU"],
  [/\be(\d{3,4}[a-z]?)\b/gi, "E$1"],
  [/\bnutella\b/gi, "Nutella"],
  [/\bbiscoff\b/gi, "Biscoff"],
  [/\bpringles\b/gi, "Pringles"],
  [/\bcoca-cola\b/gi, "Coca-Cola"],
  [/\balpro\b/gi, "Alpro"],
  [/\bweetabix\b/gi, "Weetabix"],
  [/\bada\b/gi, "Ada"],
  [/\bcan\b/gi, "Can"],
  [/\bmaya\b/gi, "Maya"],
  [/\bleo\b/gi, "Leo"],
  [/\bopen food facts\b/gi, "Open Food Facts"],
  [/\bopenui\b/gi, "OpenUI"],
];

export function toSentenceCaseText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const letters = trimmed.match(/\p{L}/gu) ?? [];
  const upper = trimmed.match(/\p{Lu}/gu) ?? [];
  const isMostlyUpper = letters.length >= 3 && upper.length / letters.length >= 0.72;

  if (!isMostlyUpper) {
    return trimmed;
  }

  const hasTurkish = /[ğşüöçıĞŞÜÖÇİ]/.test(trimmed);
  let lowered = hasTurkish ? trimmed.toLocaleLowerCase("tr-TR") : trimmed.toLowerCase();

  for (const [pattern, replacement] of PROPER_CASE_RESTORATIONS) {
    lowered = lowered.replace(pattern, replacement);
  }

  // Capitalize only when the headline starts with a letter (keeps "56.3 g..." intact)
  return lowered.replace(/^(\p{L})/u, (ch: string) => {
    const up = hasTurkish ? ch.toLocaleUpperCase("tr-TR") : ch.toUpperCase();
    return up;
  });
}

function capitalizeFirst(s: string): string {
  const t = s.trim();
  if (!t) return "";
  return t.replace(/^(\p{L})/u, (ch) => ch.toUpperCase());
}

/**
 * Formats model or recorded answer headlines:
 * - Converts ALL-CAPS strings into calm sentence case.
 * - If long (> 5 words / > 36 chars or multi-clause), shows the first clause as headline
 *   and puts the remainder into a subtitle.
 */
export function formatAnswerHeadline(rawTitle: string): {
  headline: string;
  subtitle: string | null;
} {
  const clean = toSentenceCaseText(rawTitle);
  if (!clean) return { headline: "", subtitle: null };

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 5 && clean.length <= 42) {
    return { headline: clean, subtitle: null };
  }

  // Prefer splitting on a clear clause boundary
  const clauseMatch = clean.match(/^(.+?)\s*(?:—|–|:|;|\.)\s+(.+)$/);
  if (clauseMatch) {
    const first = clauseMatch[1].trim();
    const rest = clauseMatch[2].trim();
    if (first.split(/\s+/).length >= 2 && rest.length > 0) {
      return {
        headline: first,
        subtitle: capitalizeFirst(rest),
      };
    }
  }

  const commaMatch = clean.match(/^([^,]{8,40}),\s+(.+)$/);
  if (commaMatch && words.length > 5) {
    return {
      headline: commaMatch[1].trim(),
      subtitle: capitalizeFirst(commaMatch[2].trim()),
    };
  }

  if (words.length > 6 || clean.length > 44) {
    const headWords = words.slice(0, 5).join(" ").replace(/[,:;—–-]+$/, "");
    const tailWords = words.slice(5).join(" ");
    return {
      headline: headWords,
      subtitle: tailWords ? capitalizeFirst(tailWords) : null,
    };
  }

  return { headline: clean, subtitle: null };
}
