import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { compareGlanceRows, novaLine, nutriScoreLine, trafficLights } from "../lib/glance";
import type { TouchEvent } from "../lib/instant";
import type { ProductSummary } from "../lib/off";
import { scaleNutrient, teaspoonsOfSugar, typicalPortionGrams } from "../lib/touch";
import { NutriScoreSvg } from "./NutriNovaBadges";
import type { HouseholdProfile } from "../lib/profile";
import { findAllergenWords, renderHighlightedIngredients } from "./openui/AisleComponents";

const LEVEL_WORD = { low: "LOW", medium: "MED", high: "HIGH" } as const;

function fmt(n: number): string {
  return `${Math.round(n * 10) / 10} g`;
}

/** Sugar drawn as teaspoons (4 g each): full spoons plus an optional half. */
export function Teaspoons({ sugarGrams }: { sugarGrams: number | null }) {
  const tsp = teaspoonsOfSugar(sugarGrams);
  const icons = Math.min(12, tsp.full + (tsp.half ? 1 : 0));
  return (
    <div className="aisle-tsp" data-testid="teaspoons" aria-label={`About ${tsp.value} teaspoons of sugar`}>
      <span className="aisle-tsp__icons" aria-hidden>
        {Array.from({ length: icons }, (_, i) => (
          <span key={i} className={tsp.half && i === icons - 1 ? "aisle-tsp__icon is-half" : "aisle-tsp__icon"} />
        ))}
      </span>
      <span className="aisle-tsp__text" data-testid="teaspoons-text">
        {tsp.value} tsp sugar{tsp.full + (tsp.half ? 1 : 0) > 12 ? " (first 12 shown)" : ""}
      </span>
    </div>
  );
}

