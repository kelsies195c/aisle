import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

type ThumbSize = "xs" | "sm" | "md" | "lg";

const SIZE_PX: Record<ThumbSize, number> = {
  xs: 36,
  sm: 44,
  md: 52,
  lg: 76,
};

interface CategoryBadge {
  emoji: string;
  tint: "cocoa" | "drink" | "dairy" | "grain" | "snack" | "green";
}

function categoryPlaceholder(category?: string, name?: string): CategoryBadge {
  const hay = `${category ?? ""} ${name ?? ""}`.toLowerCase();
  if (/spread|nutella|hazelnut|chocolate|cocoa|biscoff|jam|honey|peanut butter/.test(hay)) {
    return { emoji: "🫙", tint: "cocoa" };
  }
  if (/cola|soda|drink|beverage|juice|water|tea|coffee/.test(hay)) {
    return { emoji: "🥤", tint: "drink" };
  }
  if (/oat|milk|dairy|yogurt|cheese|cream/.test(hay)) {
    return { emoji: "🥛", tint: "dairy" };
  }
  if (/cereal|weetabix|granola|muesli|bread|biscuit|cookie|bakery|flour/.test(hay)) {
    return { emoji: "🥣", tint: "grain" };
  }
  if (/snack|chip|crisp|pringles|potato|pretzel|cracker/.test(hay)) {
    return { emoji: "🥨", tint: "snack" };
  }
  return { emoji: "", tint: "green" };
}

function initialsFor(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w));
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

/**
 * Fixed-aspect product thumbnail with lazy loading, zero layout shift,
 * and tinted category/initials placeholder while loading or when missing.
 */
export function ProductThumb({
  src,
  fallbackSrc,
  name,
  category,
  source,
  size = "md",
  eager = false,
  alt = "",
}: {
  src?: string | null;
  fallbackSrc?: string | null;
  name: string;
  category?: string;
  source?: "off" | "ocr";
  size?: ThumbSize;
  eager?: boolean;
  alt?: string;
}) {
  const [activeSrc, setActiveSrc] = useState<string | null>(src || fallbackSrc || null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setActiveSrc(src || fallbackSrc || null);
    setLoaded(false);
    setFailed(false);
  }, [src, fallbackSrc]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeSrc]);

  const px = SIZE_PX[size];
  const badge = categoryPlaceholder(category, name);
  const showImage = Boolean(activeSrc && !failed);

  const handleError = () => {
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setFailed(true);
  };

  return (
    <div
      className={`aisle-thumb aisle-thumb--${size} aisle-thumb--${badge.tint}${loaded && showImage ? " is-loaded" : ""}`}
      data-testid="product-thumb"
    >
      <span className="aisle-thumb__placeholder" aria-hidden>
        {source === "ocr" ? (
          <Camera size={size === "lg" ? 24 : 18} />
        ) : badge.emoji ? (
          badge.emoji
        ) : (
          <span className="aisle-thumb__initials">{initialsFor(name)}</span>
        )}
      </span>
      {showImage && (
        <img
          ref={imgRef}
          src={activeSrc!}
          alt={alt}
          width={px}
          height={px}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="aisle-thumb__img"
          onLoad={() => setLoaded(true)}
          onError={handleError}
        />
      )}
    </div>
  );
}
