import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Mic,
  MicOff,
  Moon,
  Pause,
  Play,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { languageMeta, t, type SupportedLang } from "../lib/i18n";
import {
  formatTimerClock,
  parseDurationSeconds,
  splitStepQuantities,
  type ActiveCookTimer,
  type CookStepItem,
} from "../lib/meal";
import { getSpeechRecognitionCtor } from "./VoiceQuestionButton";

export function CookModeScreen({
  dishName,
  servings,
  steps,
  lang,
  theme,
  onToggleTheme,
  onClose,
}: {
  dishName: string;
  servings: number;
  steps: CookStepItem[];
  lang: SupportedLang;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
  onClose: () => void;
}) {
  const safeSteps = steps.length > 0 ? steps : [{ instruction: `Prepare ${dishName} for ${servings} servings.` }];
  const [stepIndex, setStepIndex] = useState(0);
  const [timers, setTimers] = useState<ActiveCookTimer[]>([]);
  const [wakeActive, setWakeActive] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [lastVoiceCmd, setLastVoiceCmd] = useState<string | null>(null);

  const wakeSentinelRef = useRef<{ release: () => Promise<void> } | null>(null);
  const speechCtor = getSpeechRecognitionCtor();

  const currentStep = safeSteps[Math.min(stepIndex, safeSteps.length - 1)];
  const detectedDuration = currentStep.durationSeconds
    ? {
        seconds: currentStep.durationSeconds,
        label: currentStep.durationLabel || `${Math.round(currentStep.durationSeconds / 60)} min`,
      }
    : parseDurationSeconds(currentStep.instruction);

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

  const startStepTimer = useCallback((seconds: number, label: string) => {
    const id = `tm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setTimers((prev) => [
      ...prev,
      {
        id,
        label,
        totalSeconds: seconds,
        remainingSeconds: seconds,
        running: true,
      },
    ]);
  }, []);

  const goNext = useCallback(() => {
    setStepIndex((i) => Math.min(safeSteps.length - 1, i + 1));
  }, [safeSteps.length]);

  const goBack = useCallback(() => {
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
        startStepTimer(detectedDuration.seconds, `Step ${stepIndex + 1} (${detectedDuration.label})`);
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
  }, [voiceEnabled, speechCtor, lang, goNext, goBack, detectedDuration, stepIndex, startStepTimer]);

  // Lock body scroll & Escape key exits cook mode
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

  return (
    <div
      className="aisle-cook-fullscreen"
      role="dialog"
      aria-modal="true"
      aria-label={dishName}
      data-testid="cook-mode-fullscreen"
    >
      <header className="aisle-cook-fullscreen__top">
        <div className="aisle-cook-fullscreen__meta">
          <span className="aisle-cook-fullscreen__dish">{dishName}</span>
          <span className="aisle-tag" data-testid="cook-step-counter">
            {t(lang, "cookStepOf", { current: stepIndex + 1, total: safeSteps.length })}
          </span>
          {wakeActive && (
            <span className="aisle-tag" data-testid="cook-wake-badge">
              <Sun size={12} aria-hidden />
              <span>{t(lang, "cookWakeActive")}</span>
            </span>
          )}
        </div>

        <div className="aisle-cook-fullscreen__controls">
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
                onClick={() =>
                  setTimers((prev) =>
                    prev.map((x) => (x.id === tm.id ? { ...x, running: !x.running } : x)),
                  )
                }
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

      <main className="aisle-cook-fullscreen__body">
        <div className="aisle-cook-fullscreen__step-num" aria-hidden>
          {String(stepIndex + 1).padStart(2, "0")}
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

        <div className="aisle-cook-fullscreen__step-actions">
          {detectedDuration && (
            <button
              type="button"
              className="aisle-btn-secondary aisle-cook-timer-btn"
              onClick={() =>
                startStepTimer(
                  detectedDuration.seconds,
                  `Step ${stepIndex + 1} · ${detectedDuration.label}`,
                )
              }
              data-testid="cook-start-timer-btn"
            >
              <Timer size={18} aria-hidden />
              <span>{t(lang, "cookStartTimer", { label: detectedDuration.label })}</span>
            </button>
          )}
          {lastVoiceCmd && (
            <span className="aisle-muted">Heard: &ldquo;{lastVoiceCmd}&rdquo;</span>
          )}
        </div>
      </main>

      <footer className="aisle-cook-fullscreen__nav">
        <button
          type="button"
          className="aisle-btn-secondary aisle-cook-big-btn"
          disabled={stepIndex === 0}
          onClick={goBack}
          data-testid="cook-prev-btn"
        >
          <ArrowLeft size={22} aria-hidden />
          <span>{t(lang, "cookBack")}</span>
        </button>

        {stepIndex < safeSteps.length - 1 ? (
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
    </div>
  );
}
