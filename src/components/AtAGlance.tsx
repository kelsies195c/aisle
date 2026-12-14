import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { novaLine, nutriScoreLine, trafficLights } from "../lib/glance";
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

  const portionLabel = grams === 100 ? "Per 100 g" : `Per ${grams} g`;
  const sugarScaled = scaleNutrient(product.nutriments.sugars, grams);
  const tsp = useMemo(() => teaspoonsOfSugar(sugarScaled), [sugarScaled]);
  const lights = useMemo(() => trafficLights(product.nutriments), [product.nutriments]);
  const hasAnyLight = lights.some((l) => l.value != null);
  const allergenWords = useMemo(() => findAllergenWords(product.ingredientsText), [product.ingredientsText]);
  const nutri = nutriScoreLine(product.nutriscore);
  const nova = novaLine(product.nova);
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
        </div>
      </details>
    </section>
  );
}
