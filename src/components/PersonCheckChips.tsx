import { useState } from "react";
import {
  isPersonConfigured,
  matchProductAgainstPerson,
  personDisplayName,
  type HouseholdPerson,
  type MatchableProduct,
} from "../lib/profile";

function shortReasonTag(labels: string[]): string {
  if (!labels.length) return "";
  const first = labels[0].trim().toLowerCase();
  if (first.includes("nut") && !first.includes("peanut")) return "nuts";
  if (first.includes("peanut")) return "peanuts";
  if (first.includes("milk") || first.includes("dairy")) return "milk";
  if (first.includes("gluten") || first.includes("wheat")) return "gluten";
  if (first.includes("soy")) return "soy";
  if (first.includes("egg")) return "eggs";
  return first.split(/\s+/)[0] ?? "";
}

export function PersonCheckChips({
  people,
  product,
  compact = false,
  viewPersonId,
  onViewPerson,
}: {
  people: HouseholdPerson[];
  product: MatchableProduct;
  compact?: boolean;
  /** When set, tapping a chip re-renders the answer area from that person's view. */
  viewPersonId?: string | null;
  onViewPerson?: (personId: string | null) => void;
}) {
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const configured = people.filter((p) => isPersonConfigured(p));

  if (configured.length === 0) return null;

  const viewMode = Boolean(onViewPerson);
  const selected = configured.find((p) => p.id === (viewMode ? viewPersonId : selectedPersonId)) ?? null;
  const selectedMatch = selected ? matchProductAgainstPerson(product, selected) : null;

  return (
    <div className={compact ? "aisle-person-chips is-compact" : "aisle-person-chips"} data-testid="person-check-chips">
      <div className="aisle-person-chips__row" role="list" aria-label="Per-person household check">
        {viewMode && configured.length > 0 && (
          <button
            type="button"
            role="listitem"
            data-testid="person-chip-everyone"
            aria-pressed={!viewPersonId}
            className={!viewPersonId ? "aisle-person-chip is-everyone is-selected" : "aisle-person-chip is-everyone"}
            onClick={() => onViewPerson?.(null)}
          >
            <span>Everyone</span>
          </button>
        )}
        {configured.map((person) => {
          const m = matchProductAgainstPerson(product, person);
          const isOpen = viewMode ? viewPersonId === person.id : selectedPersonId === person.id;
          const symbol = m.status === "red" ? "✗" : m.status === "amber" ? "!" : "✓";
          const displayName = personDisplayName(person);
          const shortTag = !compact && m.status !== "green" ? shortReasonTag(m.matchedLabels) : "";
          return (
            <button
              key={person.id}
              type="button"
              role="listitem"
              aria-expanded={viewMode ? undefined : isOpen}
              aria-pressed={viewMode ? isOpen : undefined}
              data-testid={`person-chip-${person.id}`}
              data-status={m.status}
              className={`aisle-person-chip is-${m.status}${isOpen ? " is-selected" : ""}`}
              onClick={() =>
                viewMode
                  ? onViewPerson?.(viewPersonId === person.id ? null : person.id)
                  : setSelectedPersonId((prev) => (prev === person.id ? null : person.id))
              }
            >
              <span className={`aisle-person-dot is-${m.status}`} aria-hidden />
              <span>{displayName}</span>
              <span aria-hidden>{symbol}</span>
              {shortTag && <span className="aisle-person-chip__tag">{shortTag}</span>}
            </button>
          );
        })}
      </div>

      {selected && selectedMatch && (
        <div
          className={`aisle-person-reason is-${selectedMatch.status}`}
          role="region"
          aria-label={`Reason for ${personDisplayName(selected)}`}
          data-testid="person-chip-reason"
        >
          <strong>{personDisplayName(selected)}:</strong> {selectedMatch.headline}.{" "}
          {selectedMatch.matchedLabels.length > 0 && (
            <span>({selectedMatch.matchedLabels.join(", ")}) </span>
          )}
          <span className="aisle-person-reason__note">{selectedMatch.note}</span>
        </div>
      )}
    </div>
  );
}
