import React, { useEffect, useMemo, useRef, useState } from "react";
import { useIsQueryLoading, useIsStreaming, useStateField } from "@openuidev/react-lang";
import { TextContentWrapper } from "@openuidev/react-ui";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Info,
  Languages,
  Loader2,
  Minus,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Users,
} from "lucide-react";
import { useAisleRuntime } from "../../lib/aisle-context";
import { formatAnswerHeadline } from "../../lib/answer-theme";
import { translateIngredientsText } from "../../lib/ask-client";
import { useMediaQuery } from "../../lib/use-media-query";
import {
  expandHighlightTermsForTranslation,
  isForeignIngredientText,
  t,
} from "../../lib/i18n";
import {
  formatScaledQuantity,
  isIngredientHaveIt,
  normalizeCookStepInput,
  parseEaterToken,
  scaleIngredientQuantity,
  splitStepQuantities,
  type CookStepItem,
  type MealDish,
} from "../../lib/meal";
import {
  prepareSubstituteOptions,
  type EnrichedSubstitute,
  type SubstituteSpec,
} from "../../lib/substitutes";
import type { ProductSummary, SimilarProductItem } from "../../lib/off";
import { EMPTY_PROFILE, EU_ALLERGENS } from "../../lib/profile";
import { NutriScoreSvg } from "../NutriNovaBadges";
import { ProductThumb } from "../ProductThumb";
import { SwapComparisonCard } from "../SwapModal";
import { fetchProductByBarcode } from "../../lib/off";
import { GOALS, applyGoals, buildCompareRows, fromSimilarItem, ingredientTokens, type ComparableProduct, type IngredientToken } from "../../lib/touch";

// ─── Verdict ─────────────────────────────────────────────────────────────────

const VERDICT_META: Record<
  string,
  { tone: "contains" | "clear" | "may_contain" | "info"; badge: "danger" | "success" | "warning" | "info" }
> = {
  contains: { tone: "contains", badge: "danger" },
  danger: { tone: "contains", badge: "danger" },
  clear: { tone: "clear", badge: "success" },
  safe: { tone: "clear", badge: "success" },
  may_contain: { tone: "may_contain", badge: "warning" },
  warning: { tone: "may_contain", badge: "warning" },
  info: { tone: "info", badge: "info" },
};

