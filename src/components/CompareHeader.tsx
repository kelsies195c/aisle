import { useRef, useState } from "react";
import { ArrowLeftRight, Check, Plus, X } from "lucide-react";
import type { ProductSummary } from "../lib/off";
import {
  formatShortVerdictLine,
  formatSingleVerdictLine,
  matchProductAgainstProfile,
  type HouseholdProfile,
} from "../lib/profile";
import { NutriScoreSvg } from "./NutriNovaBadges";
import { HeroProductPhoto } from "./ProductCard";

const SWIPE_SWAP_THRESHOLD = 48;

export interface CompareHeaderColumnProps {
  product: ProductSummary;
  role: "A" | "B";
  profile: HouseholdProfile;
  inList: boolean;
  highlight?: "win" | "dim" | null;
  onAddToList: () => void;
  onSwap: () => void;
  onNutriScore?: () => void;
  onViewPerson?: (personId: string | null) => void;
  onOpenProfile?: () => void;
  onRemove?: () => void;
}

function CompareColumn({
  product,
  role,
  profile,
  inList,
  highlight,
  onAddToList,
  onSwap,
  onNutriScore,
  onViewPerson,
  onOpenProfile,
  onRemove,
}: CompareHeaderColumnProps) {
  const profileMatch = matchProductAgainstProfile(product, profile);
  const fullVerdict = formatSingleVerdictLine(profileMatch);
  const shortVerdict = formatShortVerdictLine(profileMatch);
  const metaLine = [product.brand, product.quantity].filter(Boolean).join(", ");

  const handleVerdictClick = () => {
    if (profileMatch.configured && onViewPerson) {
      onViewPerson(shortVerdict.targetPersonId);
      return;
    }
    onOpenProfile?.();
  };

  return (
    <div
      className={
        "aisle-compare-col" +
        (highlight === "win" ? " is-win" : highlight === "dim" ? " is-dim" : "")
      }
      data-highlight={highlight ?? undefined}
      data-testid={`product-card-${role}`}
      aria-label={`Product ${role}: ${product.name}`}
    >
      <div className="aisle-compare-col__photo-wrap">
        {onRemove && (
          <button
            type="button"
            className="aisle-icon-btn aisle-compare-col__close"
            onClick={onRemove}
            aria-label={`Leave compare (remove ${product.name})`}
            data-testid="compare-close-btn"
          >
            <X size={15} />
          </button>
        )}
        <HeroProductPhoto
          src={product.imageFullUrl || product.imageUrl}
          fallbackSrc={product.imageUrl}
          alt={product.name}
          isOcr={product.source === "ocr"}
          imgClassName="aisle-compare-col__img"
          placeholderClassName="aisle-compare-col__placeholder"
          iconSize={26}
        />
      </div>

      <h2 className="aisle-compare-col__name" title={product.name}>
        {product.name}
      </h2>

      {metaLine && (
        <div className="aisle-compare-col__meta" title={metaLine}>
          {metaLine}
        </div>
      )}

      <div className="aisle-compare-col__nutri">
        {onNutriScore && product.nutriscore ? (
          <button
            type="button"
            className="aisle-nutri-btn"
            onClick={onNutriScore}
            data-testid={`compare-nutriscore-${role}`}
            aria-label={`Nutri-Score ${product.nutriscore.toUpperCase()}: show A or B alternatives`}
          >
            <NutriScoreSvg grade={product.nutriscore} size="sm" variant="letter" />
          </button>
        ) : (
          <NutriScoreSvg grade={product.nutriscore} size="sm" variant="letter" />
        )}
      </div>

      <button
        type="button"
        className={`aisle-compare-col__verdict is-${profileMatch.status}`}
        onClick={handleVerdictClick}
        title={fullVerdict.text}
        data-testid={`compare-verdict-${role}`}
        data-status={profileMatch.status}
      >
        <span className={`aisle-verdict-dot is-${profileMatch.status}`} aria-hidden />
        <span className="aisle-compare-col__verdict-text">{shortVerdict.text}</span>
      </button>

      <div className="aisle-compare-col__actions">
        <button
          type="button"
          className={inList ? "aisle-compare-icon-btn is-added" : "aisle-compare-icon-btn"}
          onClick={onAddToList}
          aria-label={inList ? `${product.name} in list` : `Add ${product.name} to list`}
          title={inList ? "In list" : "List"}
          data-testid={`compare-list-${role}`}
        >
          {inList ? <Check size={15} aria-hidden /> : <Plus size={15} aria-hidden />}
          <span>{inList ? "In list" : "List"}</span>
        </button>
        {product.source !== "ocr" && (
          <button
            type="button"
            className="aisle-compare-icon-btn"
            onClick={onSwap}
            aria-label={`Swap ${product.name}`}
            title="Swap"
            data-testid={`compare-swap-${role}`}
          >
            <ArrowLeftRight size={15} aria-hidden />
            <span>Swap</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** Compact two-column compare header replacing stacked product cards when two products are open. */
export function CompareHeader({
  products,
  profile,
  inList,
  highlightIdx,
  onAddToList,
  onSwap,
  onNutriScore,
  onViewPerson,
  onOpenProfile,
  onRemoveSecond,
  onSwapOrder,
}: {
  products: [ProductSummary, ProductSummary];
  profile: HouseholdProfile;
  inList: [boolean, boolean];
  highlightIdx: number | null;
  onAddToList: (idx: 0 | 1) => void;
  onSwap: (idx: 0 | 1) => void;
  onNutriScore: (idx: 0 | 1) => void;
  onViewPerson: (idx: 0 | 1, personId: string | null) => void;
  onOpenProfile: () => void;
  onRemoveSecond: () => void;
  onSwapOrder?: () => void;
}) {
  const [dragDx, setDragDx] = useState(0);
  const swipeRef = useRef<{ x: number; y: number; active: boolean } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!onSwapOrder) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    swipeRef.current = { x: e.clientX, y: e.clientY, active: true };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = swipeRef.current;
    if (!s?.active) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setDragDx(Math.max(-24, Math.min(24, dx * 0.35)));
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const s = swipeRef.current;
    swipeRef.current = null;
    setDragDx(0);
    if (!s?.active || !onSwapOrder) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_SWAP_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.4) {
      onSwapOrder();
    }
  };

  return (
    <section
      className="aisle-compare-header"
      aria-label={`Comparing ${products[0].name} and ${products[1].name}`}
      data-testid="compare-header"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        swipeRef.current = null;
        setDragDx(0);
      }}
      style={dragDx ? { transform: `translateX(${dragDx}px)` } : undefined}
    >
      <div className="aisle-compare-header__grid">
        <CompareColumn
          product={products[0]}
          role="A"
          profile={profile}
          inList={inList[0]}
          highlight={highlightIdx == null ? null : highlightIdx === 0 ? "win" : "dim"}
          onAddToList={() => onAddToList(0)}
          onSwap={() => onSwap(0)}
          onNutriScore={() => onNutriScore(0)}
          onViewPerson={(personId) => onViewPerson(0, personId)}
          onOpenProfile={onOpenProfile}
        />

        <div className="aisle-compare-header__divider" aria-hidden="true">
          <span className="aisle-compare-header__line" />
          <span className="aisle-compare-header__vs">vs</span>
          <span className="aisle-compare-header__line" />
        </div>

        <CompareColumn
          product={products[1]}
          role="B"
          profile={profile}
          inList={inList[1]}
          highlight={highlightIdx == null ? null : highlightIdx === 1 ? "win" : "dim"}
          onAddToList={() => onAddToList(1)}
          onSwap={() => onSwap(1)}
          onNutriScore={() => onNutriScore(1)}
          onViewPerson={(personId) => onViewPerson(1, personId)}
          onOpenProfile={onOpenProfile}
          onRemove={onRemoveSecond}
        />
      </div>
    </section>
  );
}