function ProductDetailsBody({
  product,
  grams,
  onTouch,
}: {
  product: ProductSummary;
  grams: number;
  onTouch: (e: TouchEvent) => void;
}) {
  const sugarScaled = scaleNutrient(product.nutriments.sugars, grams);
  const tsp = useMemo(() => teaspoonsOfSugar(sugarScaled), [sugarScaled]);
  const allergenWords = useMemo(() => findAllergenWords(product.ingredientsText), [product.ingredientsText]);
  const nutri = nutriScoreLine(product.nutriscore);
  const nova = novaLine(product.nova);

  return (
    <>
      {sugarScaled != null && (
        <p className="aisle-details-line">
          <strong>Teaspoons of sugar:</strong> {tsp.value} tsp per {grams} g
        </p>
      )}

      <div className="aisle-details-block">
        <div className="aisle-details-label">Ingredients</div>
        <p className="aisle-glance__text" data-testid="glance-ingredients">
          {product.ingredientsText ? (
            renderHighlightedIngredients(product.ingredientsText, [], (token) =>
              onTouch({ kind: "ingredient", token, product }),
            )
          ) : (
            <span className="aisle-muted">No ingredients listed.</span>
          )}
        </p>
      </div>

      {allergenWords.length > 0 && (
        <div className="aisle-glance__pills" data-testid="glance-allergen-words">
          <span className="aisle-details-label">Allergens:</span>
          {allergenWords.map((w) => (
            <button
              key={w}
              type="button"
              className="aisle-tag aisle-tag--allergen is-tappable"
              data-testid="glance-allergen-pill"
              onClick={() => onTouch({ kind: "allergen", word: w, product })}
              aria-label={`Who does ${w} affect?`}
            >
              {w}
              <ChevronRight size={12} aria-hidden />
            </button>
          ))}
        </div>
      )}

      {product.additives.length > 0 && (
        <div className="aisle-glance__pills" data-testid="glance-additives">
          <span className="aisle-details-label">Additives:</span>
          {product.additives.map((a) => (
            <button
              key={a}
              type="button"
              className="aisle-additive-pill"
              onClick={() =>
                onTouch({
                  kind: "ingredient",
                  token: { start: 0, end: a.length, label: a.toLowerCase(), additiveCode: a },
                  product,
                })
              }
              aria-label={`What is ${a}?`}
            >
              {a}
            </button>
          ))}
        </div>
      )}

      {(product.nutriscore || nutri || nova) && (
        <div className="aisle-details-scores">
          {product.nutriscore && (
            <button
              type="button"
              className="aisle-nutri-tap"
              onClick={() => onTouch({ kind: "nutriscore", product })}
              data-testid="glance-nutriscore"
              aria-label={`Nutri-Score ${product.nutriscore.toUpperCase()}: show A or B alternatives`}
            >
              <NutriScoreSvg grade={product.nutriscore} size="sm" variant="letter" testId="glance-nutriscore-svg" />
              <span>
                {product.nutriscore === "a" || product.nutriscore === "b"
                  ? "Similar A/B products"
                  : "See A/B alternatives"}
              </span>
              <ChevronRight size={14} aria-hidden />
            </button>
          )}
          {(nutri || nova) && (
            <p className="aisle-details-line aisle-muted">
              {[
                nutri ? `Nutri-Score ${product.nutriscore?.toUpperCase()}. ${nutri}` : "",
                nova ? `NOVA ${product.nova}. ${nova}` : "",
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function usePortionSlider(onInstant?: () => void) {
  const [grams, setGrams] = useState(100);
  const [flashNonce, setFlashNonce] = useState(0);
  const settleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settleRef.current) clearTimeout(settleRef.current);
  }, []);

  const onSlide = (g: number) => {
    setGrams(g);
    if (settleRef.current) clearTimeout(settleRef.current);
    settleRef.current = setTimeout(() => {
      setFlashNonce((n) => n + 1);
      onInstant?.();
    }, 350);
  };

  return { grams, flashNonce, onSlide };
}

/** Instant, model-free summary of a product: 4 tiles + slider + single collapsed disclosure. */
export function AtAGlance({
  product,
  onTouch,
  onInstant,
}: {
  product: ProductSummary;
  profile: HouseholdProfile;
  /** A tap on a pill, letter, allergen or ingredient word: answered instantly, no model call. */
  onTouch: (e: TouchEvent) => void;
  /** Counts a model-free interaction that has no answer block (the portion slider). */
  onInstant?: () => void;
}) {
  const portion = useMemo(() => typicalPortionGrams(product), [product]);
  const { grams, flashNonce, onSlide } = usePortionSlider(onInstant);

  const portionLabel = grams === 100 ? "Per 100 g" : `Per ${grams} g`;
  const sugarScaled = scaleNutrient(product.nutriments.sugars, grams);
  const lights = useMemo(() => trafficLights(product.nutriments), [product.nutriments]);
  const hasAnyLight = lights.some((l) => l.value != null);
  const sliderMoved = grams !== 100;

  return (
    <section className="aisle-glance" aria-label="At a glance" data-testid="at-a-glance">
      <div className="aisle-glance__head">
        <h3 className="aisle-glance__title">At a glance</h3>
        <div className="aisle-glance__meta">
          {flashNonce > 0 && (
            <span key={flashNonce} className="aisle-zero-calls is-pulsing" data-testid="glance-zero-calls">
              0 model calls
            </span>
          )}
          <span className="aisle-glance__per" data-testid="glance-portion-label">
            {portionLabel}
          </span>
        </div>
      </div>

      {hasAnyLight ? (
        <div className="aisle-traffic" data-testid="traffic-lights">
          {lights.map((l) => {
            const scaled = l.value != null ? scaleNutrient(l.value, grams) : null;
            const body = (
              <>
                <div className="aisle-traffic__top">
                  <span className="aisle-traffic__name">{l.label}</span>
                  {l.level && <span className="aisle-traffic__lvl">{LEVEL_WORD[l.level]}</span>}
                </div>
                <div className="aisle-traffic__val" data-testid={`traffic-val-${l.key}`}>
                  {scaled != null ? fmt(scaled) : "n/a"}
                </div>
              </>
            );
            const cls = `aisle-traffic__pill is-${l.level ?? "unknown"}`;
            return l.value != null && l.level ? (
              <button
                key={l.key}
                type="button"
                className={`${cls} is-tappable`}
                data-level={l.level}
                data-testid={`traffic-pill-${l.key}`}
                title={`Tap for lower ${l.label.toLowerCase()} options`}
                onClick={() => onTouch({ kind: "nutrient", key: l.key, product })}
              >
                {body}
              </button>
            ) : (
              <div key={l.key} className={cls} data-level="unknown">
                {body}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="aisle-glance__text aisle-muted">No nutrition values listed.</p>
      )}

      {hasAnyLight && (
        <div className="aisle-portion" data-testid="portion">
          <label className="aisle-portion__label" htmlFor={`portion-${product.code}`}>
            Portion
          </label>
          <input
            id={`portion-${product.code}`}
            type="range"
            className="aisle-portion__range"
            min={portion}
            max={100}
            step={1}
            value={grams}
            onChange={(e) => onSlide(Number(e.target.value))}
            data-testid="portion-slider"
            aria-label="Portion size in grams"
            aria-valuetext={`${grams} grams`}
          />
          <span className="aisle-portion__val">{grams} g</span>
        </div>
      )}

      {sliderMoved && sugarScaled != null && <Teaspoons sugarGrams={sugarScaled} />}

      <details className="aisle-details-disclosure" data-testid="details-disclosure">
        <summary className="aisle-details-summary">
          <span>Ingredients and details</span>
          <ChevronRight size={18} className="aisle-details-chevron" aria-hidden />
        </summary>

        <div className="aisle-details-body">
          <ProductDetailsBody product={product} grams={grams} onTouch={onTouch} />
        </div>
      </details>
    </section>
  );
}

/** Combined side-by-side At a glance panel when comparing two products. */
export function CompareAtAGlance({
  products,
  onTouch,
  onInstant,
}: {
  products: [ProductSummary, ProductSummary];
  profile: HouseholdProfile;
  onTouch: (e: TouchEvent) => void;
  onInstant?: () => void;
}) {
  const [a, b] = products;
  const minPortion = useMemo(
    () => Math.min(typicalPortionGrams(a), typicalPortionGrams(b)),
    [a, b],
  );
  const { grams, flashNonce, onSlide } = usePortionSlider(onInstant);

  const portionLabel = grams === 100 ? "Per 100 g" : `Per ${grams} g`;
  const rows = useMemo(
    () => compareGlanceRows(a.nutriments, b.nutriments, grams),
    [a.nutriments, b.nutriments, grams],
  );
  const hasAnyLight = rows.some((r) => r.cells[0].value != null || r.cells[1].value != null);
  const sugarA = scaleNutrient(a.nutriments.sugars, grams);
  const sugarB = scaleNutrient(b.nutriments.sugars, grams);
  const tspA = teaspoonsOfSugar(sugarA);
  const tspB = teaspoonsOfSugar(sugarB);
  const sliderMoved = grams !== 100;

  return (
    <section
      className="aisle-glance aisle-glance--compare"
      aria-label="At a glance comparison"
      data-testid="at-a-glance"
    >
      <div className="aisle-glance__head">
        <h3 className="aisle-glance__title">At a glance</h3>
        <div className="aisle-glance__meta">
          {flashNonce > 0 && (
            <span key={flashNonce} className="aisle-zero-calls is-pulsing" data-testid="glance-zero-calls">
              0 model calls
            </span>
          )}
          <span className="aisle-glance__per" data-testid="glance-portion-label">
            {portionLabel}
          </span>
        </div>
      </div>

      {hasAnyLight ? (
        <div className="aisle-glance-table-wrap" data-testid="compare-glance-table">
          <table className="aisle-glance-table">
            <thead>
              <tr>
                <th scope="col" className="aisle-glance-table__label-col">
                  <span className="aisle-sr-only">Nutrient</span>
                </th>
                <th scope="col" className="aisle-glance-table__prod-col">
                  {a.name}
                </th>
                <th scope="col" className="aisle-glance-table__prod-col">
                  {b.name}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} data-testid={`compare-glance-row-${row.key}`}>
                  <th scope="row" className="aisle-glance-table__label">
                    {row.label}
                  </th>
                  {([0, 1] as const).map((idx) => {
                    const cell = row.cells[idx];
                    const product = products[idx];
                    const isBetter = row.better === idx;
                    const cls =
                      `aisle-glance-cell is-${cell.level ?? "unknown"}` +
                      (isBetter ? " is-better" : "");
                    const content = (
                      <>
                        <span
                          className="aisle-glance-cell__val"
                          data-testid={`compare-glance-val-${idx}-${row.key}`}
                        >
                          {cell.value != null ? fmt(cell.value) : "n/a"}
                        </span>
                        {isBetter && (
                          <Check
                            size={13}
                            strokeWidth={2.6}
                            className="aisle-glance-cell__check"
                            aria-label="Better value"
                            data-testid={`compare-glance-better-${idx}-${row.key}`}
                          />
                        )}
                      </>
                    );
                    return (
                      <td key={product.code + idx} className="aisle-glance-table__td">
                        {cell.value != null && cell.level ? (
                          <button
                            type="button"
                            className={`${cls} is-tappable`}
                            data-level={cell.level}
                            title={`Tap for lower ${row.label.toLowerCase()} options for ${product.name}`}
                            onClick={() => onTouch({ kind: "nutrient", key: row.key, product })}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className={cls} data-level="unknown">
                            {content}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="aisle-glance__text aisle-muted">No nutrition values listed.</p>
      )}

      {hasAnyLight && (
        <div className="aisle-portion" data-testid="portion">
          <label className="aisle-portion__label" htmlFor={`portion-${a.code}-${b.code}`}>
            Portion
          </label>
          <input
            id={`portion-${a.code}-${b.code}`}
            type="range"
            className="aisle-portion__range"
            min={minPortion}
            max={100}
            step={1}
            value={grams}
            onChange={(e) => onSlide(Number(e.target.value))}
            data-testid="portion-slider"
            aria-label="Shared portion size in grams"
            aria-valuetext={`${grams} grams`}
          />
          <span className="aisle-portion__val">{grams} g</span>
        </div>
      )}

      {sliderMoved && (sugarA != null || sugarB != null) && (
        <div className="aisle-glance-compare-tsp" data-testid="teaspoons">
          <span>
            Sugar per {grams} g: <strong>{a.name}</strong> {sugarA != null ? `${tspA.value} tsp` : "n/a"} ·{" "}
            <strong>{b.name}</strong> {sugarB != null ? `${tspB.value} tsp` : "n/a"}
          </span>
        </div>
      )}

      <details className="aisle-details-disclosure" data-testid="details-disclosure">
        <summary className="aisle-details-summary">
          <span>Ingredients and details</span>
          <ChevronRight size={18} className="aisle-details-chevron" aria-hidden />
        </summary>

        <div className="aisle-details-cols" data-testid="compare-details-cols">
          {products.map((p, idx) => (
            <div key={p.code + idx} className="aisle-details-col">
              <h4 className="aisle-details-col__title">{p.name}</h4>
              <ProductDetailsBody product={p} grams={grams} onTouch={onTouch} />
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
