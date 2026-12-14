import { useMemo } from "react";
import { novaLine, nutriScoreLine, trafficLights } from "../lib/glance";
import type { ProductSummary } from "../lib/off";
import { matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { findAllergenWords, renderHighlightedIngredients } from "./openui/AisleComponents";

const LEVEL_WORD = { low: "Low", medium: "Medium", high: "High" } as const;

function fmt(n: number): string {
  return `${Math.round(n * 10) / 10} g`;
}

/** Instant, model-free summary of a product: traffic lights, ingredients, additives, score notes. */
export function AtAGlance({
  product,
  profile,
  onAsk,
}: {
  product: ProductSummary;
  profile: HouseholdProfile;
  onAsk: (question: string) => void;
}) {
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
        <div className="aisle-glance__label">Per 100 g</div>
        {hasAnyLight ? (
          <div className="aisle-traffic" data-testid="traffic-lights">
            {lights.map((l) => (
              <div
                key={l.key}
                className={`aisle-traffic__pill is-${l.level ?? "unknown"}`}
                data-level={l.level ?? "unknown"}
                title={l.level ? `${LEVEL_WORD[l.level]} ${l.label.toLowerCase()}` : `${l.label} not listed`}
              >
                <span className="aisle-traffic__name">{l.label}</span>
                <span className="aisle-traffic__val">{l.value != null ? fmt(l.value) : "n/a"}</span>
                {l.level && <span className="aisle-traffic__lvl">{LEVEL_WORD[l.level]}</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="aisle-glance__text aisle-muted">No nutrition values listed on the label data.</p>
        )}
      </div>

      <div className="aisle-glance__block">
        <div className="aisle-glance__label">Ingredients</div>
        <p className="aisle-glance__text" data-testid="glance-ingredients">
          {product.ingredientsText ? (
            renderHighlightedIngredients(product.ingredientsText, [])
          ) : (
            <span className="aisle-muted">No ingredients text listed.</span>
          )}
        </p>
        {allergenWords.length > 0 && (
          <div className="aisle-glance__pills" data-testid="glance-allergen-words">
            <span className="aisle-glance__hint">Allergens found:</span>
            {allergenWords.map((w) => (
              <span key={w} className="aisle-tag aisle-tag--allergen">
                {w}
              </span>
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
                onClick={() => onAsk(`What is ${a}?`)}
                aria-label={`Ask what ${a} is`}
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
