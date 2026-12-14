import { ArrowLeftRight, Check, Plus, X } from "lucide-react";
import type { ProductSummary } from "../lib/off";
import { matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { ProductThumb } from "./ProductThumb";
import { ProfileStrip } from "./ProfileStrip";

export function ProductCard({
  product,
  role,
  profile,
  inList,
  onCompare,
  onRemove,
  onAddToList,
  onOpenProfile,
  comparingActive,
}: {
  product: ProductSummary;
  role?: "A" | "B";
  profile: HouseholdProfile;
  inList?: boolean;
  onCompare?: () => void;
  onRemove?: () => void;
  onAddToList?: () => void;
  onOpenProfile?: () => void;
  comparingActive?: boolean;
}) {
  const profileMatch = matchProductAgainstProfile(product, profile);

  return (
    <section className="aisle-product-card" aria-label={product.name} data-testid={`product-card-${role ?? "A"}`}>
      <div className="aisle-product-card__main">
        <ProductThumb
          src={product.imageFullUrl || product.imageUrl}
          fallbackSrc={product.imageUrl}
          name={product.name}
          category={product.primaryCategory}
          source={product.source}
          size="lg"
          eager
          alt={product.name}
        />

        <div className="aisle-product-card__info">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {role && <span className="aisle-role-badge">Product {role}</span>}
            {product.source === "ocr" && <span className="aisle-role-badge">Ingredients photo</span>}
          </div>

          <h2 className="aisle-product-card__name">{product.name}</h2>
          <p className="aisle-product-card__brand">
            {product.brand}
            {product.quantity ? `, ${product.quantity}` : ""}
          </p>

          <div className="aisle-scores">
            <span
              className="aisle-score-group"
              title="Nutri-Score as published by Open Food Facts"
            >
              <span className={product.nutriscore ? `aisle-ns aisle-ns--${product.nutriscore}` : "aisle-ns--muted"}>
                {product.nutriscore ? product.nutriscore.toUpperCase() : "—"}
              </span>
              <span>Nutri</span>
            </span>
            <span
              className="aisle-score-group"
              title="NOVA food processing group (1-4)"
            >
              <span className="aisle-nova-badge">{product.nova ?? "—"}</span>
              <span>NOVA</span>
            </span>
          </div>
        </div>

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

      <div className="aisle-product-card__actions">
        {onAddToList && (
          <button
            type="button"
            className={inList ? "aisle-btn-ghost is-added" : "aisle-btn-ghost"}
            onClick={onAddToList}
            data-testid="card-add-to-list"
          >
            {inList ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
            <span>{inList ? "In list" : "Add to list"}</span>
          </button>
        )}
        {onCompare && !comparingActive && (
          <button type="button" className="aisle-btn-ghost" onClick={onCompare}>
            <ArrowLeftRight size={16} aria-hidden />
            <span>Compare</span>
          </button>
        )}
      </div>

      <div className="aisle-household-bar">
        <div className="aisle-household-bar__head">Household check</div>
        <ProfileStrip match={profileMatch} onOpenProfile={onOpenProfile} />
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
            <span className="aisle-tag">
              {product.source === "ocr" ? "See label photo text" : "None declared"}
            </span>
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
