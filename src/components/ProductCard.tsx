import { ArrowLeftRight, X } from "lucide-react";
import type { ProductSummary } from "../lib/off";

export function ProductCard({
  product,
  role,
  onCompare,
  onRemove,
  comparingActive,
}: {
  product: ProductSummary;
  role?: "A" | "B";
  onCompare?: () => void;
  onRemove?: () => void;
  comparingActive?: boolean;
}) {
  return (
    <section className="aisle-product-card" aria-label={product.name} data-testid={`product-card-${role ?? "A"}`}>
      <div className="aisle-product-card__main">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} className="aisle-product-card__photo" />
        ) : (
          <div className="aisle-product-card__photo aisle-product-card__photo--empty" aria-hidden>
            🛒
          </div>
        )}

        <div className="aisle-product-card__info">
          <div className="aisle-product-card__top-row">
            <div>
              {role && <span className="aisle-role-badge">Product {role}</span>}
              <h2 className="aisle-product-card__name">{product.name}</h2>
              <p className="aisle-product-card__brand">
                {product.brand}
                {product.quantity ? ` · ${product.quantity}` : ""}
              </p>
            </div>
            <div className="aisle-product-card__actions">
              {onCompare && !comparingActive && (
                <button type="button" className="aisle-btn-ghost" onClick={onCompare}>
                  <ArrowLeftRight size={16} aria-hidden />
                  <span>Compare</span>
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  className="aisle-icon-btn"
                  onClick={onRemove}
                  aria-label={`Remove ${product.name}`}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>

          <div className="aisle-scores">
            <span
              className={`aisle-score-pill ${product.nutriscore ? `aisle-ns--${product.nutriscore}` : "aisle-score-pill--muted"}`}
              title="Nutri-Score as published by Open Food Facts"
            >
              Nutri-Score {product.nutriscore ? product.nutriscore.toUpperCase() : "—"}
            </span>
            <span
              className={`aisle-score-pill ${product.nova ? `aisle-nova--${product.nova}` : "aisle-score-pill--muted"}`}
              title="NOVA food processing group (1–4)"
            >
              NOVA {product.nova ?? "—"}
            </span>
          </div>
        </div>
      </div>

      <div className="aisle-tag-rows">
        {product.allergens.length > 0 ? (
          <div className="aisle-tag-row">
            <span className="aisle-tag-row__label">Allergens:</span>
            {product.allergens.map((a) => (
              <span key={a} className="aisle-tag aisle-tag--allergen">
                {a}
              </span>
            ))}
          </div>
        ) : (
          <div className="aisle-tag-row">
            <span className="aisle-tag-row__label">Allergens:</span>
            <span className="aisle-tag aisle-tag--neutral">None declared</span>
          </div>
        )}

        {product.traces.length > 0 && (
          <div className="aisle-tag-row">
            <span className="aisle-tag-row__label">May contain traces:</span>
            {product.traces.map((t) => (
              <span key={t} className="aisle-tag aisle-tag--trace">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
