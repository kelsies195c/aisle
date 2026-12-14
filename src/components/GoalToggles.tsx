import { Target } from "lucide-react";
import { GOALS, type GoalId } from "../lib/touch";

/** "My goals": persisted toggles that re-sort and filter every list with no model call. */
export function GoalToggles({
  goals,
  onToggle,
  compact = false,
  hideTitle = false,
}: {
  goals: GoalId[];
  onToggle: (id: GoalId) => void;
  compact?: boolean;
  hideTitle?: boolean;
}) {
  return (
    <div
      className={compact ? "aisle-goals is-compact" : "aisle-goals"}
      role="group"
      aria-label="My goals"
      data-testid="goal-toggles"
    >
      {!hideTitle && (
        <span className="aisle-goals__title">
          <Target size={14} aria-hidden /> My goals
        </span>
      )}
      {GOALS.map((g) => {
        const on = goals.includes(g.id);
        return (
          <button
            key={g.id}
            type="button"
            className={on ? "aisle-goal is-on" : "aisle-goal"}
            aria-pressed={on}
            data-testid={`goal-${g.id}`}
            onClick={() => onToggle(g.id)}
          >
            {g.label}
          </button>
        );
      })}
    </div>
  );
}
