import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { novaLine, nutriScoreLine, trafficLights } from "../lib/glance";
import type { TouchEvent } from "../lib/instant";
import type { ProductSummary } from "../lib/off";
import { scaleNutrient, teaspoonsOfSugar, typicalPortionGrams } from "../lib/touch";
import { NutriScoreSvg } from "./NutriNovaBadges";
import { matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { findAllergenWords, renderHighlightedIngredients } from "./openui/AisleComponents";

const LEVEL_WORD = { low: "Low", medium: "Medium", high: "High" } as const;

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

/** Instant, model-free summary of a product: traffic lights, ingredients, additives, score notes. */
export function AtAGlance({
  product,
  profile,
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
    }, 500);
  };
  const portionLabel = grams === 100 ? "Per 100 g" : `Per ${grams} g`;
  const sugarScaled = scaleNutrient(product.nutriments.sugars, grams);
  const lights = useMemo(() => trafficLights(product.nutriments), [product.nutriments]);
  const hasAnyLight = lights.some((l) => l.value != null);
  const allergenWords = useMemo(() => findAllergenWords(product.ingredientsText), [product.ingredientsText]);
  const household = useMemo(() => matchProductAgainstProfile(product, profile), [product, profile]);
  const nutri = nutriScoreLine(product.nutriscore);
  const nova = novaLine(product.nova);

  return (
    <section className="aisle-glance" aria-label="At a glance" data-testid="at-a-glance">
      <h3 className="aisle-glance__title">At a glance</h3>

      {household.configured && (
        <div
          className={`aisle-glance__household is-${household.status}`}
          data-testid="glance-household"
        >
          <strong>Your household:</strong> {household.headline}
        </div>
      )}

      <div className="aisle-glance__block">
        <div className="aisle-glance__label aisle-glance__label--row">
          <span data-testid="glance-portion-label">{portionLabel}</span>
          {flashNonce > 0 && (
            <span key={flashNonce} className="aisle-zero-calls is-pulsing" data-testid="glance-zero-calls">
              0 model calls, from your label
            </span>
          )}
        </div>
        {hasAnyLight ? (
          <div className="aisle-traffic" data-testid="traffic-lights">
            {lights.map((l) => {
              const scaled = l.value != null ? scaleNutrient(l.value, grams) : null;
              const body = (
                <>
                  <span className="aisle-traffic__name">{l.label}</span>
                  <span className="aisle-traffic__val" data-testid={`traffic-val-${l.key}`}>
                    {scaled != null ? fmt(scaled) : "n/a"}
                  </span>
                  {l.level && <span className="aisle-traffic__lvl">{LEVEL_WORD[l.level]}</span>}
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
                  title={`${LEVEL_WORD[l.level]} ${l.label.toLowerCase()} per 100 g. Tap for lower ${l.label.toLowerCase()} alternatives`}
                  onClick={() => onTouch({ kind: "nutrient", key: l.key, product })}
                >
                  {body}
                  <ChevronRight size={14} className="aisle-traffic__chev" aria-hidden />
                </button>
              ) : (
                <div key={l.key} className={cls} data-level="unknown" title={`${l.label} not listed`}>
                  {body}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="aisle-glance__text aisle-muted">No nutrition values listed on the label data.</p>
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
            <button
              type="button"
              className="aisle-portion__preset"
              onClick={() => onSlide(portion)}
              data-testid="portion-typical"
            >
              Typical {portion} g
            </button>
          </div>
        )}

        {sugarScaled != null && <Teaspoons sugarGrams={sugarScaled} />}

        {product.nutriscore && (
          <button
            type="button"
            className="aisle-nutri-tap"
            onClick={() => onTouch({ kind: "nutriscore", product })}
            data-testid="glance-nutriscore"
            aria-label={`Nutri-Score ${product.nutriscore.toUpperCase()}: show A or B alternatives`}
          >
            <NutriScoreSvg grade={product.nutriscore} size="sm" testId="glance-nutriscore-svg" />
            <span>
              {product.nutriscore === "a" || product.nutriscore === "b"
                ? "See similar A/B products"
                : "See A/B alternatives"}
            </span>
            <ChevronRight size={14} aria-hidden />
          </button>
        )}
      </div>

      <div className="aisle-glance__block">
        <div className="aisle-glance__label">Ingredients</div>
        <p className="aisle-glance__text" data-testid="glance-ingredients">
          {product.ingredientsText ? (
            renderHighlightedIngredients(product.ingredientsText, [], (token) =>
              onTouch({ kind: "ingredient", token, product }),
            )
          ) : (
            <span className="aisle-muted">No ingredients text listed.</span>
          )}
        </p>
        {allergenWords.length > 0 && (
          <div className="aisle-glance__pills" data-testid="glance-allergen-words">
            <span className="aisle-glance__hint">Allergens found:</span>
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
      </div>

      <div className="aisle-glance__block">
        <div className="aisle-glance__label">Additives</div>
        {product.additives.length > 0 ? (
          <div className="aisle-glance__pills" data-testid="glance-additives">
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
        ) : (
          <p className="aisle-glance__text aisle-muted">No additives listed.</p>
        )}
      </div>

      {(nutri || nova) && (
        <ul className="aisle-glance__notes">
          {nutri && (
            <li>
              <strong>Nutri-Score {product.nutriscore?.toUpperCase()}.</strong> {nutri}
            </li>
          )}
          {nova && (
            <li>
              <strong>NOVA {product.nova}.</strong> {nova}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
