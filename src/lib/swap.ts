import type { ProductSummary } from "./off";
import { matchProductAgainstProfile, type HouseholdProfile } from "./profile";
import { compareGoals, passesGoals, productGoalFacts, type GoalId } from "./touch";

export function nutriscoreRank(grade: ProductSummary["nutriscore"]): number {
  switch (grade) {
    case "a":
      return 1;
    case "b":
      return 2;
    case "c":
      return 3;
    case "d":
      return 4;
    case "e":
      return 5;
    default:
      return 99;
  }
}

export function novaRank(nova: ProductSummary["nova"]): number {
  return nova === 1 || nova === 2 || nova === 3 || nova === 4 ? nova : 99;
}

/**
 * Ranks swap candidates in the same category:
 * - Excludes the current product and duplicates
 * - Excludes any candidate that fails the household check ("red")
 * - Sorts by Nutri-Score (A..E), then sugar per 100 g ascending, then NOVA (1..4)
 */
export function rankSwapCandidates(
  current: Pick<ProductSummary, "code">,
  candidates: ProductSummary[],
  profile: HouseholdProfile,
  goals: GoalId[] = [],
): ProductSummary[] {
  const seen = new Set<string>([current.code]);
  const eligible: ProductSummary[] = [];

  for (const candidate of candidates) {
    if (!candidate.code || seen.has(candidate.code)) continue;
    seen.add(candidate.code);
    const match = matchProductAgainstProfile(candidate, profile);
    if (match.status === "red") continue;
    if (goals.length > 0 && !passesGoals(productGoalFacts(candidate), goals)) continue;
    eligible.push(candidate);
  }

  return eligible.sort((a, b) => {
    const goalDiff = compareGoals(productGoalFacts(a), productGoalFacts(b), goals);
    if (goalDiff !== 0) return goalDiff;
    const nsDiff = nutriscoreRank(a.nutriscore) - nutriscoreRank(b.nutriscore);
    if (nsDiff !== 0) return nsDiff;

    const sa = a.nutriments.sugars ?? Number.POSITIVE_INFINITY;
    const sb = b.nutriments.sugars ?? Number.POSITIVE_INFINITY;
    if (sa !== sb) return sa - sb;

    const novaDiff = novaRank(a.nova) - novaRank(b.nova);
    if (novaDiff !== 0) return novaDiff;

    return a.code.localeCompare(b.code);
  });
}

export function pickBestSwapCandidate(
  current: Pick<ProductSummary, "code">,
  candidates: ProductSummary[],
  profile: HouseholdProfile,
  goals: GoalId[] = [],
): ProductSummary | null {
  return rankSwapCandidates(current, candidates, profile, goals)[0] ?? null;
}
