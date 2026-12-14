import { useEffect, useState } from "react";
import { ArrowLeftRight, Camera, Check, ChevronRight, Columns2, Plus, X } from "lucide-react";
import type { ProductSummary } from "../lib/off";
import { formatSingleVerdictLine, matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import { NovaBadgeSvg, NutriScoreSvg } from "./NutriNovaBadges";

export function HeroProductPhoto({
  src,
  fallbackSrc,
  alt,
  isOcr,
  imgClassName = "aisle-product-card__hero-img",
  placeholderClassName = "aisle-product-card__hero-placeholder",
  iconSize = 32,
}: {
  src: string | null | undefined;
  fallbackSrc?: string | null;
  alt: string;
  isOcr: boolean;
  imgClassName?: string;
  placeholderClassName?: string;
  iconSize?: number;
}) {
  const [activeSrc, setActiveSrc] = useState<string | null>(src || fallbackSrc || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(src || fallbackSrc || null);
    setFailed(false);
  }, [src, fallbackSrc]);

  if (!activeSrc || failed) {
    return (
      <div className={placeholderClassName} aria-hidden>
        {isOcr ? (
          <Camera size={iconSize} strokeWidth={1.7} />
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
      className={imgClassName}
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
  const verdict = formatSingleVerdictLine(profileMatch);
  const showCompareBtn = Boolean(onCompare && !comparingActive);

  const handleVerdictClick = () => {
    if (profileMatch.configured && onViewPerson) {
      onViewPerson(verdict.targetPersonId);
      return;
    }
    onOpenProfile?.();
  };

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
        <div>
          <div className="aisle-product-card__title-row">
            <h2 className="aisle-product-card__name">{product.name}</h2>
            {(product.brand || product.quantity) && (
              <span className="aisle-product-card__brand">
                {[product.brand, product.quantity].filter(Boolean).join(", ")}
              </span>
            )}
          </div>

          <button
            type="button"
            className={`aisle-verdict-line is-${profileMatch.status}`}
            onClick={handleVerdictClick}
            data-testid="verdict-line"
            data-status={profileMatch.status}
          >
            <span className="aisle-verdict-line__left">
              <span className={`aisle-verdict-dot is-${profileMatch.status}`} aria-hidden />
              <span>{verdict.text}</span>
            </span>
            <ChevronRight size={18} className="aisle-verdict-line__chev" aria-hidden />
          </button>
        </div>

        <div className="aisle-scores-row">
          <div className="aisle-nutri-group">
            {onNutriScore && product.nutriscore ? (
              <button
                type="button"
                className="aisle-nutri-btn"
                onClick={onNutriScore}
                data-testid="card-nutriscore"
                aria-label={`Nutri-Score ${product.nutriscore.toUpperCase()}: show A or B alternatives`}
              >
                <NutriScoreSvg grade={product.nutriscore} size="md" variant="letter" />
                <span className="aisle-nutri-label">Nutri-Score</span>
              </button>
            ) : (
              <>
                <NutriScoreSvg grade={product.nutriscore} size="md" variant="letter" />
                <span className="aisle-nutri-label">Nutri-Score</span>
              </>
            )}
          </div>
          <NovaBadgeSvg group={product.nova} size="md" />
        </div>

        <div className="aisle-card-actions" data-cols={showCompareBtn ? 3 : 2}>
          {onAddToList && (
            <button
              type="button"
              className={inList ? "aisle-action-tile is-added" : "aisle-action-tile"}
              onClick={onAddToList}
              data-testid="card-add-to-list"
            >
              {inList ? <Check size={19} aria-hidden /> : <Plus size={19} aria-hidden />}
              <span>{inList ? "In list" : "List"}</span>
            </button>
          )}
          {onSwap && product.source !== "ocr" && (
            <button
              type="button"
              className="aisle-action-tile"
              onClick={onSwap}
              data-testid="card-swap-btn"
            >
              <ArrowLeftRight size={19} aria-hidden />
              <span>Swap</span>
            </button>
          )}
          {showCompareBtn && (
            <button
              type="button"
              className="aisle-action-tile"
              onClick={onCompare}
              data-testid="card-compare-btn"
            >
              <Columns2 size={19} aria-hidden />
              <span>Compare</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
