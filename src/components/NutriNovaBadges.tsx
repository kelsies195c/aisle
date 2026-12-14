import type { ProductSummary } from "../lib/off";

const NS_COLORS: Record<"a" | "b" | "c" | "d" | "e", { bg: string; fg: string }> = {
  a: { bg: "#038141", fg: "#FFFFFF" },
  b: { bg: "#85BB2F", fg: "#FFFFFF" },
  c: { bg: "#FECB02", fg: "#000000" },
  d: { bg: "#EE8100", fg: "#FFFFFF" },
  e: { bg: "#E63E11", fg: "#FFFFFF" },
};

const NS_LETTERS = ["a", "b", "c", "d", "e"] as const;

const NOVA_COLORS: Record<1 | 2 | 3 | 4, { bg: string; fg: string; label: string }> = {
  1: { bg: "#038141", fg: "#FFFFFF", label: "Unprocessed or minimally processed" },
  2: { bg: "#FECB02", fg: "#000000", label: "Processed culinary ingredients" },
  3: { bg: "#EE8100", fg: "#FFFFFF", label: "Processed foods" },
  4: { bg: "#E63E11", fg: "#FFFFFF", label: "Ultra-processed foods" },
};

export function NutriScoreSvg({
  grade,
  size = "md",
}: {
  grade: ProductSummary["nutriscore"] | string | null | undefined;
  size?: "sm" | "md";
}) {
  const norm = typeof grade === "string" ? grade.trim().toLowerCase() : "";
  const active = (norm === "a" || norm === "b" || norm === "c" || norm === "d" || norm === "e"
    ? norm
    : null) as "a" | "b" | "c" | "d" | "e" | null;

  if (!active) {
    const w = size === "sm" ? 56 : 74;
    const h = size === "sm" ? 24 : 30;
    return (
      <svg
        width={w}
        height={h}
        viewBox="0 0 74 30"
        role="img"
        aria-label="Nutri-Score unknown"
        className="aisle-svg-badge"
        data-testid="nutriscore-svg"
      >
        <rect x="1.5" y="3" width="71" height="24" rx="4" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
        <text
          x="37"
          y="19"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="11"
          fontWeight="800"
          fontFamily="var(--font-sans)"
        >
          NUTRI —
        </text>
      </svg>
    );
  }

  const width = size === "sm" ? 96 : 120;
  const height = size === "sm" ? 28 : 34;

  // 5 slots in viewBox 0..120 x 0..34
  const slotW = 22;
  const startX = 5;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 34"
      role="img"
      aria-label={`Nutri-Score ${active.toUpperCase()}`}
      className="aisle-svg-badge"
      data-testid="nutriscore-svg"
      data-grade={active}
    >
      {/* Background pill band */}
      <rect x="4" y="6" width="112" height="22" rx="6" fill="var(--ink)" />
      {NS_LETTERS.map((letter, idx) => {
        const x = startX + idx * slotW;
        const { bg, fg } = NS_COLORS[letter];
        const isCurrent = letter === active;
        if (isCurrent) return null;
        const rx = idx === 0 ? 5 : idx === 4 ? 5 : 0;
        return (
          <g key={letter}>
            <rect x={x} y="7.5" width={slotW} height="19" rx={rx} fill={bg} opacity="0.9" />
            <text
              x={x + slotW / 2}
              y="21"
              textAnchor="middle"
              fill={fg}
              fontSize="11"
              fontWeight="800"
              fontFamily="var(--font-sans)"
            >
              {letter.toUpperCase()}
            </text>
          </g>
        );
      })}
      {/* Enlarged, outlined active letter drawn on top */}
      {(() => {
        const idx = NS_LETTERS.indexOf(active);
        const x = startX + idx * slotW - 2;
        const { bg, fg } = NS_COLORS[active];
        return (
          <g>
            <rect
              x={x}
              y="2"
              width={slotW + 4}
              height="30"
              rx="7"
              fill={bg}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <rect
              x={x}
              y="2"
              width={slotW + 4}
              height="30"
              rx="7"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
            <text
              x={x + (slotW + 4) / 2}
              y="23"
              textAnchor="middle"
              fill={fg}
              fontSize="17"
              fontWeight="900"
              fontFamily="var(--font-sans)"
            >
              {active.toUpperCase()}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

export function NovaBadgeSvg({
  group,
  size = "md",
}: {
  group: ProductSummary["nova"] | number | null | undefined;
  size?: "sm" | "md";
}) {
  const valid = group === 1 || group === 2 || group === 3 || group === 4 ? group : null;
  const width = size === "sm" ? 44 : 52;
  const height = size === "sm" ? 28 : 34;

  if (!valid) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 52 34"
        role="img"
        aria-label="NOVA group unknown"
        className="aisle-svg-badge"
        data-testid="nova-svg"
      >
        <rect x="2" y="3" width="48" height="28" rx="3" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
        <text
          x="26"
          y="13"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="7.5"
          fontWeight="800"
          fontFamily="var(--font-sans)"
        >
          NOVA
        </text>
        <text
          x="26"
          y="26"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="13"
          fontWeight="900"
          fontFamily="var(--font-sans)"
        >
          —
        </text>
      </svg>
    );
  }

  const { bg, fg, label } = NOVA_COLORS[valid];
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 52 34"
      role="img"
      aria-label={`NOVA group ${valid}: ${label}`}
      className="aisle-svg-badge"
      data-testid="nova-svg"
      data-nova={valid}
    >
      <title>{`NOVA ${valid} — ${label}`}</title>
      <rect x="2" y="2" width="48" height="30" rx="3" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
      <rect x="2" y="2" width="48" height="11" rx="2" fill="var(--ink)" />
      <text
        x="26"
        y="10.2"
        textAnchor="middle"
        fill="var(--paper)"
        fontSize="7.5"
        fontWeight="800"
        letterSpacing="0.6"
        fontFamily="var(--font-sans)"
      >
        NOVA
      </text>
      <rect x="4" y="14" width="44" height="16" rx="2" fill={bg} />
      <text
        x="26"
        y="26.5"
        textAnchor="middle"
        fill={fg}
        fontSize="14"
        fontWeight="900"
        fontFamily="var(--font-sans)"
      >
        {valid}
      </text>
    </svg>
  );
}
