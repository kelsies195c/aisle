import { useState } from "react";
import { ArrowLeftRight, Camera, Check, ChevronRight, Plus, RefreshCw, X } from "lucide-react";
import type { ProductSummary } from "../lib/off";
import { matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { NovaBadgeSvg, NutriScoreSvg } from "./NutriNovaBadges";
import { PersonCheckChips } from "./PersonCheckChips";
import { ProfileStrip } from "./ProfileStrip";

function HeroProductPhoto({
  src,
  fallbackSrc,
  alt,
  isOcr,
}: {
  src: string | null | undefined;
  fallbackSrc?: string | null;
  alt: string;
  isOcr: boolean;
}) {
  const [activeSrc, setActiveSrc] = useState<string | null>(src || fallbackSrc || null);
  const [failed, setFailed] = useState(false);

  if (!activeSrc || failed) {
    return (
      <div className="aisle-product-card__hero-placeholder" aria-hidden>
        {isOcr ? (
          <Camera size={32} strokeWidth={1.7} />
        ) : (
          <span>
            {alt
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0] ?? "")
              .join("")
              .toUpperCase()}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      className="aisle-product-card__hero-img"
      loading="eager"
      decoding="async"
      onError={() => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setActiveSrc(fallbackSrc);
          return;
        }
        setFailed(true);
      }}
    />
  );
}

export function ProductCard({
  product,
  role,
  profile,
  inList,
  reveal = false,
  onCompare,
  onSwap,
  onNutriScore,
  viewPersonId,
  onViewPerson,
  highlight,
  onRemove,
  onAddToList,
  onOpenProfile,
  comparingActive,
}: {
  product: ProductSummary;
  role?: "A" | "B";
  profile: HouseholdProfile;
  inList?: boolean;
  reveal?: boolean;
  onCompare?: () => void;
  onSwap?: () => void;
  /** Tap on the Nutri-Score letter: list A/B alternatives (no model call). */
  onNutriScore?: () => void;
  viewPersonId?: string | null;
  onViewPerson?: (personId: string | null) => void;
  /** NutrientCompare row tap: "win" outlines this card, "dim" fades it. */
  highlight?: "win" | "dim" | null;
  onRemove?: () => void;
  onAddToList?: () => void;
  onOpenProfile?: () => void;
  comparingActive?: boolean;
}) {
  const profileMatch = matchProductAgainstProfile(product, profile);

  return (
    <section
      className={
        (reveal ? "aisle-product-card aisle-reveal" : "aisle-product-card") +
        (highlight === "win" ? " is-win" : highlight === "dim" ? " is-dim" : "")
      }
      data-highlight={highlight ?? undefined}
      aria-label={product.name}
      data-testid={`product-card-${role ?? "A"}`}
    >
      <div className="aisle-product-card__hero">
        {(role || product.source === "ocr" || onRemove) && (
          <div className="aisle-product-card__hero-top">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {role && <span className="aisle-role-badge">Product {role}</span>}
              {product.source === "ocr" && <span className="aisle-role-badge">Ingredients photo</span>}
            </div>
            {onRemove && (
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={onRemove}
                aria-label={`Remove ${product.name}`}
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}
        <HeroProductPhoto
          src={product.imageFullUrl || product.imageUrl}
          fallbackSrc={product.imageUrl}
          alt={product.name}
          isOcr={product.source === "ocr"}
        />
      </div>

      <div className="aisle-product-card__body">
        <div className="aisle-product-card__title-row">
          <h2 className="aisle-product-card__name">{product.name}</h2>
          {(product.brand || product.quantity) && (
            <span className="aisle-product-card__brand">
              {[product.brand, product.quantity].filter(Boolean).join(", ")}
            </span>
          )}
        </div>

        <div className="aisle-scores-row">
          <div className="aisle-nutri-group">
            <span className="aisle-nutri-label">Nutri-Score</span>
            {onNutriScore && product.nutriscore ? (
              <button
                type="button"
                className="aisle-nutri-btn"
                onClick={onNutriScore}
                data-testid="card-nutriscore"
                aria-label={`Nutri-Score ${product.nutriscore.toUpperCase()}: show A or B alternatives`}
              >
                <NutriScoreSvg grade={product.nutriscore} size="md" />
                <ChevronRight size={14} aria-hidden />
              </button>
            ) : (
              <NutriScoreSvg grade={product.nutriscore} size="md" />
            )}
          </div>
          <NovaBadgeSvg group={product.nova} size="md" />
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
              <span className="aisle-tag-row__label">May contain:</span>
              {product.traces.map((t) => (
                <span key={t} className="aisle-tag aisle-tag--trace">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <PersonCheckChips
          people={profile.people}
          product={product}
          viewPersonId={viewPersonId}
          onViewPerson={onViewPerson}
        />

        <ProfileStrip match={profileMatch} onOpenProfile={onOpenProfile} />

        <div className="aisle-product-card__actions">
          {onAddToList && (
            <button
              type="button"
              className={inList ? "aisle-btn-ghost is-added" : "aisle-btn-ghost"}
              onClick={onAddToList}
              data-testid="card-add-to-list"
            >
              {inList ? <Check size={15} aria-hidden /> : <Plus size={15} aria-hidden />}
              <span>{inList ? "In list" : "Add to list"}</span>
            </button>
          )}
          {onSwap && product.source !== "ocr" && (
            <button
              type="button"
              className="aisle-btn-ghost"
              onClick={onSwap}
              data-testid="card-swap-btn"
            >
              <RefreshCw size={14} aria-hidden />
              <span>Swap for better</span>
            </button>
          )}
          {onCompare && !comparingActive && (
            <button type="button" className="aisle-btn-ghost" onClick={onCompare}>
              <ArrowLeftRight size={15} aria-hidden />
              <span>Compare</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
