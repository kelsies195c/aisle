import React, { useEffect, useRef, useState } from "react";
import { Renderer, type ParseResult } from "@openuidev/react-lang";
import { ArrowLeft, ArrowRight, ChefHat, ChevronRight, Loader2, ShoppingBasket, UtensilsCrossed } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { answerTheme } from "../lib/answer-theme";
import { askAisle } from "../lib/ask-client";
import { t, type SupportedLang } from "../lib/i18n";
import { library } from "../lib/library";
import type { ActiveMealPlan, CookStepItem } from "../lib/meal";
import { trimProfileForModel, type HouseholdProfile } from "../lib/profile";
import { OpenUiCodeBox, OpenUiStatusBar } from "./openui/OpenUiSourcePanel";
import { VoiceQuestionButton } from "./VoiceQuestionButton";

const GUEST_CHIPS = ["2 guests", "4 guests", "6 guests"];
const TIME_CHIPS = ["15 min", "30 min", "45 min"];
const BUDGET_CHIPS = ["Budget-friendly", "Everyday", "Weekend treat"];
const CUISINE_CHIPS = ["Mediterranean", "Turkish", "Asian", "Quick pasta", "Plant-based"];

export function MealModeScreen({
  lang,
  profile,
  liveEnabled,
  modelName,
  activeMeal,
  runtimeValue,
  toolProvider,
  onQuotaLeft,
  onOpenStore,
  onStartCookMode,
  onBack,
  autoRun,
  swapBanner,
  onUndoSwap,
}: {
  lang: SupportedLang;
  profile: HouseholdProfile;
  liveEnabled: boolean;
  modelName?: string;
  activeMeal: ActiveMealPlan | null;
  runtimeValue: AisleRuntimeValue;
  toolProvider: Record<string, (args: Record<string, unknown>) => Promise<unknown>>;
  onQuotaLeft: (left: number) => void;
  onOpenStore: () => void;
  onStartCookMode: (dishName: string, servings: number, steps?: CookStepItem[]) => void;
  onBack: () => void;
  /** Plays a recorded plan once when the screen opens (Try asking card). */
  autoRun?: { prompt: string; nonce: number } | null;
  swapBanner?: { text: string; canUndo: boolean } | null;
  onUndoSwap?: () => void;
}) {
  const [promptInput, setPromptInput] = useState("");
  const [guests, setGuests] = useState<string>("4 guests");
  const [timeChip, setTimeChip] = useState<string>("30 min");
  const [budgetChip, setBudgetChip] = useState<string>("");
  const [cuisineChip, setCuisineChip] = useState<string>("");

  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [program, setProgram] = useState("");
  const [answerSource, setAnswerSource] = useState<"live" | "recorded" | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [openUiOpen, setOpenUiOpen] = useState(false);

  const runPlan = async (customPrompt?: string, recordedOnly = false) => {
    const explicit = customPrompt?.trim();
    const typed = promptInput.trim();
    const fullQuestion = (
      explicit
        ? explicit
        : typed
          ? [typed, budgetChip, cuisineChip].filter(Boolean).join(", ")
          : `Meal plan for ${guests}, ${timeChip}${budgetChip ? `, ${budgetChip}` : ""}${cuisineChip ? `, ${cuisineChip} style` : ""}`
    ).slice(0, 400);

    if (!fullQuestion) return;

    setStreaming(true);
    setProgram("");
    setAnswerSource(null);
    setSourceNote(null);
    setElapsedSec(null);
    setParseResult(null);
    const started = performance.now();

    const res = await askAisle({
      question: fullQuestion,
      products: [],
      profile: trimProfileForModel(profile),
      lang,
      mode: "meal",
      liveEnabled,
      recordedOnly,
      onPartial: (p) => setProgram(p),
      onQuotaLeft,
    });

    setElapsedSec(Math.max(0.1, (performance.now() - started) / 1000));
    setStreaming(false);
    setAnswerSource(res.source);
    setSourceNote(res.reason ?? null);
  };

  const autoRunNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!autoRun || autoRunNonce.current === autoRun.nonce) return;
    autoRunNonce.current = autoRun.nonce;
    setSelectedPreset(autoRun.prompt);
    void runPlan(autoRun.prompt, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runPlan();
  };

  const applyChipPrompt = (chipText: string, kind: "guests" | "time" | "budget" | "cuisine") => {
    if (kind === "guests") setGuests(chipText);
    if (kind === "time") setTimeChip(chipText);
    if (kind === "budget") setBudgetChip((prev) => (prev === chipText ? "" : chipText));
    if (kind === "cuisine") setCuisineChip((prev) => (prev === chipText ? "" : chipText));
  };

  return (
    <section className="aisle-meal-screen" aria-label={t(lang, "mealTitle")} data-testid="meal-mode-screen">
      <div className="aisle-list-toolbar">
        <button type="button" className="aisle-btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden />
          <span>{t(lang, "backHome")}</span>
        </button>

        <button type="button" className="aisle-btn-secondary" onClick={onOpenStore} data-testid="meal-to-store-btn">
          <ShoppingBasket size={15} aria-hidden />
          <span>{t(lang, "mealOpenStore")}</span>
        </button>
      </div>

      <div className="aisle-meal-hero">
        <div className="aisle-meal-hero__head">
          <UtensilsCrossed size={22} aria-hidden />
          <h2 className="aisle-meal-hero__title">{t(lang, "mealTitle")}</h2>
        </div>

        <form className="aisle-ask-bar" onSubmit={handleSubmit}>
          <input
            type="text"
            maxLength={400}
            className="aisle-ask-bar__input"
            placeholder={t(lang, "mealPlaceholder")}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            aria-label="Describe the meal you want to plan"
            data-testid="meal-prompt-input"
          />
          <VoiceQuestionButton
            lang={lang}
            disabled={streaming}
            onTranscript={(text) => setPromptInput(text)}
            onSend={(text) => {
              setPromptInput(text);
              void runPlan(text);
            }}
          />
          <button
            type="submit"
            className="aisle-send-btn"
            disabled={streaming}
            aria-label={t(lang, "mealPlanBtn")}
            data-testid="meal-plan-submit"
          >
            {streaming ? <Loader2 size={18} className="aisle-spin" /> : <ArrowRight size={18} />}
          </button>
        </form>

        <div className="aisle-question-rows" data-testid="meal-preset-chips">
          <button
            type="button"
            className={
              selectedPreset === "Saturday dinner for 4, Ada has a nut allergy, Can is vegan"
                ? "aisle-q-row is-selected"
                : "aisle-q-row"
            }
            onClick={() => {
              const q = "Saturday dinner for 4, Ada has a nut allergy, Can is vegan";
              setSelectedPreset(q);
              void runPlan(q);
            }}
            data-testid="meal-preset-mixed"
          >
            Saturday dinner for 4, Ada has a nut allergy, Can is vegan
          </button>
          <button
            type="button"
            className={
              selectedPreset === "Quick 20-minute weeknight dinner for 2"
                ? "aisle-q-row is-selected"
                : "aisle-q-row"
            }
            onClick={() => {
              const q = "Quick 20-minute weeknight dinner for 2";
              setSelectedPreset(q);
              void runPlan(q);
            }}
            data-testid="meal-preset-quick"
          >
            Quick 20-minute weeknight dinner for 2
          </button>
        </div>

        <details className="aisle-details-disclosure">
          <summary className="aisle-details-summary">
            <span>
              Options · {[guests, timeChip, budgetChip, cuisineChip].filter(Boolean).join(" · ")}
            </span>
            <ChevronRight size={18} className="aisle-details-chevron" aria-hidden />
          </summary>
          <div className="aisle-meal-chips-grid" data-testid="meal-filter-chips" style={{ paddingTop: 12 }}>
            <div className="aisle-meal-chip-group">
              <span className="aisle-meal-chip-group__label">Guests</span>
              {GUEST_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={guests === c ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => applyChipPrompt(c, "guests")}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="aisle-meal-chip-group">
              <span className="aisle-meal-chip-group__label">Time</span>
              {TIME_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={timeChip === c ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => applyChipPrompt(c, "time")}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="aisle-meal-chip-group">
              <span className="aisle-meal-chip-group__label">Budget</span>
              {BUDGET_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={budgetChip === c ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => applyChipPrompt(c, "budget")}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="aisle-meal-chip-group">
              <span className="aisle-meal-chip-group__label">Cuisine</span>
              {CUISINE_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={cuisineChip === c ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => applyChipPrompt(c, "cuisine")}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </details>
      </div>

      {swapBanner && (
        <div className="aisle-plan-swap-banner" role="status" data-testid="plan-swap-banner">
          <span>{swapBanner.text}</span>
          {swapBanner.canUndo && onUndoSwap && (
            <button
              type="button"
              className="aisle-btn-ghost"
              onClick={onUndoSwap}
              data-testid="plan-swap-undo-btn"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {(streaming || program) && (
        <div className="aisle-meal-result">
          <section
            className="aisle-answer-screen"
            aria-live="polite"
            data-testid="meal-answer-screen"
            data-answer-tone={answerTheme(program).tone}
          >
            <div className="aisle-answer-screen__head">
              <span className="aisle-answer-screen__q">{t(lang, "mealTitle")}</span>
            </div>
            <div className="aisle-answer-screen__body">
              {streaming && !program.trim() ? (
                <div className="aisle-skeleton" aria-label="Planning meal">
                  <div className="aisle-skeleton__bar is-lg" />
                  <div className="aisle-skeleton__bar is-md" />
                </div>
              ) : (
                <AisleRuntimeProvider value={runtimeValue}>
                  <Renderer
                    response={program || null}
                    library={library}
                    isStreaming={streaming}
                    onParseResult={setParseResult}
                    toolProvider={toolProvider}
                  />
                </AisleRuntimeProvider>
              )}
            </div>
            <div className="aisle-answer-screen__foot">
              <OpenUiStatusBar
                isStreaming={streaming}
                statementCount={parseResult?.meta.statementCount ?? 0}
                answerSource={answerSource}
                sourceNote={sourceNote}
                elapsedSec={elapsedSec}
                modelName={modelName}
                open={openUiOpen}
                onToggle={() => setOpenUiOpen((v) => !v)}
              />
            </div>
          </section>

          {program && (
            <OpenUiCodeBox program={program} isStreaming={streaming} open={openUiOpen} />
          )}
        </div>
      )}

      {!streaming && !program && activeMeal && activeMeal.dishes.length > 0 && (
        <div className="aisle-active-meal-bar" data-testid="active-meal-summary">
          <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 4 }}>
            Active plan: {activeMeal.title}
          </div>
          <div className="aisle-active-meal-bar__dishes">
            {activeMeal.dishes.map((dish, idx) => {
              const tickedCount = dish.ingredients.filter((i) => i.ticked).length;
              return (
                <div key={`${dish.name}-${idx}`} className="aisle-active-meal-chip">
                  <div>
                    <strong>{dish.name}</strong>
                    {dish.ingredients.length > 0 && (
                      <span className="aisle-muted" style={{ marginLeft: 8 }}>
                        {tickedCount}/{dish.ingredients.length} ticked
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="aisle-btn-secondary"
                    onClick={() => onStartCookMode(dish.name, dish.servings, dish.steps)}
                    data-testid={`active-meal-cook-${idx}`}
                  >
                    <ChefHat size={14} aria-hidden />
                    <span>{t(lang, "mealStartCooking")}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