export function VerdictView({
  status,
  title,
  reasons,
  note,
}: {
  status: string;
  title: string;
  reasons: string[];
  note?: string;
}) {
  const key = status.toLowerCase().replace(/[\s-]+/g, "_");
  const cfg = VERDICT_META[key] ?? VERDICT_META.info;
  const Icon =
    cfg.badge === "danger"
      ? ShieldAlert
      : cfg.badge === "success"
        ? CheckCircle2
        : cfg.badge === "warning"
          ? AlertTriangle
          : Info;

  const isAllergyStatus = cfg.badge === "danger" || cfg.badge === "success" || cfg.badge === "warning";
  const displayNote = note?.trim() || (isAllergyStatus ? "Check the pack; labels change." : "");
  const { headline, subtitle } = formatAnswerHeadline(title);

  return (
    <div
      className={`aisle-verdict aisle-verdict--${cfg.tone} aisle-reveal`}
      data-testid="aisle-verdict"
      data-status={key}
    >
      <div className="aisle-verdict__head">
        <span className="aisle-verdict__badge" aria-hidden>
          <Icon size={21} strokeWidth={2.3} />
        </span>
        <div className="aisle-verdict__titles">
          <h2 className="aisle-verdict__title">{headline}</h2>
          {subtitle && <p className="aisle-answer-subtitle">{subtitle}</p>}
        </div>
      </div>
      {reasons.length > 0 && (
        <ul className="aisle-verdict__reasons">
          {reasons.map((r, i) => (
            <li key={i}>
              <span className="aisle-reason-bullet" aria-hidden />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}
      {displayNote && (
        <p className="aisle-verdict__note" data-testid="verdict-note">
          {displayNote}
        </p>
      )}
    </div>
  );
}

// ─── IngredientText ──────────────────────────────────────────────────────────

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ALLERGEN_UNDERLINE_TERMS = Array.from(
  new Set([
    ...EU_ALLERGENS.flatMap((a) => a.synonyms),
    "blé",
    "œuf",
    "œufs",
    "crème",
    "sésame",
    "soja",
    "milk",
    "hazelnuts",
    "hazelnut",
    "nuts",
    "wheat",
    "oats",
    "soy",
    "soya",
  ]),
)
  .filter(Boolean)
  .sort((a, b) => b.length - a.length);

const ALLERGEN_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${ALLERGEN_UNDERLINE_TERMS.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}])`,
  "giu",
);

/** Allergen words found in an ingredients text (de-duplicated, lower-case). */
export function findAllergenWords(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(ALLERGEN_RE)) found.add(m[0].toLowerCase());
  return Array.from(found);
}

export function renderHighlightedIngredients(
  text: string,
  terms: string[],
  onToken?: (token: IngredientToken) => void,
) {
  if (!text) return null;
  const n = text.length;
  const isMark = new Uint8Array(n);
  const isAllergen = new Uint8Array(n);
  const tokenAt = new Int16Array(n).fill(-1);
  const tokens = onToken ? ingredientTokens(text) : [];
  tokens.forEach((tk, idx) => {
    for (let i = tk.start; i < tk.end; i++) tokenAt[i] = idx;
  });

  if (terms.length > 0) {
    const re = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = Math.min(n, start + m[0].length);
      for (let i = start; i < end; i++) isMark[i] = 1;
    }
  }

  for (const m of text.matchAll(ALLERGEN_RE)) {
    const start = m.index ?? 0;
    const end = Math.min(n, start + m[0].length);
    for (let i = start; i < end; i++) isAllergen[i] = 1;
  }

  const out: Array<{ text: string; mark: boolean; allergen: boolean; tok: number }> = [];
  let runStart = 0;
  for (let i = 1; i <= n; i++) {
    if (
      i === n ||
      isMark[i] !== isMark[runStart] ||
      isAllergen[i] !== isAllergen[runStart] ||
      tokenAt[i] !== tokenAt[runStart]
    ) {
      out.push({
        text: text.slice(runStart, i),
        mark: isMark[runStart] === 1,
        allergen: isAllergen[runStart] === 1,
        tok: tokenAt[runStart],
      });
      runStart = i;
    }
  }

  const nodes = out.map((part, i) => {
    if (part.mark) {
      return (
        <mark
          key={i}
          className={
            part.allergen
              ? "aisle-ingredients__mark aisle-ingredients__allergen"
              : "aisle-ingredients__mark"
          }
        >
          {part.text}
        </mark>
      );
    }
    if (part.allergen) {
      return (
        <span key={i} className="aisle-ingredients__allergen">
          {part.text}
        </span>
      );
    }
    return <React.Fragment key={i}>{part.text}</React.Fragment>;
  });

  if (!onToken) return nodes;

  // Wrap each token's parts in one tappable element.
  const grouped: React.ReactNode[] = [];
  let i = 0;
  while (i < out.length) {
    const tok = out[i].tok;
    if (tok < 0) {
      grouped.push(nodes[i]);
      i++;
      continue;
    }
    const group: React.ReactNode[] = [];
    while (i < out.length && out[i].tok === tok) group.push(nodes[i++]);
    const token = tokens[tok];
    grouped.push(
      <span
        key={`t${tok}-${i}`}
        role="button"
        tabIndex={0}
        className="aisle-ingredient-token"
        data-testid="ingredient-token"
        data-token={token.label}
        aria-label={`What is ${token.label}?`}
        onClick={() => onToken(token)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToken(token);
          }
        }}
      >
        {group}
      </span>,
    );
  }
  return grouped;
}

export function IngredientTextView({ text, highlight }: { text: string; highlight: string[] }) {
  const { lang = "en", liveEnabled = false, onIngredientTap } = useAisleRuntime();
  const [showTranslated, setShowTranslated] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatedCache, setTranslatedCache] = useState<{ key: string; text: string } | null>(null);

  const isForeign = useMemo(() => isForeignIngredientText(text, lang), [text, lang]);
  const cacheKey = `${lang}:${text}`;
  const translatedText = translatedCache?.key === cacheKey ? translatedCache.text : null;

  const baseTerms = useMemo(
    () => highlight.map((h) => h.trim()).filter(Boolean).sort((a, b) => b.length - a.length),
    [highlight],
  );

  // Allergen matching always runs on the original text, and matched terms expand to highlight both.
  const expandedTerms = useMemo(
    () => expandHighlightTermsForTranslation(text, baseTerms, lang).sort((a, b) => b.length - a.length),
    [text, baseTerms, lang],
  );

  const handleToggleTranslate = async () => {
    if (showTranslated) {
      setShowTranslated(false);
      return;
    }
    setShowTranslated(true);
    if (translatedText) return;
    setTranslating(true);
    try {
      const res = await translateIngredientsText({
        text,
        targetLang: lang,
        liveEnabled,
      });
      setTranslatedCache({ key: cacheKey, text: res.translated });
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="aisle-ingredients aisle-reveal" data-testid="aisle-ingredients">
      {isForeign && (
        <div className="aisle-ingredients__head">
          <button
            type="button"
            className={showTranslated ? "aisle-chip is-active" : "aisle-chip"}
            onClick={() => void handleToggleTranslate()}
            disabled={translating}
            data-testid="translate-ingredients-btn"
          >
            {translating ? <Loader2 size={13} className="aisle-spin" /> : <Languages size={13} aria-hidden />}
            <span>{showTranslated ? t(lang, "showOriginalBtn") : t(lang, "translateBtn")}</span>
          </button>
        </div>
      )}

      {showTranslated && (
        <div className="aisle-ingredients__translated-box" data-testid="ingredients-translated">
          <div className="aisle-ingredients__sublabel">{t(lang, "translatedLabel")}</div>
          <p className="aisle-ingredients__body">
            {translating && !translatedText ? (
              <span className="aisle-muted">Translating...</span>
            ) : (
              renderHighlightedIngredients(translatedText || text, expandedTerms)
            )}
          </p>
        </div>
      )}

      <div data-testid="ingredients-original">
        {showTranslated && (
          <div className="aisle-ingredients__sublabel" style={{ marginTop: 8 }}>
            {t(lang, "originalLabel")}
          </div>
        )}
        <p className="aisle-ingredients__body">
          {text ? (
            renderHighlightedIngredients(text, baseTerms, onIngredientTap)
          ) : (
            <span className="aisle-muted">No ingredients text listed on Open Food Facts.</span>
          )}
        </p>
      </div>
    </div>
  );
}

// ─── NutrientCompare ─────────────────────────────────────────────────────────

export interface CompareRowInput {
  nutrient: string;
  values: string[];
  winner?: number | null;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

const SHORT_NUTRIENT_LABELS: Record<string, string> = {
  "saturated fat": "Sat. fat",
  "saturated fats": "Sat. fat",
  carbohydrates: "Carbs",
};

function shortNutrientLabel(nutrient: string): string | null {
  return SHORT_NUTRIENT_LABELS[nutrient.trim().toLowerCase()] ?? null;
}

export interface CompareColThumb {
  name: string;
  imageUrl?: string | null;
  primaryCategory?: string;
  source?: "off" | "ocr";
}

export function NutrientCompareView({
  products,
  rows,
  selectedProp,
  local = false,
  colProducts,
}: {
  products: string[];
  rows: Array<{ props?: CompareRowInput } | CompareRowInput>;
  selectedProp?: unknown;
  /** Locally built compare inside a list: does not dim the page's product cards. */
  local?: boolean;
  colProducts?: CompareColThumb[];
}) {
  const { products: activeProducts, onHighlightProduct: runtimeHighlight } = useAisleRuntime();
  const onHighlightProduct = local ? undefined : runtimeHighlight;
  // Reactive: a model-written $row binds here; unbound it is a local field.
  const field = useStateField<string>(local ? "compareRow" : "row", selectedProp as string);
  const pickedRow = typeof field.value === "string" ? field.value : "";
  const cols = products.length ? products : ["Product A", "Product B"];
  const normalizedRows: CompareRowInput[] = rows
    .map((r) => ("props" in r && r.props ? r.props : (r as CompareRowInput)))
    .filter((r) => r && r.nutrient);

  const findProductForCol = (name: string, idx: number): CompareColThumb | undefined => {
    const pool: CompareColThumb[] = colProducts?.length ? colProducts : activeProducts ?? [];
    if (!pool.length) return undefined;
    const lower = name.trim().toLowerCase();
    return pool.find((p) => p.name.trim().toLowerCase() === lower) ?? pool[idx];
  };

  const pickedWinner = normalizedRows.find((r) => r.nutrient === pickedRow)?.winner;
  const hasPick = typeof pickedWinner === "number" && pickedWinner >= 0;

  useEffect(() => {
    onHighlightProduct?.(hasPick ? (pickedWinner as number) : null);
    return () => onHighlightProduct?.(null);
    // Only when the picked row changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedRow, hasPick, pickedWinner]);

  const pickRow = (nutrient: string) => field.setValue(pickedRow === nutrient ? "" : nutrient);

  return (
    <div className="aisle-compare aisle-reveal" data-testid="aisle-compare">
      <div className="aisle-compare__heading">
        Nutrition Facts comparison (per 100 g / 100 ml)
      </div>
      <div className="aisle-compare__card">
        <div className="aisle-compare__scroll">
          <table className="aisle-compare__table">
            <thead>
              <tr>
                <th className="aisle-compare__th-nutrient">Nutrient</th>
                {cols.map((name, idx) => {
                  const matched = findProductForCol(name, idx);
                  return (
                    <th
                      key={idx}
                      className={
                        "aisle-compare__th-prod" +
                        (hasPick ? (pickedWinner === idx ? " is-picked" : " is-dim") : "")
                      }
                      data-testid={`compare-col-${idx}`}
                    >
                      <div className="aisle-compare__col-head">
                        {matched && (
                          <ProductThumb
                            src={matched.imageUrl}
                            name={matched.name}
                            category={matched.primaryCategory}
                            source={matched.source}
                            size="xs"
                          />
                        )}
                        <span className="aisle-compare__col-name">{name}</span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {normalizedRows.map((row, rIdx) => {
                const isNutriScoreRow = /nutri[-\s]?score/i.test(row.nutrient);
                const shortLabel = shortNutrientLabel(row.nutrient);
                return (
                  <tr
                    key={rIdx}
                    className={row.nutrient === pickedRow ? "aisle-compare__row is-picked" : "aisle-compare__row"}
                    role="button"
                    tabIndex={0}
                    aria-pressed={row.nutrient === pickedRow}
                    data-testid="compare-row"
                    onClick={() => pickRow(row.nutrient)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pickRow(row.nutrient);
                      }
                    }}
                  >
                    <td className="aisle-compare__label">
                      {shortLabel ? (
                        <>
                          <span className="aisle-compare__label-full">{row.nutrient}</span>
                          <span className="aisle-compare__label-short">{shortLabel}</span>
                        </>
                      ) : (
                        row.nutrient
                      )}
                    </td>
                    {cols.map((_, cIdx) => {
                      const val = strs(row.values)[cIdx] ?? "—";
                      const isWinner = typeof row.winner === "number" && row.winner === cIdx;
                      const nsGrade = val.trim().toLowerCase();
                      const renderNsBadge = isNutriScoreRow && /^[a-e]$/.test(nsGrade);
                      return (
                        <td
                          key={cIdx}
                          className={
                            (isWinner ? "aisle-compare__cell is-winner" : "aisle-compare__cell") +
                            (hasPick ? (pickedWinner === cIdx ? " is-picked" : " is-dim") : "")
                          }
                        >
                          {renderNsBadge ? (
                            <NutriScoreSvg grade={nsGrade} size="sm" />
                          ) : (
                            <span>{val}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── FilterChips ─────────────────────────────────────────────────────────────

const FILTER_LABELS: Record<string, string> = {
  no_palm_oil: "No palm oil",
  vegan: "Vegan",
  nutriscore_ab: "Nutri-Score A/B",
  low_sugar: "Low sugar (≤5 g)",
};

function parseFilterOption(raw: string): { value: string; label: string } {
  const colon = raw.indexOf(":");
  if (colon > 0) {
    return { value: raw.slice(0, colon).trim(), label: raw.slice(colon + 1).trim() };
  }
  const value = raw.trim();
  return { value, label: FILTER_LABELS[value] ?? value.replace(/_/g, " ") };
}

export function FilterChipsView({
  options,
  selectedProp,
}: {
  options: string[];
  selectedProp: unknown;
}) {
  const isStreaming = useIsStreaming();
  const field = useStateField<string>("selected", selectedProp as string);
  const { markFilterUsed } = useAisleRuntime();

  const currentStr = typeof field.value === "string" ? field.value : "";
  const activeSet = useMemo(
    () => new Set(currentStr.split(",").map((s) => s.trim()).filter(Boolean)),
    [currentStr],
  );

  const parsedOptions = useMemo(() => options.map(parseFilterOption), [options]);

  const toggle = (val: string) => {
    if (isStreaming) return;
    const next = new Set(activeSet);
    if (next.has(val)) next.delete(val);
    else next.add(val);
    markFilterUsed();
    field.setValue([...next].join(","));
  };

  return (
    <div
      className="aisle-filter-chips aisle-reveal"
      data-testid="aisle-filter-chips"
      role="group"
      aria-label="Filter alternatives"
    >
      {parsedOptions.map((opt) => {
        const active = activeSet.has(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            disabled={isStreaming}
            aria-pressed={active}
            onClick={() => toggle(opt.value)}
            className={active ? "aisle-f-chip is-active" : "aisle-f-chip"}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── ProductList ─────────────────────────────────────────────────────────────

function InlineCompare({ a, b }: { a: SimilarProductItem; b: SimilarProductItem }) {
  const [data, setData] = useState<{ names: string[]; rows: CompareRowInput[] }>(() =>
    buildCompareRows(fromSimilarItem(a), fromSimilarItem(b)),
  );
  const { noteInstant } = useAisleRuntime();

  useEffect(() => {
    let cancelled = false;
    const asComparable = (p: ProductSummary | null, fallback: SimilarProductItem): ComparableProduct =>
      p ? { name: p.name, nutriscore: p.nutriscore, nutriments: p.nutriments } : fromSimilarItem(fallback);
    setData(buildCompareRows(fromSimilarItem(a), fromSimilarItem(b)));
    void Promise.all([
      fetchProductByBarcode(a.code).catch(() => null),
      fetchProductByBarcode(b.code).catch(() => null),
    ]).then(([pa, pb]) => {
      if (!cancelled) setData(buildCompareRows(asComparable(pa, a), asComparable(pb, b)));
    });
    noteInstant?.();
    return () => {
      cancelled = true;
    };
    // noteInstant is stable per answer; recompute only when the pair changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.code, b.code]);

  return (
    <div className="aisle-inline-compare" data-testid="inline-compare">
      <div className="aisle-inline-compare__head">
        <span className="aisle-zero-calls" data-testid="compare-zero-calls">
          0 model calls, from Open Food Facts
        </span>
      </div>
      <NutrientCompareView
        products={data.names}
        rows={data.rows}
        local
        colProducts={[
          { name: a.name, imageUrl: a.imageUrl, primaryCategory: a.primaryCategory },
          { name: b.name, imageUrl: b.imageUrl, primaryCategory: b.primaryCategory },
        ]}
      />
    </div>
  );
}

export function ProductListView({ query, pickedProp }: { query: unknown; pickedProp?: unknown }) {
  const isQueryLoading = useIsQueryLoading();
  const { filterUsed, filterRefetchCount, onOpenBarcode, onAddToList, isInShoppingList, goals = [] } =
    useAisleRuntime();
  const [selectMode, setSelectMode] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const pickedField = useStateField<string>("picked", pickedProp as string);
  const pickedCodes = useMemo(
    () => (typeof pickedField.value === "string" ? pickedField.value.split(",").filter(Boolean) : []),
    [pickedField.value],
  );

  const rawItems: SimilarProductItem[] = useMemo(() => {
    if (Array.isArray(query)) return query as SimilarProductItem[];
    if (query && typeof query === "object" && Array.isArray((query as { products?: unknown }).products)) {
      return (query as { products: SimilarProductItem[] }).products;
    }
    return [];
  }, [query]);
  const items = useMemo(() => applyGoals(rawItems, goals), [rawItems, goals]);
  const visibleItems = showAll || selectMode ? items : items.slice(0, 3);
  const goalsEmptied = goals.length > 0 && rawItems.length > 0 && items.length === 0;

  const togglePick = (code: string) => {
    const has = pickedCodes.includes(code);
    const next = has ? pickedCodes.filter((c) => c !== code) : [...pickedCodes, code].slice(-2);
    pickedField.setValue(next.join(","));
  };
  const pickedItems = pickedCodes
    .map((c) => rawItems.find((i) => i.code === c))
    .filter((i): i is SimilarProductItem => Boolean(i));

  const categoryRaw =
    query && typeof query === "object" && typeof (query as { category?: unknown }).category === "string"
      ? (query as { category: string }).category.replace(/-/g, " ")
      : "";
  const category = categoryRaw
    ? categoryRaw.charAt(0).toUpperCase() + categoryRaw.slice(1)
    : "";

  const rawCategory =
    query && typeof query === "object" && typeof (query as { category?: unknown }).category === "string"
      ? (query as { category: string }).category
      : "foods";

  const firstGoalLabel = goals.length > 0 ? GOALS.find((g) => g.id === goals[0])?.label.toLowerCase() ?? goals[0] : "";

  return (
    <div
      className={selectMode ? "aisle-product-list is-select-mode aisle-reveal" : "aisle-product-list aisle-reveal"}
      data-testid="aisle-product-list"
    >
      <div className="aisle-product-list__header">
        <div className="aisle-product-list__title-group">
          <span className="aisle-product-list__title">
            {category ? `${category} (${items.length})` : `Pick instead (${items.length})`}
          </span>
          {goals.length > 0 && (
            <span className="aisle-goals-tag" data-testid="goals-tag">
              Sorted for: {firstGoalLabel}{goals.length > 1 ? ` +${goals.length - 1}` : ""}
            </span>
          )}
          {(filterUsed || filterRefetchCount > 0) && (
            <span
              key={filterUsed ? `pulse-${filterRefetchCount}` : "init"}
              className={filterUsed ? "aisle-zero-calls is-pulsing" : "aisle-zero-calls"}
              data-testid="zero-model-calls"
            >
              0 model calls
            </span>
          )}
        </div>

        {items.length >= 2 && (
          <button
            type="button"
            className={selectMode ? "aisle-select-toggle is-active" : "aisle-select-toggle"}
            aria-pressed={selectMode}
            onClick={() => {
              const next = !selectMode;
              setSelectMode(next);
              if (!next && pickedCodes.length > 0) {
                pickedField.setValue("");
              }
            }}
            data-testid="select-compare-toggle"
          >
            {selectMode ? "Done" : "Select"}
          </button>
        )}
      </div>

      {isQueryLoading && items.length === 0 ? (
        <div className="aisle-skeleton-list" aria-label="Loading products from Open Food Facts">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aisle-skeleton-row">
              <div className="aisle-skeleton-row__thumb" />
              <div className="aisle-skeleton-row__lines">
                <div className="aisle-skeleton__bar is-lg" />
                <div className="aisle-skeleton__bar is-sm" />
              </div>
              <div className="aisle-skeleton-row__end" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="aisle-muted" style={{ margin: "10px 0 0" }}>
          {goalsEmptied
            ? "None of these match all your goals."
            : "No matching products found. Clear a filter above."}
        </p>
      ) : (
        <div className="aisle-product-list__items" style={{ opacity: isQueryLoading ? 0.65 : 1 }}>
          {visibleItems.map((item) => {
            const added = isInShoppingList?.(item.code) ?? false;
            const picked = pickedCodes.includes(item.code);
            return (
              <div key={item.code} className={picked ? "aisle-product-row-wrap is-picked" : "aisle-product-row-wrap"}>
                <button
                  type="button"
                  className="aisle-product-row"
                  onClick={() => (selectMode ? togglePick(item.code) : onOpenBarcode?.(item.code))}
                >
                  <ProductThumb
                    src={item.imageUrl}
                    name={item.name}
                    category={item.primaryCategory || rawCategory}
                    size="md"
                  />
                  <div className="aisle-product-row__info">
                    <div className="aisle-product-row__name">{item.name}</div>
                  </div>
                  <div className="aisle-product-row__metrics">
                    {item.sugars != null ? (
                      <div className="aisle-metric-hero" aria-label={`${item.sugars} grams sugar per 100 g`}>
                        <span className="aisle-metric-hero__val">{item.sugars} g</span>
                        <span className="aisle-metric-hero__lbl">sugar</span>
                      </div>
                    ) : item.salt != null ? (
                      <div className="aisle-metric-hero" aria-label={`${item.salt} grams salt per 100 g`}>
                        <span className="aisle-metric-hero__val">{item.salt} g</span>
                        <span className="aisle-metric-hero__lbl">salt</span>
                      </div>
                    ) : null}
                    {item.nutriscore && (
                      <NutriScoreSvg grade={item.nutriscore} size="sm" variant="letter" />
                    )}
                  </div>
                </button>
                {selectMode ? (
                  <label className={picked ? "aisle-row-compare is-on" : "aisle-row-compare"}>
                    <input
                      type="checkbox"
                      checked={picked}
                      onChange={() => togglePick(item.code)}
                      data-testid="row-compare"
                      aria-label={`Compare ${item.name}`}
                    />
                  </label>
                ) : (
                  onAddToList && (
                    <button
                      type="button"
                      className={added ? "aisle-row-add-btn is-added" : "aisle-row-add-btn"}
                      aria-label={added ? `${item.name} in shopping list` : `Add ${item.name} to shopping list`}
                      onClick={() =>
                        onAddToList({
                          code: item.code,
                          name: item.name,
                          brand: item.brand,
                          quantity: item.quantity,
                          category: rawCategory,
                        })
                      }
                    >
                      {added ? <Check size={16} aria-hidden /> : <Plus size={18} aria-hidden />}
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {!showAll && !selectMode && items.length > 3 && (
        <button
          type="button"
          className="aisle-show-all-btn"
          onClick={() => setShowAll(true)}
          data-testid="list-show-all"
        >
          Show all {items.length}
        </button>
      )}

      {pickedItems.length === 2 && <InlineCompare a={pickedItems[0]} b={pickedItems[1]} />}
      {selectMode && pickedItems.length === 1 && (
        <p className="aisle-inline-compare__hint">Pick one more to compare.</p>
      )}
    </div>
  );
}

// ─── AdditiveCard ────────────────────────────────────────────────────────────

export function AdditiveCardView({
  code,
  name,
  role,
  notes,
}: {
  code: string;
  name: string;
  role: string;
  notes: string;
}) {
  return (
    <div className="aisle-additive aisle-reveal" data-testid="aisle-additive">
      <div className="aisle-additive__top">
        <span className="aisle-additive__code">{code}</span>
        <span className="aisle-additive__role">{role}</span>
      </div>
      <h3 className="aisle-additive__name">{name}</h3>
      <p className="aisle-additive__notes">{notes}</p>
    </div>
  );
}

// ─── PricePer100g ────────────────────────────────────────────────────────────

export function PricePer100gView({
  title,
  productName,
  weightGrams,
  packPrice,
  compareName,
  compareWeightGrams,
  comparePrice,
}: {
  title: string;
  productName: string;
  weightGrams: number;
  packPrice?: number;
  compareName?: string;
  compareWeightGrams?: number;
  comparePrice?: number;
}) {
  const [priceA, setPriceA] = useState(packPrice != null ? String(packPrice) : "");
  const [gramsA, setGramsA] = useState(weightGrams > 0 ? String(weightGrams) : "100");
  const [priceB, setPriceB] = useState(comparePrice != null ? String(comparePrice) : "");
  const [gramsB, setGramsB] = useState(
    compareWeightGrams && compareWeightGrams > 0 ? String(compareWeightGrams) : "100",
  );
  const [currency, setCurrency] = useState<"$" | "£" | "€">("€");

  const calc = (pStr: string, gStr: string) => {
    const p = Number(pStr);
    const g = Number(gStr);
    if (!Number.isFinite(p) || !Number.isFinite(g) || p <= 0 || g <= 0) return null;
    return (p / g) * 100;
  };

  const per100A = calc(priceA, gramsA);
  const per100B = compareName ? calc(priceB, gramsB) : null;

  return (
    <div className="aisle-price-calc aisle-reveal" data-testid="aisle-price-calc">
      <div className="aisle-price-calc__head">
        <span style={{ fontSize: 16, fontWeight: 600 }}>{title || "Price per 100 g"}</span>
        <div className="aisle-currency-toggle" role="group" aria-label="Currency">
          {(["€", "£", "$"] as const).map((sym) => (
            <button
              key={sym}
              type="button"
              className={currency === sym ? "is-active" : ""}
              onClick={() => setCurrency(sym)}
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      <div className="aisle-price-calc__grid">
        <div className="aisle-price-calc__item">
          <div className="aisle-price-calc__name">{productName || "Product"}</div>
          <div className="aisle-price-calc__inputs">
            <label>
              <span>Pack price ({currency})</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="3.49"
                className="aisle-price-tag-input"
                value={priceA}
                onChange={(e) => setPriceA(e.target.value)}
              />
            </label>
            <label>
              <span>Size (g / ml)</span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                className="aisle-price-size-input"
                value={gramsA}
                onChange={(e) => setGramsA(e.target.value)}
              />
            </label>
          </div>
          <div className="aisle-price-calc__result">
            {per100A != null ? (
              <>
                <span className="aisle-price-calc__hero">
                  {currency}
                  {per100A.toFixed(2)}
                </span>
                <span className="aisle-muted">per 100 g / 100 ml</span>
              </>
            ) : (
              <span className="aisle-muted">Type the shelf price above</span>
            )}
          </div>
        </div>

        {compareName && (
          <div className="aisle-price-calc__item">
            <div className="aisle-price-calc__name">{compareName}</div>
            <div className="aisle-price-calc__inputs">
              <label>
                <span>Pack price ({currency})</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="2.99"
                  className="aisle-price-tag-input"
                  value={priceB}
                  onChange={(e) => setPriceB(e.target.value)}
                />
              </label>
              <label>
                <span>Size (g / ml)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  className="aisle-price-size-input"
                  value={gramsB}
                  onChange={(e) => setGramsB(e.target.value)}
                />
              </label>
            </div>
            <div className="aisle-price-calc__result">
              {per100B != null ? (
                <>
                  <span className="aisle-price-calc__hero">
                    {currency}
                    {per100B.toFixed(2)}
                  </span>
                  <span className="aisle-muted">per 100 g / 100 ml</span>
                </>
              ) : (
                <span className="aisle-muted">Type the second price</span>
              )}
            </div>
          </div>
        )}
      </div>

      {per100A != null && per100B != null && (
        <div className="aisle-price-calc__summary">
          {Math.abs(per100A - per100B) < 0.005 ? (
            "Both cost the same per 100 g/ml."
          ) : per100A < per100B ? (
            <>
              <strong>{productName}</strong> is cheaper by {currency}
              {(per100B - per100A).toFixed(2)} per 100 g/ml.
            </>
          ) : (
            <>
              <strong>{compareName}</strong> is cheaper by {currency}
              {(per100A - per100B).toFixed(2)} per 100 g/ml.
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── BasketTable ─────────────────────────────────────────────────────────────

export interface BasketRowInput {
  product: string;
  cells: string[];
}

function classifyCellTone(raw: string): "red" | "amber" | "green" | "neutral" {
  const s = raw.trim().toLowerCase();
  if (/^(contains|alert|avoid|fail|red|no)\b|contains:/.test(s)) return "red";
  if (/^(may[\s_-]?contain|trace|traces|check|amber|warn)\b|may contain:/.test(s)) return "amber";
  if (/^(ok|clear|none|safe|green|pass|free)\b/.test(s)) return "green";
  return "neutral";
}

export function BasketTableView({
  concerns,
  rows,
}: {
  concerns: string[];
  rows: Array<{ props?: BasketRowInput } | BasketRowInput>;
}) {
  const { products: activeProducts } = useAisleRuntime();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const cols = concerns.length ? concerns : ["Concern"];
  const normalizedRows: BasketRowInput[] = rows
    .map((r) => ("props" in r && r.props ? r.props : (r as BasketRowInput)))
    .filter((r) => r && r.product);

  const findProduct = (name: string, idx: number) => {
    if (!activeProducts?.length) return undefined;
    const lower = name.trim().toLowerCase();
    return (
      activeProducts.find((p) => p.name.trim().toLowerCase() === lower) ??
      activeProducts[idx]
    );
  };

  return (
    <div className="aisle-compare aisle-reveal" data-testid="aisle-basket-table">
      <div className="aisle-compare__heading">
        Basket check (product × concern)
      </div>

      {isMobile ? (
        <div className="aisle-matrix-cards" data-testid="basket-mobile-cards">
          {normalizedRows.map((row, rIdx) => {
            const matched = findProduct(row.product, rIdx);
            const cellVals = Array.isArray(row.cells) ? row.cells.map(str) : [];
            return (
              <div key={rIdx} className="aisle-matrix-card">
                <div className="aisle-matrix-card__head">
                  {matched && (
                    <ProductThumb
                      src={matched.imageUrl}
                      name={matched.name}
                      category={matched.primaryCategory}
                      size="xs"
                    />
                  )}
                  <span className="aisle-matrix-card__title">{row.product}</span>
                </div>
                <div className="aisle-matrix-card__pills">
                  {cols.map((concern, cIdx) => {
                    const val = cellVals[cIdx] ?? "—";
                    const tone = classifyCellTone(val);
                    return (
                      <span key={cIdx} className={`aisle-matrix-pill is-${tone}`}>
                        <strong>{concern}:</strong> {val}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="aisle-compare__card">
          <div className="aisle-compare__scroll">
            <table className="aisle-compare__table">
              <thead>
                <tr>
                  <th>Product</th>
                  {cols.map((c, idx) => (
                    <th key={idx}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {normalizedRows.map((row, rIdx) => {
                  const matched = findProduct(row.product, rIdx);
                  const cellVals = Array.isArray(row.cells) ? row.cells.map(str) : [];
                  return (
                    <tr key={rIdx}>
                      <td className="aisle-compare__label">
                        <div className="aisle-compare__col-head">
                          {matched && (
                            <ProductThumb
                              src={matched.imageUrl}
                              name={matched.name}
                              category={matched.primaryCategory}
                              size="xs"
                            />
                          )}
                          <span>{row.product}</span>
                        </div>
                      </td>
                      {cols.map((_, cIdx) => {
                        const val = cellVals[cIdx] ?? "—";
                        const tone = classifyCellTone(val);
                        return (
                          <td key={cIdx} className={`aisle-matrix-cell is-${tone}`}>
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PeopleMatrix ────────────────────────────────────────────────────────────

function parseMatrixCell(raw: string): { status: "ok" | "contains" | "may_contain"; detail?: string } {
  const s = raw.trim();
  const colonIdx = s.indexOf(":");
  const head = (colonIdx > 0 ? s.slice(0, colonIdx) : s).trim().toLowerCase().replace(/[\s-]+/g, "_");
  const detail = colonIdx > 0 ? s.slice(colonIdx + 1).trim() : undefined;

  if (head === "contains" || head === "red" || head === "no" || head === "avoid" || head === "unsafe") {
    return { status: "contains", detail };
  }
  if (head === "may_contain" || head === "may" || head === "trace" || head === "traces" || head === "amber" || head === "check") {
    return { status: "may_contain", detail };
  }
  return { status: "ok", detail };
}

export function PeopleMatrixView({
  people,
  products,
  cells,
}: {
  people: string[];
  products: string[];
  cells: unknown[];
}) {
  const { products: activeProducts } = useAisleRuntime();
  const isMobile = useMediaQuery("(max-width: 767px)");
  // "Me" is the stored name of the default person; show it as "You" in copy.
  const rowNames = people.length ? people.map((n) => (n.trim() === "Me" ? "You" : n)) : ["You"];
  const colNames = products.length ? products : ["Product"];

  const getCellRaw = (rIdx: number, cIdx: number): string => {
    if (!Array.isArray(cells)) return "ok";
    const maybeRow = cells[rIdx];
    if (Array.isArray(maybeRow)) {
      return str(maybeRow[cIdx] ?? "ok");
    }
    const flatIdx = rIdx * colNames.length + cIdx;
    return str(cells[flatIdx] ?? "ok");
  };

  const findProduct = (name: string, idx: number) => {
    if (!activeProducts?.length) return undefined;
    const lower = name.trim().toLowerCase();
    return (
      activeProducts.find((p) => p.name.trim().toLowerCase() === lower) ??
      activeProducts[idx]
    );
  };

  return (
    <div className="aisle-compare aisle-reveal" data-testid="aisle-people-matrix">
      <div className="aisle-compare__heading">
        Household compatibility matrix
      </div>

      {isMobile ? (
        <div className="aisle-matrix-cards" data-testid="people-matrix-mobile-cards">
          {colNames.map((pName, cIdx) => {
            const matched = findProduct(pName, cIdx);
            return (
              <div key={cIdx} className="aisle-matrix-card">
                <div className="aisle-matrix-card__head">
                  {matched && (
                    <ProductThumb
                      src={matched.imageUrl}
                      name={matched.name}
                      category={matched.primaryCategory}
                      size="xs"
                    />
                  )}
                  <span className="aisle-matrix-card__title">{pName}</span>
                </div>
                <div className="aisle-matrix-card__pills">
                  {rowNames.map((personName, rIdx) => {
                    const parsed = parseMatrixCell(getCellRaw(rIdx, cIdx));
                    const tone =
                      parsed.status === "contains"
                        ? "red"
                        : parsed.status === "may_contain"
                          ? "amber"
                          : "green";
                    const label =
                      parsed.status === "contains"
                        ? "✗ Contains"
                        : parsed.status === "may_contain"
                          ? "! May contain"
                          : "✓ OK";
                    return (
                      <span key={rIdx} className={`aisle-matrix-pill is-${tone}`}>
                        <strong>{personName}:</strong> {label}
                        {parsed.detail ? ` (${parsed.detail})` : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="aisle-compare__card">
          <div className="aisle-compare__scroll">
            <table className="aisle-compare__table">
              <thead>
                <tr>
                  <th>Person</th>
                  {colNames.map((pName, cIdx) => {
                    const matched = findProduct(pName, cIdx);
                    return (
                      <th key={cIdx}>
                        <div className="aisle-compare__col-head">
                          {matched && (
                            <ProductThumb
                              src={matched.imageUrl}
                              name={matched.name}
                              category={matched.primaryCategory}
                              size="xs"
                            />
                          )}
                          <span className="aisle-compare__col-name">{pName}</span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rowNames.map((personName, rIdx) => (
                  <tr key={rIdx}>
                    <td className="aisle-compare__label">{personName}</td>
                    {colNames.map((_, cIdx) => {
                      const parsed = parseMatrixCell(getCellRaw(rIdx, cIdx));
                      const tone =
                        parsed.status === "contains"
                          ? "red"
                          : parsed.status === "may_contain"
                            ? "amber"
                            : "green";
                      const label =
                        parsed.status === "contains"
                          ? "✗ Contains"
                          : parsed.status === "may_contain"
                            ? "! May contain"
                            : "✓ OK";
                      return (
                        <td key={cIdx} className={`aisle-matrix-cell is-${tone}`}>
                          <span className="aisle-matrix-cell__status">{label}</span>
                          {parsed.detail && (
                            <span className="aisle-matrix-cell__detail"> ({parsed.detail})</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Text helper ─────────────────────────────────────────────────────────────

export function AisleTextView({ content, tone }: { content: string; tone?: string }) {
  if (tone === "muted" || tone === "note") {
    return <p className="aisle-text aisle-text--muted aisle-reveal">{content}</p>;
  }
  if (tone === "lead") {
    return <p className="aisle-text aisle-text--lead aisle-reveal">{content}</p>;
  }
  return (
    <div className="aisle-text aisle-reveal">
      <TextContentWrapper textMarkdown={content} />
    </div>
  );
}

// ─── MealPlan, IngredientList, CookSteps, SwapIdea ───────────────────────────

export interface MealDishInput {
  name: string;
  time: string;
  servings: number;
  eaters: string[];
  summary?: string;
}

export interface IngredientItemInput {
  name: string;
  quantity: number | string;
  unit: string;
  aisle: string;
  category?: string;
}

export interface CookStepInput {
  instruction: string;
  durationSeconds?: number | null;
  durationLabel?: string | null;
  scene?: string | null;
}

export function MealPlanView({
  title,
  dishes,
  note,
}: {
  title: string;
  dishes: Array<{ props?: MealDishInput } | MealDishInput>;
  note?: string;
}) {
  const { lang = "en", onSyncMealPlan, onStartCookMode } = useAisleRuntime();
  const normalizedDishes: MealDish[] = useMemo(
    () =>
      dishes
        .map((d) => ("props" in d && d.props ? d.props : (d as MealDishInput)))
        .filter((d) => d && d.name)
        .slice(0, 3)
        .map((d) => ({
          name: str(d.name),
          time: str(d.time || "25 min"),
          servings: typeof d.servings === "number" && d.servings > 0 ? d.servings : 4,
          summary: d.summary ? str(d.summary) : undefined,
          eaters: Array.isArray(d.eaters) ? d.eaters.map(str).filter(Boolean).map(parseEaterToken) : [],
          ingredients: [],
        })),
    [dishes],
  );

  const lastSyncRef = useRef("");
  useEffect(() => {
    if (normalizedDishes.length === 0) return;
    const sig = JSON.stringify({ title, dishes: normalizedDishes });
    if (sig === lastSyncRef.current) return;
    lastSyncRef.current = sig;
    onSyncMealPlan?.(title || "Meal plan", normalizedDishes);
  }, [title, normalizedDishes, onSyncMealPlan]);

  const { headline, subtitle } = formatAnswerHeadline(title || "Meal plan");

  return (
    <div className="aisle-meal-plan aisle-reveal" data-testid="aisle-meal-plan">
      <div className="aisle-meal-plan__head">
        <h2 className="aisle-meal-plan__title">{headline}</h2>
        {subtitle && <p className="aisle-answer-subtitle">{subtitle}</p>}
      </div>
      <div className="aisle-meal-plan__dishes">
        {normalizedDishes.map((dish, idx) => (
          <article key={`${dish.name}-${idx}`} className="aisle-meal-dish" data-testid="meal-dish-card">
            <div className="aisle-meal-dish__head">
              <h3 className="aisle-meal-dish__name">{dish.name}</h3>
              <div className="aisle-meal-dish__meta">
                <span className="aisle-tag">
                  <Clock size={12} aria-hidden />
                  <span>{dish.time}</span>
                </span>
                <span className="aisle-tag">
                  <Users size={12} aria-hidden />
                  <span>{dish.servings} servings</span>
                </span>
              </div>
            </div>

            {dish.summary && <p className="aisle-muted" style={{ margin: "4px 0 8px" }}>{dish.summary}</p>}

            {dish.eaters.length > 0 && (
              <div className="aisle-meal-dish__eaters" data-testid="meal-dish-eaters">
                {dish.eaters.map((eater, eIdx) => (
                  <span
                    key={`${eater.name}-${eIdx}`}
                    className={`aisle-eater-chip ${eater.ok ? "is-ok" : "is-fail"}`}
                    data-testid="meal-eater-chip"
                    title={eater.reason}
                  >
                    <span>{eater.ok ? "✓" : "✗"}</span>
                    <span>{eater.name}</span>
                    {eater.reason && <span className="aisle-eater-chip__reason">({eater.reason})</span>}
                  </span>
                ))}
              </div>
            )}

            <div className="aisle-meal-dish__foot">
              <span className="aisle-meal-dish__disclaimer" data-testid="meal-dish-disclaimer">
                {note?.trim() || t(lang, "mealDishNote")}
              </span>
              {onStartCookMode && (
                <button
                  type="button"
                  className="aisle-btn-secondary"
                  onClick={() => onStartCookMode(dish.name, dish.servings)}
                  data-testid={`meal-cook-btn-${idx}`}
                >
                  <ChefHat size={15} aria-hidden />
                  <span>{t(lang, "mealStartCooking")}</span>
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function IngredientListView({
  dish,
  servings,
  items,
}: {
  dish: string;
  servings: number;
  items: Array<{ props?: IngredientItemInput } | IngredientItemInput>;
}) {
  const {
    lang = "en",
    history = [],
    shoppingList = [],
    activeMeal,
    onAddMissingToList,
    onSyncMealPlan,
    onOpenIngredientSwap,
  } = useAisleRuntime();
  const baseServings = servings > 0 ? servings : 4;
  const [targetServings, setTargetServings] = useState(baseServings);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const normalizedItems = useMemo(
    () =>
      items
        .map((it) => ("props" in it && it.props ? it.props : (it as IngredientItemInput)))
        .filter((it) => it && it.name)
        .map((it, idx) => {
          const parsedQty = typeof it.quantity === "number" ? it.quantity : Number(String(it.quantity).replace(/[^\d.]/g, "")) || 1;
          return {
            id: `${dish}-${idx}-${str(it.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            name: str(it.name),
            quantity: parsedQty,
            unit: str(it.unit),
            aisle: str(it.aisle || "Pantry & Bakery"),
            category: it.category ? str(it.category) : undefined,
          };
        }),
    [dish, items],
  );

  // Sync ingredients to active meal state for Store Mode tick-off & warnings
  const lastIngSyncRef = useRef("");
  useEffect(() => {
    if (!dish || normalizedItems.length === 0) return;
    const scaledList = normalizedItems.map((it) => ({
      id: it.id,
      name: it.name,
      quantity: scaleIngredientQuantity(it.quantity, baseServings, targetServings),
      unit: it.unit,
      aisle: it.aisle,
      category: it.category,
    }));
    const sig = JSON.stringify({ dish, targetServings, scaledList });
    if (sig === lastIngSyncRef.current) return;
    lastIngSyncRef.current = sig;
    onSyncMealPlan?.(activeMeal?.title || "Meal plan", [
      {
        name: dish,
        time: "25 min",
        servings: targetServings,
        eaters: [],
        ingredients: scaledList,
      },
    ]);
  }, [dish, normalizedItems, targetServings, baseServings, activeMeal?.title, onSyncMealPlan]);

  const activeDish = useMemo(
    () => activeMeal?.dishes.find((d) => d.name.toLowerCase() === dish.toLowerCase()),
    [activeMeal, dish],
  );

  const enriched = useMemo(
    () =>
      normalizedItems.map((it) => {
        const scaledQty = scaleIngredientQuantity(it.quantity, baseServings, targetServings);
        const activeIng = activeDish?.ingredients.find(
          (ai) =>
            ai.id === it.id ||
            ai.name.toLowerCase() === it.name.toLowerCase() ||
            ai.swappedFrom?.toLowerCase() === it.name.toLowerCase(),
        );
        const displayName = activeIng?.name || it.name;
        const swappedFrom = activeIng?.swappedFrom;
        const swappedTo = activeIng?.swappedTo;
        const haveIt = isIngredientHaveIt(displayName, it.category ?? it.aisle, history, shoppingList);
        const ticked = Boolean(activeIng?.ticked);
        return { ...it, displayName, swappedFrom, swappedTo, scaledQty, haveIt, ticked };
      }),
    [normalizedItems, baseServings, targetServings, history, shoppingList, activeDish],
  );

  const groupedByAisle = useMemo(() => {
    const map = new Map<string, typeof enriched>();
    for (const item of enriched) {
      const bucket = map.get(item.aisle) ?? [];
      bucket.push(item);
      map.set(item.aisle, bucket);
    }
    return Array.from(map.entries());
  }, [enriched]);

  const missingItems = enriched.filter((it) => !it.haveIt);

  const handleAddMissing = () => {
    if (!onAddMissingToList || missingItems.length === 0) return;
    onAddMissingToList(
      dish,
      missingItems.map((it) => ({
        name: it.displayName,
        quantity: formatScaledQuantity(it.scaledQty, it.unit),
        aisle: it.aisle,
        category: it.category || it.aisle,
        dishName: dish,
      })),
    );
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="aisle-ingredient-list aisle-reveal" data-testid="aisle-ingredient-list">
      <div className="aisle-ingredient-list__head">
        <div>
          <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 2 }}>
            {dish} — Ingredients
          </div>
          <span className="aisle-muted">
            {missingItems.length} missing, {enriched.length - missingItems.length} {t(lang, "mealHaveIt")}
          </span>
        </div>

        <div className="aisle-servings-ctrl" aria-label="Servings">
          <button
            type="button"
            className="aisle-icon-btn"
            onClick={() => setTargetServings((s) => Math.max(1, s - 1))}
            aria-label="Decrease servings"
            data-testid="servings-dec"
          >
            <Minus size={14} />
          </button>
          <span className="aisle-servings-ctrl__val" data-testid="servings-value">
            {targetServings} srv
          </span>
          <button
            type="button"
            className="aisle-icon-btn"
            onClick={() => setTargetServings((s) => Math.min(20, s + 1))}
            aria-label="Increase servings"
            data-testid="servings-inc"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="aisle-ingredient-list__groups">
        {groupedByAisle.map(([aisle, groupItems]) => (
          <div key={aisle} className="aisle-ingredient-group">
            <div className="aisle-ingredient-group__aisle">{aisle}</div>
            {groupItems.map((item) => (
              <div
                key={item.id}
                className={`aisle-ingredient-row${item.ticked ? " is-ticked" : ""}${item.swappedTo ? " is-swapped" : ""}`}
                data-testid="ingredient-row"
              >
                <span className="aisle-ingredient-row__qty" data-testid="ingredient-qty">
                  {formatScaledQuantity(item.scaledQty, item.unit)}
                </span>
                <span className="aisle-ingredient-row__name">
                  {item.swappedFrom && item.swappedTo ? (
                    <>
                      <span>{item.displayName}</span>
                      <span className="aisle-swap-inline-tag" data-testid="ingredient-swapped-tag">
                        {item.swappedFrom} → {item.swappedTo}
                      </span>
                    </>
                  ) : (
                    item.displayName
                  )}
                </span>
                {item.ticked && (
                  <span className="aisle-ticked-tag" data-testid="ingredient-ticked">
                    <Check size={12} aria-hidden />
                    <span>ticked</span>
                  </span>
                )}
                {item.haveIt && !item.ticked && (
                  <span className="aisle-tag aisle-tag--have" data-testid="ingredient-have-it">
                    {t(lang, "mealHaveIt")}
                  </span>
                )}
                {onOpenIngredientSwap && (
                  <button
                    type="button"
                    className="aisle-ingredient-swap-btn"
                    onClick={() =>
                      onOpenIngredientSwap(dish, {
                        id: item.id,
                        name: item.displayName,
                        quantity: item.scaledQty,
                        unit: item.unit,
                        aisle: item.aisle,
                        category: item.category,
                        swappedFrom: item.swappedFrom,
                        swappedTo: item.swappedTo,
                      })
                    }
                    data-testid="ingredient-swap-btn"
                  >
                    I don&apos;t have this
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {onAddMissingToList && (
        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="aisle-btn-primary"
            disabled={missingItems.length === 0}
            onClick={handleAddMissing}
            data-testid="add-missing-btn"
          >
            <ShoppingBag size={15} aria-hidden />
            <span>
              {addedFeedback
                ? "Added!"
                : missingItems.length === 0
                  ? "All items covered"
                  : `${t(lang, "mealAddMissing")} (${missingItems.length})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export function CookStepsView({
  dish,
  servings,
  steps,
}: {
  dish: string;
  servings?: number;
  steps: Array<{ props?: CookStepInput } | CookStepInput>;
}) {
  const { lang = "en", onStartCookMode } = useAisleRuntime();
  const normalizedSteps: CookStepItem[] = useMemo(
    () =>
      steps
        .map((s) => ("props" in s && s.props ? s.props : (s as CookStepInput)))
        .filter((s) => s && s.instruction)
        .map((s) =>
          normalizeCookStepInput({
            instruction: str(s.instruction),
            durationSeconds: typeof s.durationSeconds === "number" ? s.durationSeconds : undefined,
            durationLabel: s.durationLabel == null ? undefined : str(s.durationLabel),
            scene: s.scene == null ? undefined : str(s.scene),
          }),
        ),
    [steps],
  );

  return (
    <div className="aisle-cook-preview aisle-reveal" data-testid="aisle-cook-steps">
      <div className="aisle-cook-preview__head">
        <div>
          <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 2 }}>
            {dish || "Cook steps"}
          </div>
          <span className="aisle-muted">
            {normalizedSteps.length} steps{servings ? ` · ${servings} servings` : ""}
          </span>
        </div>
        {onStartCookMode && (
          <button
            type="button"
            className="aisle-btn-primary"
            onClick={() => onStartCookMode(dish || "Cook", servings ?? 4, normalizedSteps)}
            data-testid="open-cook-mode-btn"
          >
            <ChefHat size={16} aria-hidden />
            <span>{t(lang, "mealStartCooking")}</span>
          </button>
        )}
      </div>

      <ol className="aisle-cook-preview__list">
        {normalizedSteps.map((step, idx) => (
          <li key={idx} className="aisle-cook-preview__item">
            <span>
              {splitStepQuantities(step.instruction).map((seg, sIdx) =>
                seg.isQty ? (
                  <strong key={sIdx} className="aisle-qty-inline">
                    {seg.text}
                  </strong>
                ) : (
                  <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                ),
              )}
            </span>
            {step.durationLabel && (
              <span className="aisle-tag" style={{ marginLeft: 8 }}>
                <Clock size={12} aria-hidden />
                <span>{step.durationLabel}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SwapIdeaView({
  currentName,
  currentBrand,
  currentSugar,
  currentNova,
  currentNutriscore,
  swapName,
  swapBrand,
  swapSugar,
  swapNova,
  swapNutriscore,
  reason,
}: {
  currentName: string;
  currentBrand?: string;
  currentSugar?: string;
  currentNova?: number;
  currentNutriscore?: string;
  swapName: string;
  swapBrand?: string;
  swapSugar?: string;
  swapNova?: number;
  swapNutriscore?: string;
  reason: string;
}) {
  const { products: activeProducts, profile = EMPTY_PROFILE, onAddToList } = useAisleRuntime();

  const parseNum = (s?: string): number | null => {
    if (!s) return null;
    const m = s.match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : null;
  };
  const parseNs = (s?: string): ProductSummary["nutriscore"] => {
    const c = (s ?? "").trim().toLowerCase();
    return c === "a" || c === "b" || c === "c" || c === "d" || c === "e" ? c : null;
  };
  const parseNova = (n?: number): ProductSummary["nova"] =>
    n === 1 || n === 2 || n === 3 || n === 4 ? n : null;

  const matchedCurrent = activeProducts?.find(
    (p) => p.name.toLowerCase() === currentName.toLowerCase(),
  );

  const currentProd: ProductSummary = matchedCurrent ?? {
    code: currentName,
    name: currentName,
    brand: currentBrand || "",
    quantity: "",
    imageUrl: null,
    nutriscore: parseNs(currentNutriscore),
    nova: parseNova(currentNova),
    allergens: [],
    traces: [],
    ingredientsText: "",
    additives: [],
    categories: [],
    primaryCategory: "foods",
    palmOil: "unknown",
    vegan: "unknown",
    nutriments: {
      energyKcal: null,
      sugars: parseNum(currentSugar),
      salt: null,
      saturatedFat: null,
      fat: null,
      fiber: null,
      proteins: null,
    },
  };

  const swapProd: ProductSummary = {
    code: `swap:${swapName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name: swapName,
    brand: swapBrand || "",
    quantity: "",
    imageUrl: null,
    nutriscore: parseNs(swapNutriscore),
    nova: parseNova(swapNova),
    allergens: [],
    traces: [],
    ingredientsText: "",
    additives: [],
    categories: [],
    primaryCategory: matchedCurrent?.primaryCategory || "foods",
    palmOil: "unknown",
    vegan: "unknown",
    nutriments: {
      energyKcal: null,
      sugars: parseNum(swapSugar),
      salt: null,
      saturatedFat: null,
      fat: null,
      fiber: null,
      proteins: null,
    },
  };

  return (
    <div className="aisle-swap-idea aisle-reveal" data-testid="aisle-swap-idea">
      <SwapComparisonCard
        current={currentProd}
        candidate={swapProd}
        profile={profile}
        candidateLabel="Swap option"
        reason={reason}
      />
      {onAddToList && (
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="aisle-btn-secondary"
            onClick={() =>
              onAddToList({
                name: swapProd.name,
                brand: swapProd.brand,
                category: swapProd.primaryCategory,
                product: swapProd,
              })
            }
          >
            <Plus size={15} aria-hidden />
            <span>Add {swapProd.name} to list</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Substitutes (Phase 12) ──────────────────────────────────────────────────

export interface SubstituteOptionInput {
  name: string;
  ratio: string;
  tags: string[];
  note: string;
}

export function SubstituteOptionCardList({
  options,
  onUse,
  onAddToList,
  isInList,
  busy = false,
}: {
  options: EnrichedSubstitute[];
  onUse?: (opt: EnrichedSubstitute) => void;
  onAddToList?: (opt: EnrichedSubstitute) => void;
  isInList?: (name: string) => boolean;
  busy?: boolean;
}) {
  return (
    <div className="aisle-sub-options" data-testid="substitute-options-list">
      {options.map((opt, idx) => {
        const flagged = opt.conflicts.length > 0;
        const alreadyInList = isInList ? isInList(opt.name) : false;
        return (
          <article
            key={`${opt.name}-${idx}`}
            className={`aisle-sub-card${flagged ? " is-flagged" : ""}${opt.haveIt ? " is-have" : ""}`}
            data-testid="substitute-option-card"
            data-flagged={flagged ? "true" : "false"}
          >
            <div className="aisle-sub-card__top">
              <div className="aisle-sub-card__title-row">
                <strong className="aisle-sub-card__name">{opt.name}</strong>
                {opt.haveIt && (
                  <span className="aisle-tag aisle-tag--have" data-testid="substitute-have-tag">
                    you have this
                  </span>
                )}
              </div>
              <div className="aisle-sub-card__ratio">{opt.ratio}</div>
            </div>

            {opt.tags.length > 0 && (
              <div className="aisle-sub-card__tags">
                {opt.tags.map((tag) => (
                  <span key={tag} className="aisle-sub-tag">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <p className="aisle-sub-card__note">{opt.note}</p>

            {flagged && (
              <div className="aisle-sub-card__conflict" role="alert" data-testid="substitute-conflict-note">
                <AlertTriangle size={14} aria-hidden />
                <span>{opt.conflicts.join(" · ")}</span>
              </div>
            )}

            <div className="aisle-sub-card__actions">
              {onUse && (
                <button
                  type="button"
                  className={flagged ? "aisle-btn-secondary" : "aisle-btn-primary"}
                  disabled={busy}
                  onClick={() => onUse(opt)}
                  data-testid="substitute-use-btn"
                >
                  Use this
                </button>
              )}
              {!opt.haveIt && onAddToList && (
                <button
                  type="button"
                  className="aisle-btn-ghost"
                  disabled={alreadyInList}
                  onClick={() => onAddToList(opt)}
                  data-testid="substitute-add-list-btn"
                >
                  {alreadyInList ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
                  <span>{alreadyInList ? "On list" : "Add to list"}</span>
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function SubstitutesView({
  ingredient,
  quantity,
  options,
}: {
  ingredient: string;
  quantity?: string;
  options: Array<{ props?: SubstituteOptionInput } | SubstituteOptionInput>;
}) {
  const {
    profile = EMPTY_PROFILE,
    substituteEaters,
    history = [],
    shoppingList = [],
    onSelectSubstitute,
    onAddToList,
    isInShoppingList,
  } = useAisleRuntime();

  const rawOptions: SubstituteSpec[] = useMemo(
    () =>
      options
        .map((o) => ("props" in o && o.props ? o.props : (o as SubstituteOptionInput)))
        .filter((o) => o && o.name)
        .slice(0, 3)
        .map((o) => ({
          name: str(o.name),
          ratio: str(o.ratio),
          tags: Array.isArray(o.tags) ? o.tags.map(str).filter(Boolean) : [],
          note: str(o.note),
        })),
    [options],
  );

  const eaters = substituteEaters ?? profile.people;
  const enriched = useMemo(
    () => prepareSubstituteOptions(rawOptions, { eaters, history, shoppingList }),
    [rawOptions, eaters, history, shoppingList],
  );

  return (
    <div className="aisle-substitutes aisle-reveal" data-testid="aisle-substitutes">
      <div className="aisle-substitutes__head">
        <strong>
          Substitutes for {quantity ? `${quantity} ` : ""}
          {ingredient}
        </strong>
      </div>
      <SubstituteOptionCardList
        options={enriched}
        onUse={onSelectSubstitute ? (opt) => onSelectSubstitute(ingredient, opt) : undefined}
        onAddToList={
          onAddToList
            ? (opt) =>
                onAddToList({
                  name: opt.name,
                  quantity: quantity || "",
                  category: "foods",
                })
            : undefined
        }
        isInList={isInShoppingList}
      />
    </div>
  );
}
