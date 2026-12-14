import { useState } from "react";
import {
  isPersonConfigured,
  matchProductAgainstPerson,
  type HouseholdPerson,
  type MatchableProduct,
} from "../lib/profile";

export function PersonCheckChips({
  people,
  product,
  compact = false,
}: {
  people: HouseholdPerson[];
  product: MatchableProduct;
  compact?: boolean;
}) {
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const configured = people.filter((p) => isPersonConfigured(p));

  if (configured.length === 0) return null;

  const selected = configured.find((p) => p.id === selectedPersonId) ?? null;
  const selectedMatch = selected ? matchProductAgainstPerson(product, selected) : null;

  return (
    <div className={compact ? "aisle-person-chips is-compact" : "aisle-person-chips"} data-testid="person-check-chips">
      <div className="aisle-person-chips__row" role="list" aria-label="Per-person household check">
        {configured.map((person) => {
          const m = matchProductAgainstPerson(product, person);
          const isOpen = selectedPersonId === person.id;
          const symbol = m.status === "red" ? "✗" : m.status === "amber" ? "!" : "✓";
          const displayName = person.name.trim() || "Me";
          return (
            <button
              key={person.id}
              type="button"
              role="listitem"
              aria-expanded={isOpen}
              data-testid={`person-chip-${person.id}`}
              data-status={m.status}
              className={`aisle-person-chip is-${m.status}${isOpen ? " is-selected" : ""}`}
              onClick={() => setSelectedPersonId((prev) => (prev === person.id ? null : person.id))}
            >
              <span>{displayName}</span>
              <span aria-hidden>{symbol}</span>
            </button>
          );
        })}
      </div>

      {selected && selectedMatch && (
        <div
          className={`aisle-person-reason is-${selectedMatch.status}`}
          role="region"
          aria-label={`Reason for ${selected.name}`}
          data-testid="person-chip-reason"
        >
          <strong>{selected.name.trim() || "Me"}:</strong> {selectedMatch.headline}.{" "}
          {selectedMatch.matchedLabels.length > 0 && (
            <span>({selectedMatch.matchedLabels.join(", ")}) </span>
          )}
          <span className="aisle-person-reason__note">{selectedMatch.note}</span>
        </div>
      )}
    </div>
  );
}
