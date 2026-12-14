import { useEffect, useState } from "react";
import { ArrowRight, Check, Loader2, RefreshCw, X } from "lucide-react";
import { fetchCategoryProducts, type ProductSummary } from "../lib/off";
import { formatSingleVerdictLine, matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { GOALS, type GoalId } from "../lib/touch";
import { novaRank, nutriscoreRank, rankSwapCandidates } from "../lib/swap";
import { NovaBadgeSvg, NutriScoreSvg } from "./NutriNovaBadges";
import { ProductThumb } from "./ProductThumb";

function fmtVal(n: number | null, unit: string): string {
  return n == null ? "—" : `${n} ${unit}`;
}

function lowerBetter(a: number | null, b: number | null): 0 | 1 | -1 {
  if (a == null || b == null || a === b) return -1;
  return a < b ? 0 : 1;
}

export function SwapComparisonCard({
  current,
  candidate,
  profile,
  candidateLabel = "Swap option",
  reason,
}: {
  current: ProductSummary;
  candidate: ProductSummary;
  profile: HouseholdProfile;
  candidateLabel?: string;
  reason?: string;
}) {
  const nsWinner = lowerBetter(nutriscoreRank(current.nutriscore), nutriscoreRank(candidate.nutriscore));
  const sugarWinner = lowerBetter(current.nutriments.sugars, candidate.nutriments.sugars);
  const satWinner = lowerBetter(current.nutriments.saturatedFat, candidate.nutriments.saturatedFat);
  const saltWinner = lowerBetter(current.nutriments.salt, candidate.nutriments.salt);
  const novaWinner = lowerBetter(novaRank(current.nova), novaRank(candidate.nova));

  const curMatch = matchProductAgainstProfile(current, profile);
  const candMatch = matchProductAgainstProfile(candidate, profile);
  const curVerdict = formatSingleVerdictLine(curMatch);
  const candVerdict = formatSingleVerdictLine(candMatch);

  return (
    <div className="aisle-swap-body" data-testid="swap-comparison-card">
      <div className="aisle-swap-pair">
        <div className="aisle-swap-card" data-testid="swap-current-card">
          <div className="aisle-swap-card__label">Current</div>
          <div className="aisle-swap-card__top">
            <ProductThumb
              src={current.imageUrl}
              name={current.name}
              category={current.primaryCategory}
              size="md"
            />
            <div style={{ minWidth: 0 }}>
              <div className="aisle-swap-card__name">{current.name}</div>
              <div className="aisle-muted">
                {[current.brand, current.quantity].filter(Boolean).join(", ")}
              </div>
            </div>
          </div>
          <div className="aisle-scores">
            <NutriScoreSvg grade={current.nutriscore} size="sm" variant="letter" />
            <NovaBadgeSvg group={current.nova} size="sm" />
          </div>
          {curMatch.configured && (
            <div className="aisle-verdict-line is-compact">
              <span className={`aisle-verdict-dot is-${curMatch.status}`} aria-hidden />
              <span>{curVerdict.text}</span>
            </div>
          )}
        </div>

        <div className="aisle-swap-arrow" aria-hidden>
          <ArrowRight size={20} />
        </div>

        <div className="aisle-swap-card is-candidate" data-testid="swap-candidate-card">
          <div className="aisle-swap-card__label">{candidateLabel}</div>
          <div className="aisle-swap-card__top">
            <ProductThumb
              src={candidate.imageUrl}
              name={candidate.name}
              category={candidate.primaryCategory}
              size="md"
            />
            <div style={{ minWidth: 0 }}>
              <div className="aisle-swap-card__name">{candidate.name}</div>
              <div className="aisle-muted">
                {[candidate.brand, candidate.quantity].filter(Boolean).join(", ")}
              </div>
            </div>
          </div>
          <div className="aisle-scores">
            <NutriScoreSvg grade={candidate.nutriscore} size="sm" variant="letter" />
            <NovaBadgeSvg group={candidate.nova} size="sm" />
          </div>
          {candMatch.configured && (
            <div className="aisle-verdict-line is-compact">
              <span className={`aisle-verdict-dot is-${candMatch.status}`} aria-hidden />
              <span>{candVerdict.text}</span>
            </div>
          )}
        </div>
      </div>

      {reason && (
        <p className="aisle-muted" style={{ margin: 0 }}>
          {reason}
        </p>
      )}

      <div className="aisle-compare" data-testid="swap-mini-compare">
        <div className="aisle-section-head" style={{ marginBottom: 4 }}>
          Mini NutrientCompare (per 100 g)
        </div>
        <div className="aisle-compare__scroll">
          <table className="aisle-compare__table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>{current.name}</th>
                <th>{candidate.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="aisle-compare__label">Nutri-Score</td>
                <td className={nsWinner === 0 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {(current.nutriscore ?? "—").toUpperCase()}
                </td>
                <td className={nsWinner === 1 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {(candidate.nutriscore ?? "—").toUpperCase()}
                </td>
              </tr>
              <tr>
                <td className="aisle-compare__label">Sugar</td>
                <td className={sugarWinner === 0 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(current.nutriments.sugars, "g")}
                </td>
                <td className={sugarWinner === 1 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(candidate.nutriments.sugars, "g")}
                </td>
              </tr>
              <tr>
                <td className="aisle-compare__label">Sat. fat</td>
                <td className={satWinner === 0 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(current.nutriments.saturatedFat, "g")}
                </td>
                <td className={satWinner === 1 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(candidate.nutriments.saturatedFat, "g")}
                </td>
              </tr>
              <tr>
                <td className="aisle-compare__label">Salt</td>
                <td className={saltWinner === 0 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(current.nutriments.salt, "g")}
                </td>
                <td className={saltWinner === 1 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {fmtVal(candidate.nutriments.salt, "g")}
                </td>
              </tr>
              <tr>
                <td className="aisle-compare__label">NOVA</td>
                <td className={novaWinner === 0 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {current.nova ?? "—"}
                </td>
                <td className={novaWinner === 1 ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}>
                  {candidate.nova ?? "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SwapModal({
  open,
  current,
  profile,
  goals = [],
  onSwap,
  onClose,
}: {
  open: boolean;
  current: ProductSummary | null;
  profile: HouseholdProfile;
  goals?: GoalId[];
  onSwap: (candidate: ProductSummary) => void;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<ProductSummary[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!open || !current) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setIndex(0);
    fetchCategoryProducts(current.primaryCategory || "foods")
      .then((raw) => {
        if (cancelled) return;
        const ranked = rankSwapCandidates(current, raw, profile, goals);
        setCandidates(ranked);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load swap candidates.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, current, profile, goals]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !current) return null;

  const candidate = candidates[index] ?? null;

  return (
    <div
      className="aisle-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-modal-title"
      data-testid="swap-modal"
    >
      <div className="aisle-modal aisle-modal--wide">
        <div className="aisle-modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <RefreshCw size={20} aria-hidden />
            <h2 id="swap-modal-title" className="aisle-modal__title">
              Swap for better
            </h2>
            <span className="aisle-zero-calls is-quiet" data-testid="swap-zero-calls">
              0 model calls
            </span>
            {goals.length > 0 && (
              <span className="aisle-goals-tag" data-testid="swap-goals-tag">
                Sorted for: {GOALS.find((g) => g.id === goals[0])?.label.toLowerCase() ?? goals[0]}
              </span>
            )}
          </div>
          <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close swap">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="aisle-skeleton" aria-label="Finding better options in category">
            <Loader2 size={20} className="aisle-spin" />
            <div className="aisle-skeleton__bar is-lg" />
            <div className="aisle-skeleton__bar is-md" />
          </div>
        ) : error ? (
          <div className="aisle-error-banner" role="alert">
            {error}
          </div>
        ) : !candidate ? (
          <div className="aisle-scanner-error">
            <p style={{ margin: 0 }}>
              No safer / higher-ranked option found in <strong>{current.primaryCategory}</strong> right now.
            </p>
          </div>
        ) : (
          <SwapComparisonCard
            current={current}
            candidate={candidate}
            profile={profile}
            candidateLabel={`Best match (${index + 1}/${candidates.length})`}
          />
        )}

        <div className="aisle-modal__foot">
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="aisle-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            {candidates.length > 1 && (
              <button
                type="button"
                className="aisle-btn-ghost"
                onClick={() => setIndex((i) => (i + 1) % candidates.length)}
                data-testid="swap-next-candidate"
              >
                Next option
              </button>
            )}
          </div>
          {candidate && (
            <button
              type="button"
              className="aisle-btn-primary"
              onClick={() => onSwap(candidate)}
              data-testid="swap-confirm-btn"
            >
              <Check size={16} aria-hidden />
              <span>Swap</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
