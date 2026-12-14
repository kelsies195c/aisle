import { useEffect, useRef, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { swipeDecision } from "../lib/touch";

/**
 * Store mode decision card: drag right (or tap the check, or press the right arrow) for "Got it",
 * drag left (or tap the swap button, or press the left arrow) for "Swap". Pointer events only.
 */
export function SwipeDecideCard({
  children,
  onDecide,
  decided,
}: {
  children: React.ReactNode;
  onDecide: (d: "got" | "swap") => void;
  decided?: "got" | "swap" | null;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef<number | null>(null);
  const dxRef = useRef(0);
  const onDecideRef = useRef(onDecide);
  onDecideRef.current = onDecide;

  const setDrag = (v: number) => {
    dxRef.current = v;
    setDx(v);
  };

  const finish = () => {
    if (startX.current == null) return;
    startX.current = null;
    setDragging(false);
    const d = swipeDecision(dxRef.current);
    setDrag(0);
    if (d) onDecideRef.current(d);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.key === "ArrowRight") onDecideRef.current("got");
      else if (e.key === "ArrowLeft") onDecideRef.current("swap");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lean = dx > 24 ? "is-got" : dx < -24 ? "is-swap" : "";

  return (
    <div className="aisle-swipe" data-testid="swipe-zone">
      <div
        className={`aisle-swipe__card ${lean}${dragging ? " is-dragging" : ""}`}
        data-testid="swipe-card"
        style={{ transform: dx ? `translateX(${dx}px) rotate(${Math.max(-8, Math.min(8, dx / 18))}deg)` : undefined }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button,a,input,select,textarea")) return;
          startX.current = e.clientX;
          setDragging(true);
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (startX.current == null) return;
          setDrag(e.clientX - startX.current);
        }}
        onPointerUp={finish}
        onPointerCancel={() => {
          startX.current = null;
          setDragging(false);
          setDrag(0);
        }}
      >
        <span className="aisle-swipe__hint is-swap" aria-hidden>
          <RefreshCw size={16} /> Swap
        </span>
        <span className="aisle-swipe__hint is-got" aria-hidden>
          Got it <Check size={16} />
        </span>
        {children}
        {decided === "got" && (
          <span className="aisle-swipe__stamp" data-testid="swipe-stamp">
            <Check size={14} aria-hidden /> Got it
          </span>
        )}
      </div>

      <div className="aisle-swipe__actions">
        <button
          type="button"
          className="aisle-swipe__btn is-swap"
          onClick={() => onDecide("swap")}
          data-testid="store-swap-btn"
          aria-label="Swap for a better product"
        >
          <RefreshCw size={18} aria-hidden />
          <span>Swap</span>
        </button>
        <span className="aisle-swipe__tip">Swipe, or use ← →</span>
        <button
          type="button"
          className="aisle-swipe__btn is-got"
          onClick={() => onDecide("got")}
          data-testid="store-got-btn"
          aria-label="Got it, add to basket"
        >
          <Check size={18} aria-hidden />
          <span>Got it</span>
        </button>
      </div>
    </div>
  );
}
