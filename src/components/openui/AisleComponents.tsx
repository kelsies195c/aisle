import React, { useMemo, useState } from "react";
import { useIsQueryLoading, useIsStreaming, useStateField } from "@openuidev/react-lang";
import { TextContentWrapper } from "@openuidev/react-ui";
import { AlertTriangle, Check, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { useAisleRuntime } from "../../lib/aisle-context";
import type { SimilarProductItem } from "../../lib/off";
import { EU_ALLERGENS } from "../../lib/profile";
import { NovaBadgeSvg, NutriScoreSvg } from "../NutriNovaBadges";
import { ProductThumb } from "../ProductThumb";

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

  return (
    <div
      className={`aisle-verdict aisle-verdict--${cfg.tone} aisle-reveal`}
      data-testid="aisle-verdict"
      data-status={key}
    >
      <div className="aisle-verdict__bar" aria-hidden />
      <div className="aisle-verdict__head">
        <Icon size={44} className="aisle-verdict__icon" aria-hidden />
        <h2 className="aisle-verdict__title">{title}</h2>
      </div>
      {reasons.length > 0 && (
        <ul className="aisle-verdict__reasons">
          {reasons.map((r, i) => (
            <li key={i}>{r}</li>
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

export function IngredientTextView({ text, highlight }: { text: string; highlight: string[] }) {
  const terms = useMemo(
    () => highlight.map((h) => h.trim()).filter(Boolean).sort((a, b) => b.length - a.length),
    [highlight],
  );

  const parts = useMemo(() => {
    if (!text) return [];
    const n = text.length;
    const isMark = new Uint8Array(n);
    const isAllergen = new Uint8Array(n);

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

    const out: Array<{ text: string; mark: boolean; allergen: boolean }> = [];
    let runStart = 0;
    for (let i = 1; i <= n; i++) {
      if (i === n || isMark[i] !== isMark[runStart] || isAllergen[i] !== isAllergen[runStart]) {
        out.push({
          text: text.slice(runStart, i),
          mark: isMark[runStart] === 1,
          allergen: isAllergen[runStart] === 1,
        });
        runStart = i;
      }
    }
    return out;
  }, [text, terms]);

  return (
    <div className="aisle-ingredients aisle-reveal" data-testid="aisle-ingredients">
      <div className="aisle-section-head">Declared ingredients</div>
      <p className="aisle-ingredients__body">
        {parts.length ? (
          parts.map((part, i) => {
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
          })
        ) : (
          <span className="aisle-muted">No ingredients text listed on Open Food Facts.</span>
        )}
      </p>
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

export function NutrientCompareView({
  products,
  rows,
}: {
  products: string[];
  rows: Array<{ props?: CompareRowInput } | CompareRowInput>;
}) {
  const { products: activeProducts } = useAisleRuntime();
  const cols = products.length ? products : ["Product A", "Product B"];
  const normalizedRows: CompareRowInput[] = rows
    .map((r) => ("props" in r && r.props ? r.props : (r as CompareRowInput)))
    .filter((r) => r && r.nutrient);

  const findProductForCol = (name: string, idx: number) => {
    if (!activeProducts?.length) return undefined;
    const lower = name.trim().toLowerCase();
    return (
      activeProducts.find((p) => p.name.trim().toLowerCase() === lower) ??
      activeProducts[idx]
    );
  };

  return (
    <div className="aisle-compare aisle-reveal" data-testid="aisle-compare">
      <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 4 }}>
        Nutrition Facts comparison (per 100 g / 100 ml)
      </div>
      <div className="aisle-compare__bar" aria-hidden />
      <div className="aisle-compare__scroll">
        <table className="aisle-compare__table">
          <thead>
            <tr>
              <th>Nutrient</th>
              {cols.map((name, idx) => {
                const matched = findProductForCol(name, idx);
                return (
                  <th key={idx}>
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
              return (
                <tr key={rIdx}>
                  <td className="aisle-compare__label">{row.nutrient}</td>
                  {cols.map((_, cIdx) => {
                    const val = strs(row.values)[cIdx] ?? "—";
                    const isWinner = typeof row.winner === "number" && row.winner === cIdx;
                    const nsGrade = val.trim().toLowerCase();
                    const renderNsBadge = isNutriScoreRow && /^[a-e]$/.test(nsGrade);
                    return (
                      <td
                        key={cIdx}
                        className={isWinner ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}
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
            className={active ? "aisle-chip is-active" : "aisle-chip"}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── ProductList ─────────────────────────────────────────────────────────────

export function ProductListView({ query }: { query: unknown }) {
  const isQueryLoading = useIsQueryLoading();
  const { filterUsed, filterRefetchCount, onOpenBarcode, onAddToList, isInShoppingList } = useAisleRuntime();

  const items: SimilarProductItem[] = useMemo(() => {
    if (Array.isArray(query)) return query as SimilarProductItem[];
    if (query && typeof query === "object" && Array.isArray((query as { products?: unknown }).products)) {
      return (query as { products: SimilarProductItem[] }).products;
    }
    return [];
  }, [query]);

  const category =
    query && typeof query === "object" && typeof (query as { category?: unknown }).category === "string"
      ? (query as { category: string }).category.replace(/-/g, " ")
      : "";

  const rawCategory =
    query && typeof query === "object" && typeof (query as { category?: unknown }).category === "string"
      ? (query as { category: string }).category
      : "foods";

  return (
    <div className="aisle-product-list aisle-reveal" data-testid="aisle-product-list">
      <div className="aisle-product-list__header">
        <span style={{ fontSize: 16, fontWeight: 600 }}>
          {category ? `${category} (${items.length})` : `Similar products (${items.length})`}
        </span>
        {(filterUsed || filterRefetchCount > 0) && (
          <span
            key={filterUsed ? `pulse-${filterRefetchCount}` : "init"}
            className={filterUsed ? "aisle-zero-calls is-pulsing" : "aisle-zero-calls"}
            data-testid="zero-model-calls"
          >
            0 model calls, from Open Food Facts
          </span>
        )}
      </div>

      {isQueryLoading && items.length === 0 ? (
        <div className="aisle-skeleton-list" aria-label="Loading products from Open Food Facts">
          {[0, 1, 2, 3].map((i) => (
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
          No matching products found for these filters. Clear a filter above.
        </p>
      ) : (
        <div className="aisle-product-list__items" style={{ opacity: isQueryLoading ? 0.65 : 1 }}>
          {items.map((item) => {
            const added = isInShoppingList?.(item.code) ?? false;
            return (
              <div key={item.code} className="aisle-product-row-wrap">
                <button
                  type="button"
                  className="aisle-product-row"
                  onClick={() => onOpenBarcode?.(item.code)}
                >
                  <ProductThumb
                    src={item.imageUrl}
                    name={item.name}
                    category={item.primaryCategory || rawCategory}
                    size="md"
                  />
                  <div className="aisle-product-row__info">
                    <div className="aisle-product-row__name">{item.name}</div>
                    <div className="aisle-product-row__meta">
                      {item.brand}
                      {item.quantity ? `, ${item.quantity}` : ""}
                    </div>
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
                      <NutriScoreSvg grade={item.nutriscore} size="sm" />
                    )}
                    {item.nova && (
                      <NovaBadgeSvg group={item.nova} size="sm" />
                    )}
                  </div>
                </button>
                {onAddToList && (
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
                    {added && <Check size={14} aria-hidden />}
                    <span>{added ? "In list" : "+ List"}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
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
      <div className="aisle-additive__bar" aria-hidden />
      <div className="aisle-additive__top">
        <span className="aisle-additive__code">{code}</span>
        <span className="aisle-tag">{role}</span>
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
      <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 4 }}>
        Basket check (product × concern)
      </div>
      <div className="aisle-compare__bar" aria-hidden />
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
  const rowNames = people.length ? people : ["Me"];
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
      <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 4 }}>
        Household compatibility matrix
      </div>
      <div className="aisle-compare__bar" aria-hidden />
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
