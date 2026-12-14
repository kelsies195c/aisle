import React, { useMemo, useState } from "react";
import { useIsQueryLoading, useIsStreaming, useStateField } from "@openuidev/react-lang";
import { Button as OpenUIButton, Card as OpenUICard, Tag as OpenUITag, TextContentWrapper } from "@openuidev/react-ui";
import { AlertTriangle, Check, CheckCircle2, Info, Plus, ShieldAlert, Sparkles } from "lucide-react";
import { useAisleRuntime } from "../../lib/aisle-context";
import type { SimilarProductItem } from "../../lib/off";
import { ProductThumb } from "../ProductThumb";

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

// ─── Verdict ─────────────────────────────────────────────────────────────────

const VERDICT_META: Record<
  string,
  { tone: "contains" | "clear" | "may_contain" | "info"; badge: "danger" | "success" | "warning" | "info"; label: string }
> = {
  contains: { tone: "contains", badge: "danger", label: "CONTAINS" },
  danger: { tone: "contains", badge: "danger", label: "CONTAINS" },
  clear: { tone: "clear", badge: "success", label: "NOT LISTED" },
  safe: { tone: "clear", badge: "success", label: "NOT LISTED" },
  may_contain: { tone: "may_contain", badge: "warning", label: "MAY CONTAIN" },
  warning: { tone: "may_contain", badge: "warning", label: "MAY CONTAIN" },
  info: { tone: "info", badge: "info", label: "LABEL FACT" },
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
      <div className="aisle-verdict__head">
        <span className="aisle-verdict__icon-wrap" aria-hidden>
          <Icon size={28} className="aisle-verdict__icon" />
        </span>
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

export function IngredientTextView({ text, highlight }: { text: string; highlight: string[] }) {
  const terms = useMemo(
    () => highlight.map((h) => h.trim()).filter(Boolean).sort((a, b) => b.length - a.length),
    [highlight],
  );

  const parts = useMemo(() => {
    if (!text) return [];
    if (!terms.length) return [{ text, match: false }];
    const re = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
    const out: { text: string; match: boolean }[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      const idx = m.index ?? 0;
      if (idx > last) out.push({ text: text.slice(last, idx), match: false });
      out.push({ text: m[0], match: true });
      last = idx + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last), match: false });
    return out;
  }, [text, terms]);

  return (
    <div className="aisle-reveal">
      <OpenUICard variant="sunk" width="full">
        <div className="aisle-ingredients" data-testid="aisle-ingredients">
          <div className="aisle-section-kicker">Declared ingredients</div>
          <p className="aisle-ingredients__body">
            {parts.length ? (
              parts.map((part, i) =>
                part.match ? (
                  <mark key={i} className="aisle-ingredients__mark">
                    {part.text}
                  </mark>
                ) : (
                  <React.Fragment key={i}>{part.text}</React.Fragment>
                ),
              )
            ) : (
              <span className="aisle-muted">No ingredients text listed on Open Food Facts.</span>
            )}
          </p>
        </div>
      </OpenUICard>
    </div>
  );
}

// ─── NutrientCompare ─────────────────────────────────────────────────────────

export interface CompareRowInput {
  nutrient: string;
  values: string[];
  winner?: number | null;
}

