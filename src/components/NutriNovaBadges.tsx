import type { ProductSummary } from "../lib/off";

const NS_COLORS: Record<"a" | "b" | "c" | "d" | "e", { bg: string; fg: string }> = {
  a: { bg: "#038141", fg: "#FFFFFF" },
  b: { bg: "#85BB2F", fg: "#161817" },
  c: { bg: "#FECB02", fg: "#161817" },
  d: { bg: "#EE8100", fg: "#161817" },
  e: { bg: "#E63E11", fg: "#FFFFFF" },
};

const NS_LETTERS = ["a", "b", "c", "d", "e"] as const;

const NOVA_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: "Unprocessed or minimally processed",
  2: "Processed culinary ingredients",
  3: "Processed foods",
  4: "Ultra-processed foods",
};

export function NutriScoreSvg({
  grade,
  size = "md",
  variant = "letter",
  testId = "nutriscore-svg",
}: {
  grade: ProductSummary["nutriscore"] | string | null | undefined;
  size?: "sm" | "md";
  variant?: "letter" | "band";
  testId?: string;
}) {
  const norm = typeof grade === "string" ? grade.trim().toLowerCase() : "";
  const active = (norm === "a" || norm === "b" || norm === "c" || norm === "d" || norm === "e"
    ? norm
    : null) as "a" | "b" | "c" | "d" | "e" | null;

  if (!active) {
    if (variant === "letter") {
      return (
        <span
          role="img"
          aria-label="Nutri-Score unknown"
          className={`aisle-nutri-letter is-unknown${size === "sm" ? " is-sm" : ""}`}
          data-testid={testId}
        >
          —
        </span>
      );
    }
    const w = size === "sm" ? 56 : 70;
    const h = size === "sm" ? 22 : 26;
    return (
      <svg
        width={w}
        height={h}
        viewBox="0 0 70 26"
        role="img"
        aria-label="Nutri-Score unknown"
        className="aisle-svg-badge"
        data-testid={testId}
      >
        <rect
          x="1"
          y="2"
          width="68"
          height="22"
          rx="11"
          fill="var(--surface-subtle)"
          stroke="var(--border)"
          strokeWidth="1"
        />
        <text
          x="35"
          y="17"
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-sans)"
        >
          Nutri —
        </text>
      </svg>
    );
  }

  if (variant === "letter") {
    const { bg, fg } = NS_COLORS[active];
    return (
      <span
        role="img"
        aria-label={`Nutri-Score ${active.toUpperCase()}`}
        className={`aisle-nutri-letter${size === "sm" ? " is-sm" : ""}`}
        style={{ background: bg, color: fg }}
        data-testid={testId}
        data-grade={active}
      >
        {active.toUpperCase()}
      </span>
    );
  }

  const width = size === "sm" ? 104 : 124;
  const height = size === "sm" ? 24 : 28;
  const stepW = 22;
  const gap = 2;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 124 28"
      role="img"
      aria-label={`Nutri-Score ${active.toUpperCase()}`}
      className="aisle-svg-badge"
      data-testid={testId}
      data-grade={active}
    >
      {NS_LETTERS.map((letter, idx) => {
        const isCurrent = letter === active;
        const { bg, fg } = NS_COLORS[letter];
        const x = 1 + idx * (stepW + gap) + (idx > NS_LETTERS.indexOf(active) ? 4 : 0);
        if (isCurrent) {
          return (
            <g key={letter}>
              <rect x={x} y="0" width={26} height="28" rx="8" fill={bg} />
              <text
                x={x + 13}
                y="19"
                textAnchor="middle"
                fill={fg}
                fontSize="14"
                fontWeight="800"
                fontFamily="var(--font-sans)"
              >
                {letter.toUpperCase()}
              </text>
            </g>
          );
        }
        return (
          <g key={letter} opacity="0.35">
            <rect x={x} y="3" width={stepW} height="22" rx="6" fill={bg} />
            <text
              x={x + stepW / 2}
              y="18"
              textAnchor="middle"
              fill={fg}
              fontSize="11"
              fontWeight="700"
              fontFamily="var(--font-sans)"
            >
              {letter.toUpperCase()}
            </text>
          </g>
        );
      })}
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

  if (!valid) {
    return (
      <span
        role="img"
        aria-label="NOVA group unknown"
        className={`aisle-nova-pill${size === "sm" ? " is-sm" : ""}`}
        data-testid="nova-svg"
      >
        NOVA —
      </span>
    );
  }

  const label = NOVA_LABELS[valid];
  return (
    <span
      role="img"
      aria-label={`NOVA group ${valid}: ${label}`}
      title={`NOVA ${valid} — ${label}`}
      className={`aisle-nova-pill${size === "sm" ? " is-sm" : ""}`}
      data-testid="nova-svg"
      data-nova={valid}
    >
      NOVA {valid}
    </span>
  );
}
