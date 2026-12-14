import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import type { ProfileMatchResult } from "../lib/profile";

export function ProfileStrip({
  match,
  compact = false,
  onOpenProfile,
}: {
  match: ProfileMatchResult;
  compact?: boolean;
  onOpenProfile?: () => void;
}) {
  if (!match.configured) {
    if (compact || !onOpenProfile) return null;
    return (
      <div className="aisle-profile-strip is-none" data-testid="profile-strip-empty">
        <span>No household allergies or diet set.</span>
        <button type="button" className="aisle-link-btn" onClick={onOpenProfile}>
          Set household profile
        </button>
      </div>
    );
  }

  const Icon =
    match.status === "red" ? ShieldAlert : match.status === "amber" ? AlertTriangle : CheckCircle2;

  const matchedDetails: string[] = [];
  if (match.allergenMatches.length) {
    matchedDetails.push(`Allergens: ${match.allergenMatches.join(", ")}`);
  }
  if (match.ingredientMatches.length) {
    matchedDetails.push(`Ingredients: ${match.ingredientMatches.join(", ")}`);
  }
  if (match.traceMatches.length) {
    matchedDetails.push(`Traces: ${match.traceMatches.join(", ")}`);
  }

  return (
    <div
      className={`aisle-profile-strip is-${match.status}${compact ? " is-compact" : ""}`}
      data-testid={compact ? "profile-strip-compact" : "profile-strip"}
      data-status={match.status}
      role="status"
    >
      <Icon size={compact ? 16 : 18} className="aisle-profile-strip__icon" aria-hidden />
      <div className="aisle-profile-strip__body">
        <div className="aisle-profile-strip__headline">{match.headline}</div>
        {!compact && matchedDetails.length > 0 && (
          <div className="aisle-profile-strip__details">{matchedDetails.join(" · ")}</div>
        )}
        <div className="aisle-profile-strip__note">{match.note}</div>
      </div>
    </div>
  );
}
