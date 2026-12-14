import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  ListChecks,
  Mic,
  MicOff,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { languageMeta, t, type SupportedLang } from "../lib/i18n";
import {
  formatScaledQuantity,
  formatTimerClock,
  parseDurationSeconds,
  splitStepQuantities,
  type ActiveCookTimer,
  type CookStepItem,
  type MealIngredient,
} from "../lib/meal";
import {
  CookScene,
  pickIconSceneForIngredient,
  pickSceneForStep,
  type CookSceneId,
} from "./cook/scenes";
import "./cook/scenes/scenes.css";
import { getSpeechRecognitionCtor } from "./VoiceQuestionButton";

const RING_RADIUS = 36;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface StepTimerEntry extends ActiveCookTimer {
  stepIndex: number;
}

export function CookModeScreen({
  dishName,
  servings,
  steps,
  ingredients,
  lang,
  theme,
  onToggleTheme,
  onClose,
}: {
  dishName: string;
  servings: number;
  steps: CookStepItem[];
  ingredients?: MealIngredient[];
  lang: SupportedLang;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onClose: () => void;
}) {
  const safeSteps: CookStepItem[] = useMemo(
    () =>
      steps.length > 0
        ? steps
        : [{ instruction: `Prepare ${dishName} for ${servings} servings.`, scene: "serve", sceneSource: "fallback" }],
    [steps, dishName, servings],
  );
  const hasIngredients = Boolean(ingredients && ingredients.length > 0);

  const [phase, setPhase] = useState<"prep" | "steps">(hasIngredients ? "prep" : "steps");
  const [checkedIngs, setCheckedIngs] = useState<Record<string, boolean>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [navDirection, setNavDirection] = useState<"next" | "prev" | null>(null);
  const [timers, setTimers] = useState<StepTimerEntry[]>([]);
  const [celebrateNonce, setCelebrateNonce] = useState(0);
  const [wakeActive, setWakeActive] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [lastVoiceCmd, setLastVoiceCmd] = useState<string | null>(null);

  const wakeSentinelRef = useRef<{ release: () => Promise<void> } | null>(null);
  const finishedTimerIdsRef = useRef<Set<string>>(new Set());
  const speechCtor = getSpeechRecognitionCtor();

  const clampedIndex = Math.min(stepIndex, safeSteps.length - 1);
  const currentStep = safeSteps[clampedIndex];
  const isFinalStep = clampedIndex === safeSteps.length - 1;

  const detectedDuration = currentStep.durationSeconds
    ? {
        seconds: currentStep.durationSeconds,
        label: currentStep.durationLabel || `${Math.round(currentStep.durationSeconds / 60)} min`,
      }
    : parseDurationSeconds(currentStep.instruction);

  // Resolve scene for current step; final step always renders the serve scene + confetti
  const resolvedScene = useMemo<{ scene: CookSceneId; source: "model" | "fallback" }>(() => {
    const base =
      currentStep.scene && currentStep.sceneSource
        ? { scene: currentStep.scene, source: currentStep.sceneSource }
        : pickSceneForStep(currentStep.instruction, currentStep.scene);
    if (isFinalStep && base.scene !== "serve") {
      return { scene: "serve", source: "fallback" };
    }
    return base;
  }, [currentStep, isFinalStep]);

  const activeStepTimer = useMemo(() => {
    for (let i = timers.length - 1; i >= 0; i -= 1) {
      if (timers[i].stepIndex === clampedIndex) return timers[i];
    }
    return null;
  }, [timers, clampedIndex]);

  // Screen Wake Lock API when supported by the browser
  useEffect(() => {
    let cancelled = false;
    const requestWake = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        if (!nav.wakeLock) return;
        const sentinel = await nav.wakeLock.request("screen");
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        wakeSentinelRef.current = sentinel;
        setWakeActive(true);
      } catch {
        setWakeActive(false);
      }
    };

    void requestWake();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void requestWake();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (wakeSentinelRef.current) {
        void wakeSentinelRef.current.release().catch(() => {});
        wakeSentinelRef.current = null;
      }
    };
  }, []);

  // Tick active timers once per second
  useEffect(() => {
    if (!timers.some((tm) => tm.running && tm.remainingSeconds > 0)) return;
    const interval = setInterval(() => {
      setTimers((prev) =>
        prev.map((tm) => {
          if (!tm.running || tm.remainingSeconds <= 0) return tm;
          const nextRem = tm.remainingSeconds - 1;
          return {
            ...tm,
            remainingSeconds: nextRem,
            running: nextRem > 0,
          };
        }),
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [timers]);

  // Pulse ring, bounce scene, and vibrate when any timer reaches 00:00
  useEffect(() => {
    const newlyFinished = timers.filter(
      (tm) => tm.remainingSeconds === 0 && !finishedTimerIdsRef.current.has(tm.id),
    );
    if (newlyFinished.length === 0) return;
    for (const tm of newlyFinished) {
      finishedTimerIdsRef.current.add(tm.id);
    }
    setCelebrateNonce((n) => n + 1);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate([180, 90, 180]);
      } catch {
        // Ignore vibration errors in restricted contexts
      }
    }
  }, [timers]);

  const startStepTimer = useCallback(
    (seconds: number, label: string, forStep = clampedIndex) => {
      const id = `tm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      setTimers((prev) => [
        ...prev,
        {
          id,
          label,
          totalSeconds: seconds,
          remainingSeconds: seconds,
          running: true,
          stepIndex: forStep,
        },
      ]);
    },
    [clampedIndex],
  );

  const toggleTimerRunning = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((x) => {
        if (x.id !== id) return x;
        if (x.remainingSeconds === 0) {
          finishedTimerIdsRef.current.delete(id);
          return { ...x, remainingSeconds: x.totalSeconds, running: true };
        }
        return { ...x, running: !x.running };
      }),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    finishedTimerIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.map((x) =>
        x.id === id ? { ...x, remainingSeconds: x.totalSeconds, running: true } : x,
      ),
    );
  }, []);

  const goNext = useCallback(() => {
    if (phase === "prep") {
      setNavDirection("next");
      setPhase("steps");
      setStepIndex(0);
      return;
    }
    setNavDirection("next");
    setStepIndex((i) => Math.min(safeSteps.length - 1, i + 1));
  }, [phase, safeSteps.length]);

  const goBack = useCallback(() => {
    setNavDirection("prev");
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Optional "Hey, next" voice control (off by default)
  useEffect(() => {
    if (!voiceEnabled || !speechCtor) return;
    let stopped = false;
    const rec = new speechCtor();
    rec.lang = languageMeta(lang).speechLocale;
    rec.continuous = true;
    rec.interimResults = false;

    rec.onresult = (ev) => {
      const idx = ev.results.length - 1;
      const transcript = (ev.results[idx]?.[0]?.transcript ?? "").trim();
      if (!transcript) return;
      setLastVoiceCmd(transcript);
      if (/\b(hey\s*)?next\b|ileri|weiter|suivant|siguiente/i.test(transcript)) {
        goNext();
      } else if (/\b(back|previous|geri|zurück|précédent|atrás)\b/i.test(transcript)) {
        goBack();
      } else if (/\btimer\b/i.test(transcript) && detectedDuration) {
        startStepTimer(detectedDuration.seconds, `Step ${clampedIndex + 1} · ${detectedDuration.label}`);
      }
    };

    rec.onerror = () => {
      // Keep quiet on permission denial
    };
    rec.onend = () => {
      if (!stopped) {
        try {
          rec.start();
        } catch {
          // Ignore restart error
        }
      }
    };

    try {
      rec.start();
    } catch {
      setVoiceEnabled(false);
    }

    return () => {
      stopped = true;
      try {
        rec.abort();
      } catch {
        // Ignore
      }
    };
  }, [voiceEnabled, speechCtor, lang, goNext, goBack, detectedDuration, clampedIndex, startStepTimer]);

  // Lock body scroll & Escape/Arrow navigation
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const segments = splitStepQuantities(currentStep.instruction);

  const ringDisplayTimer = activeStepTimer;
  const ringTotal = ringDisplayTimer ? ringDisplayTimer.totalSeconds : (detectedDuration?.seconds ?? 60);
  const ringRemaining = ringDisplayTimer ? ringDisplayTimer.remainingSeconds : ringTotal;
  const ringDone = Boolean(ringDisplayTimer && ringDisplayTimer.remainingSeconds === 0);
  const ringFraction = ringTotal > 0 ? Math.max(0, Math.min(1, ringRemaining / ringTotal)) : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - ringFraction);

  const checkedCount = ingredients ? ingredients.filter((ing) => checkedIngs[ing.id]).length : 0;

  return (
    <div
      className={`aisle-cook-fullscreen${theme === "dark" ? " is-dark" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={dishName}
      data-testid="cook-mode-fullscreen"
    >
      <header className="aisle-cook-fullscreen__top">
        <div className="aisle-cook-fullscreen__meta">
          <span className="aisle-cook-fullscreen__dish">{dishName}</span>
          {phase === "prep" ? (
            <span className="aisle-tag" data-testid="cook-step-counter">
              Mise en place
            </span>
          ) : (
            <span className="aisle-tag" data-testid="cook-step-counter">
              {t(lang, "cookStepOf", { current: clampedIndex + 1, total: safeSteps.length })}
            </span>
          )}
          {wakeActive && (
            <span className="aisle-tag" data-testid="cook-wake-badge">
              <Sun size={12} aria-hidden />
              <span>{t(lang, "cookWakeActive")}</span>
            </span>
          )}
        </div>

        <div className="aisle-cook-fullscreen__controls">
          {hasIngredients && phase === "steps" && (
            <button
              type="button"
              className="aisle-chip"
              onClick={() => setPhase("prep")}
              data-testid="cook-prep-btn"
            >
              <ListChecks size={14} aria-hidden />
              <span>Mise en place</span>
            </button>
          )}
          {speechCtor && (
            <button
              type="button"
              className={voiceEnabled ? "aisle-chip is-active" : "aisle-chip"}
              onClick={() => setVoiceEnabled((v) => !v)}
              aria-pressed={voiceEnabled}
              data-testid="cook-voice-toggle"
            >
              {voiceEnabled ? <Mic size={14} aria-hidden /> : <MicOff size={14} aria-hidden />}
              <span>{voiceEnabled ? t(lang, "cookVoiceOn") : t(lang, "cookVoiceOff")}</span>
            </button>
          )}
          {onToggleTheme && (
            <button
              type="button"
              className="aisle-icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              data-testid="cook-theme-toggle-btn"
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          )}
          <button
            type="button"
            className="aisle-btn-ghost"
            onClick={onClose}
            aria-label={t(lang, "cookExit")}
            data-testid="cook-exit-btn"
          >
            <X size={18} aria-hidden />
            <span>{t(lang, "cookExit")}</span>
          </button>
        </div>
      </header>

      {timers.length > 0 && (
        <div className="aisle-cook-timers" data-testid="cook-timers-bar" aria-live="polite">
          {timers.map((tm) => (
            <div
              key={tm.id}
              className={`aisle-cook-timer-tag${tm.remainingSeconds === 0 ? " is-done" : ""}`}
              data-testid="cook-timer-tag"
            >
              <Clock size={14} aria-hidden />
              <span className="aisle-cook-timer-tag__lbl">{tm.label}</span>
              <strong className="aisle-cook-timer-tag__clock" data-testid="cook-timer-clock">
                {tm.remainingSeconds === 0 ? "00:00 DONE" : formatTimerClock(tm.remainingSeconds)}
              </strong>
              <button
                type="button"
                className="aisle-inline-x"
                onClick={() => toggleTimerRunning(tm.id)}
                aria-label={tm.running ? `Pause ${tm.label}` : `Resume ${tm.label}`}
              >
                {tm.running ? <Pause size={12} /> : <Play size={12} />}
              </button>
              <button
                type="button"
                className="aisle-inline-x"
                onClick={() => setTimers((prev) => prev.filter((x) => x.id !== tm.id))}
                aria-label={`Remove ${tm.label}`}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {phase === "prep" && ingredients && ingredients.length > 0 ? (
        <>
          <main className="aisle-cook-mise" data-testid="cook-mise-en-place">
            <div className="aisle-cook-mise__head">
              <div className="aisle-cook-mise__eyebrow">Mise en place</div>
              <h2 className="aisle-cook-mise__title">Gather your ingredients</h2>
              <p className="aisle-cook-mise__sub">
                {checkedCount} of {ingredients.length} ready · {servings} servings
              </p>
            </div>

            <ul className="aisle-cook-mise__list">
              {ingredients.map((ing) => {
                const iconScene = pickIconSceneForIngredient(ing.name, ing.category);
                const isChecked = Boolean(checkedIngs[ing.id]);
                const qtyText = formatScaledQuantity(ing.quantity, ing.unit);
                return (
                  <li key={ing.id}>
                    <button
                      type="button"
                      className={`aisle-cook-mise__row${isChecked ? " is-checked" : ""}`}
                      onClick={() =>
                        setCheckedIngs((prev) => ({ ...prev, [ing.id]: !prev[ing.id] }))
                      }
                      aria-pressed={isChecked}
                      data-testid="cook-mise-item"
                    >
                      <span className="aisle-cook-mise__icon" aria-hidden="true">
                        <CookScene scene={iconScene} isStatic />
                      </span>
                      <span className="aisle-cook-mise__info">
                        {qtyText && <span className="aisle-cook-mise__qty">{qtyText}</span>}
                        <span className="aisle-cook-mise__name">{ing.name}</span>
                      </span>
                      <span className={`aisle-cook-mise__check${isChecked ? " is-checked" : ""}`} aria-hidden="true">
                        {isChecked && <Check size={15} strokeWidth={3} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </main>

          <footer className="aisle-cook-fullscreen__nav aisle-cook-fullscreen__nav--single">
            <button
              type="button"
              className="aisle-btn-primary aisle-cook-big-btn"
              onClick={goNext}
              data-testid="cook-mise-start-btn"
            >
              <ChefHat size={20} aria-hidden />
              <span>{t(lang, "mealStartCooking")}</span>
              <ArrowRight size={20} aria-hidden />
            </button>
          </footer>
        </>
      ) : (
        <>
          <main className="aisle-cook-fullscreen__body" aria-live="polite">
            <div className="aisle-cook-scene-wrap">
              <div
                key={`scene-${clampedIndex}`}
                className={[
                  "aisle-cook-scene-stage",
                  navDirection === "next" ? "enter-next" : navDirection === "prev" ? "enter-prev" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-testid="cook-scene-stage"
                data-scene={resolvedScene.scene}
              >
                <div
                  key={`bounce-${celebrateNonce}`}
                  className={`aisle-cook-scene-inner${celebrateNonce > 0 ? " is-celebrating" : ""}`}
                >
                  <CookScene scene={resolvedScene.scene} isFinal={isFinalStep} />
                </div>
              </div>

              <div className="aisle-cook-scene-caption" data-testid="cook-scene-caption">
                <span className="aisle-cook-scene-caption__dot" aria-hidden="true" />
                <span>
                  {resolvedScene.source === "model"
                    ? `Scene picked by OpenUI: ${resolvedScene.scene}`
                    : `Scene: ${resolvedScene.scene}`}
                </span>
              </div>
            </div>

            <div
              key={`copy-${clampedIndex}`}
              className={`aisle-cook-step-copy${navDirection === "next" ? " enter-next" : navDirection === "prev" ? " enter-prev" : ""}`}
            >
              <div className="aisle-cook-fullscreen__step-num" aria-hidden>
                {String(clampedIndex + 1).padStart(2, "0")}
              </div>

              <p className="aisle-cook-fullscreen__text" data-testid="cook-step-text">
                {segments.map((seg, idx) =>
                  seg.isQty ? (
                    <mark key={idx} className="aisle-cook-qty-highlight">
                      {seg.text}
                    </mark>
                  ) : (
                    <React.Fragment key={idx}>{seg.text}</React.Fragment>
                  ),
                )}
              </p>
            </div>

            <div className="aisle-cook-timer-area">
              {(detectedDuration || ringDisplayTimer) && (
                <div className="aisle-cook-ring-card" data-testid="cook-timer-ring">
                  <div className={`aisle-cook-ring-box${ringDone ? " is-done" : ""}`}>
                    <svg className="aisle-cook-ring-svg" viewBox="0 0 88 88" aria-hidden="true">
                      <circle className="aisle-cook-ring-track" cx="44" cy="44" r={RING_RADIUS} />
                      <circle
                        className="aisle-cook-ring-progress"
                        cx="44"
                        cy="44"
                        r={RING_RADIUS}
                        strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
                        strokeDashoffset={ringOffset.toFixed(2)}
                      />
                    </svg>
                    <span className="aisle-cook-ring-time" data-testid="cook-ring-time">
                      {formatTimerClock(ringRemaining)}
                    </span>
                  </div>

                  <div className="aisle-cook-ring-meta">
                    <div className="aisle-cook-ring-label">
                      {ringDisplayTimer
                        ? ringDisplayTimer.label
                        : `${detectedDuration?.label ?? ""} timer`}
                    </div>
                    <div className="aisle-cook-ring-sub">
                      {ringDone
                        ? "Time's up!"
                        : ringDisplayTimer
                          ? ringDisplayTimer.running
                            ? "Counting down"
                            : "Paused"
                          : "Tap start when ready"}
                    </div>

                    <div className="aisle-cook-ring-actions">
                      {!ringDisplayTimer && detectedDuration ? (
                        <button
                          type="button"
                          className="aisle-cook-ring-btn is-primary"
                          onClick={() =>
                            startStepTimer(
                              detectedDuration.seconds,
                              `Step ${clampedIndex + 1} · ${detectedDuration.label}`,
                            )
                          }
                          data-testid="cook-start-timer-btn"
                        >
                          <Timer size={14} aria-hidden />
                          <span>{t(lang, "cookStartTimer", { label: detectedDuration.label })}</span>
                        </button>
                      ) : (
                        ringDisplayTimer && (
                          <>
                            <button
                              type="button"
                              className="aisle-cook-ring-btn is-primary"
                              onClick={() => toggleTimerRunning(ringDisplayTimer.id)}
                              data-testid="cook-ring-toggle-btn"
                            >
                              {ringDone ? (
                                <>
                                  <RotateCcw size={13} aria-hidden />
                                  <span>Again</span>
                                </>
                              ) : ringDisplayTimer.running ? (
                                <>
                                  <Pause size={13} aria-hidden />
                                  <span>Pause</span>
                                </>
                              ) : (
                                <>
                                  <Play size={13} aria-hidden />
                                  <span>Resume</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              className="aisle-cook-ring-btn"
                              onClick={() => resetTimer(ringDisplayTimer.id)}
                              data-testid="cook-ring-reset-btn"
                            >
                              Restart
                            </button>
                          </>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {!detectedDuration && !ringDisplayTimer && !isFinalStep && (
                <button
                  type="button"
                  className="aisle-cook-quick-timer-btn"
                  onClick={() => startStepTimer(60, `Step ${clampedIndex + 1} · 1 min prep`)}
                  data-testid="cook-quick-timer-btn"
                >
                  <Timer size={16} aria-hidden />
                  <span>Start 1 min prep timer</span>
                </button>
              )}

              {isFinalStep && (
                <div className="aisle-cook-enjoy-banner" data-testid="cook-enjoy-banner">
                  <div>
                    <div className="aisle-cook-enjoy-title">Enjoy your meal!</div>
                    <div className="aisle-cook-enjoy-sub">{dishName} is ready to serve.</div>
                  </div>
                  <button
                    type="button"
                    className="aisle-cook-ring-btn is-primary"
                    onClick={() => setCelebrateNonce((n) => n + 1)}
                    data-testid="cook-celebrate-btn"
                  >
                    <Sparkles size={14} aria-hidden />
                    <span>Celebrate</span>
                  </button>
                </div>
              )}

              {lastVoiceCmd && (
                <span className="aisle-cook-voice-heard">Heard: &ldquo;{lastVoiceCmd}&rdquo;</span>
              )}
            </div>
          </main>

          <footer className="aisle-cook-fullscreen__nav">
            <button
              type="button"
              className="aisle-btn-secondary aisle-cook-big-btn"
              disabled={clampedIndex === 0}
              onClick={goBack}
              data-testid="cook-prev-btn"
            >
              <ArrowLeft size={22} aria-hidden />
              <span>{t(lang, "cookBack")}</span>
            </button>

            {clampedIndex < safeSteps.length - 1 ? (
              <button
                type="button"
                className="aisle-btn-primary aisle-cook-big-btn"
                onClick={goNext}
                data-testid="cook-next-btn"
              >
                <span>{t(lang, "cookNext")}</span>
                <ArrowRight size={22} aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className="aisle-btn-primary aisle-cook-big-btn"
                onClick={onClose}
                data-testid="cook-finish-btn"
              >
                <span>{t(lang, "cookDone")}</span>
              </button>
            )}
          </footer>
        </>
      )}
    </div>
  );
}
