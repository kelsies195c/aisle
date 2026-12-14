import type { AnswerTone } from "./answer-theme";

export type TryAskingKind = "verdict" | "compare" | "alternatives" | "meal" | "additive";

export interface TryAskingCard {
  id: TryAskingKind;
  tone: AnswerTone;
  question: string;
  preview: string;
  /** Barcodes to open (first is primary, second makes it a compare). Empty for meal mode. */
  barcodes: string[];
  /** Question asked once the product opens; it matches an existing recording. */
  ask: string;
}

const NUTELLA = "3017620422003";
const BISCOFF = "5410126116953";

export const TRY_ASKING_CARDS: TryAskingCard[] = [
  {
    id: "verdict",
    tone: "red",
    question: "Is Nutella safe for Ada?",
    preview: "A red verdict with the matching allergen words underlined",
    barcodes: [NUTELLA],
    ask: "Can my kid with a hazelnut allergy eat this?",
  },
  {
    id: "compare",
    tone: "blue",
    question: "Nutella or Biscoff?",
    preview: "A blue side-by-side table with the winner marked",
    barcodes: [NUTELLA, BISCOFF],
    ask: "Which is healthier?",
  },
  {
    id: "alternatives",
    tone: "green",
    question: "Find a spread with less sugar",
    preview: "A green list of lower-sugar spreads, sorted",
    barcodes: [NUTELLA],
    ask: "Is there one with less sugar?",
  },
  {
    id: "meal",
    tone: "orange",
    question: "Plan Saturday dinner for 4",
    preview: "An orange meal plan with a check for each eater",
    barcodes: [],
    ask: "Saturday dinner for 4, Ada has a nut allergy, Can is vegan",
  },
  {
    id: "additive",
    tone: "violet",
    question: "What is E322?",
    preview: "A violet card: what it is, why it is there",
    barcodes: [NUTELLA],
    ask: "What is E322?",
  },
];