export function NutrientCompareView({
  products,
  rows,
}: {
  products: string[];
  rows: Array<{ props?: CompareRowInput } | CompareRowInput>;
}) {
  const cols = products.length ? products : ["Product A", "Product B"];
  const normalizedRows: CompareRowInput[] = rows
    .map((r) => ("props" in r && r.props ? r.props : (r as CompareRowInput)))
    .filter((r) => r && r.nutrient);

  return (
    <div className="aisle-reveal">
      <OpenUICard variant="card" width="full">
        <div className="aisle-compare" data-testid="aisle-compare">
        <div className="aisle-section-kicker">Per 100 g / 100 ml comparison</div>
        <div className="aisle-compare__scroll">
          <table className="aisle-compare__table">
            <thead>
              <tr>
                <th>Nutrient</th>
                {cols.map((name, idx) => (
                  <th key={idx}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {normalizedRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  <td className="aisle-compare__label">{row.nutrient}</td>
                  {cols.map((_, cIdx) => {
                    const val = strs(row.values)[cIdx] ?? "—";
                    const isWinner = typeof row.winner === "number" && row.winner === cIdx;
                    return (
                      <td
                        key={cIdx}
                        className={isWinner ? "aisle-compare__cell is-winner" : "aisle-compare__cell"}
                      >
                        <span>{val}</span>
                        {isWinner && (
                          <span className="aisle-compare__win-badge" aria-label="Better">
                            ✓
                          </span>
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
    </OpenUICard>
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
    <div className="aisle-filter-chips aisle-reveal" data-testid="aisle-filter-chips" role="group" aria-label="Filter alternatives">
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
        <span className="aisle-section-kicker">
          {category ? `Category: ${category}` : "Similar products"}
        </span>
        {(filterUsed || filterRefetchCount > 0) && (
          <span
            key={filterUsed ? `pulse-${filterRefetchCount}` : "init"}
            className={filterUsed ? "aisle-zero-calls is-pulsing" : "aisle-zero-calls"}
            data-testid="zero-model-calls"
          >
            <Sparkles size={13} aria-hidden /> 0 model calls · Open Food Facts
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
        <OpenUICard variant="sunk" width="full">
          <p className="aisle-muted" style={{ margin: 0 }}>
            No matching products found for these filters. Try clearing one filter chip above.
          </p>
        </OpenUICard>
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
                      <span>{item.brand}</span>
                      {item.quantity && <span> · {item.quantity}</span>}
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
                      <span
                        className={`aisle-ns aisle-ns--badge aisle-ns--${item.nutriscore}`}
                        title={`Nutri-Score ${item.nutriscore.toUpperCase()}`}
                      >
                        {item.nutriscore.toUpperCase()}
                      </span>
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
                    {added ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
                    <span>{added ? "In list" : "List"}</span>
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
    <div className="aisle-reveal">
      <OpenUICard variant="card" width="full">
        <div className="aisle-additive" data-testid="aisle-additive">
          <div className="aisle-additive__top">
            <span className="aisle-additive__code">{code}</span>
            <OpenUITag text={role} variant="info" size="sm" />
          </div>
          <h3 className="aisle-additive__name">{name}</h3>
          <p className="aisle-additive__notes">{notes}</p>
        </div>
      </OpenUICard>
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
    <div className="aisle-reveal">
      <OpenUICard variant="card" width="full">
        <div className="aisle-price-calc" data-testid="aisle-price-calc">
        <div className="aisle-price-calc__head">
          <div>
            <div className="aisle-section-kicker">Unit price calculator</div>
            <h3 style={{ margin: "2px 0 0", fontSize: "1.1rem" }}>{title || "Price per 100 g"}</h3>
          </div>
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
                  placeholder="e.g. 3.49"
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
                  value={gramsA}
                  onChange={(e) => setGramsA(e.target.value)}
                />
              </label>
            </div>
            <div className="aisle-price-calc__result">
              {per100A != null ? (
                <>
                  <strong>
                    {currency}
                    {per100A.toFixed(2)}
                  </strong>{" "}
                  <span>per 100 g/ml</span>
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
                    placeholder="e.g. 2.99"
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
                    value={gramsB}
                    onChange={(e) => setGramsB(e.target.value)}
                  />
                </label>
              </div>
              <div className="aisle-price-calc__result">
                {per100B != null ? (
                  <>
                    <strong>
                      {currency}
                      {per100B.toFixed(2)}
                    </strong>{" "}
                    <span>per 100 g/ml</span>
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
    </OpenUICard>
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

export { OpenUIButton, OpenUICard, OpenUITag };
