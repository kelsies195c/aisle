import type { AnswerTone } from "./answer-theme";

export type TryAskingKind = "verdict" | "compare" | "alternatives";

export interface TryAskingCard {
  id: TryAskingKind;
  tone: AnswerTone;
  question: string;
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
    barcodes: [NUTELLA],
    ask: "Can my kid with a hazelnut allergy eat this?",
  },
  {
    id: "compare",
    tone: "blue",
    question: "Nutella or Biscoff?",
    barcodes: [NUTELLA, BISCOFF],
    ask: "Which is healthier?",
  },
  {
    id: "alternatives",
    tone: "green",
    question: "Spreads with less sugar",
    barcodes: [NUTELLA],
    ask: "Is there one with less sugar?",
  },
];
