import { ArrowRight } from "lucide-react";
import { TRY_ASKING_CARDS, type TryAskingCard } from "../lib/try-asking";

export function TryAsking({
  disabled,
  onPick,
}: {
  disabled?: boolean;
  onPick: (card: TryAskingCard) => void;
}) {
  return (
    <div data-testid="try-asking">
      <div className="aisle-section-head">
        <span>Try asking</span>
      </div>
      <div className="aisle-try-row">
        {TRY_ASKING_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            className="aisle-try-card"
            data-tone={card.tone}
            data-answer-tone={card.tone}
            data-testid={`try-${card.id}`}
            disabled={disabled}
            onClick={() => onPick(card)}
          >
            <span className="aisle-try-card__q">{card.question}</span>
            <ArrowRight size={20} className="aisle-try-card__arrow" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
