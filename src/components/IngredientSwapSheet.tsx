import { useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { askAisle } from "../lib/ask-client";
import type { HistoryEntry } from "../lib/history";
import type { SupportedLang } from "../lib/i18n";
import { library } from "../lib/library";
import { trimProfileForModel, type HouseholdPerson, type HouseholdProfile } from "../lib/profile";
import type { AddToListInput, ShoppingListItem } from "../lib/shopping-list";
import {
  lookupSubstitutes,
  prepareSubstituteOptions,
  type EnrichedSubstitute,
  type SubstituteSpec,
} from "../lib/substitutes";
import { SubstituteOptionCardList } from "./openui/AisleComponents";

export function IngredientSwapSheet({
  open,
  ingredientName,
  quantityText,
  dishName,
  currentStepText,
  remainingSteps = [],
  eaters,
  profile,
  history,
  shoppingList,
  lang,
  liveEnabled,
  theme,
  initialExpanded = false,
  isMiseChecked,
  onToggleMiseChecked,
  onApplySwap,
  onAddToList,
  isInShoppingList,
  onQuotaLeft,
  onCountModelCall,
  onClose,
}: {
  open: boolean;
  ingredientName: string;
  quantityText?: string;
  dishName: string;
  currentStepText?: string;
  remainingSteps?: string[];
  eaters: HouseholdPerson[];
  profile: HouseholdProfile;
  history: HistoryEntry[];
  shoppingList: ShoppingListItem[];
  lang: SupportedLang;
  liveEnabled: boolean;
  theme?: "light" | "dark";
  initialExpanded?: boolean;
  isMiseChecked?: boolean;
  onToggleMiseChecked?: () => void;
  onApplySwap: (option: SubstituteSpec, aliases?: string[]) => Promise<void> | void;
  onAddToList: (input: AddToListInput) => void;
  isInShoppingList: (codeOrName: string) => boolean;
  onQuotaLeft?: (left: number) => void;
  onCountModelCall?: () => void;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [applying, setApplying] = useState(false);
  const [modelProgram, setModelProgram] = useState("");
  const [modelSourceNote, setModelSourceNote] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const tableHit = useMemo(() => lookupSubstitutes(ingredientName), [ingredientName]);
  const instantOptions = useMemo<EnrichedSubstitute[]>(() => {
    if (!tableHit) return [];
    return prepareSubstituteOptions(tableHit.substitutes, {
      eaters,
      history,
      shoppingList,
    });
  }, [tableHit, eaters, history, shoppingList]);

  useEffect(() => {
    setExpanded(initialExpanded);
    setLoadingIdeas(false);
    setApplying(false);
    setModelProgram("");
    setModelSourceNote(null);
    abortRef.current?.abort();
    if (open && initialExpanded && !tableHit) {
      void requestModelIdeas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ingredientName, quantityText, initialExpanded]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (!open) return null;

  const requestModelIdeas = async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoadingIdeas(true);
    setModelProgram("");
    setModelSourceNote(null);

    const qtyPrefix = quantityText ? `${quantityText} ` : "";
    const question = `Substitutes for ${qtyPrefix}${ingredientName} in ${dishName}`.slice(0, 400);

    const res = await askAisle({
      question,
      products: [],
      profile: trimProfileForModel(profile),
      lang,
      mode: "substitute",
      cookContext: {
        dish: dishName,
        ingredient: ingredientName,
        quantity: quantityText || "",
        step: currentStepText || "",
        remainingSteps: remainingSteps.slice(0, 8),
      },
      liveEnabled,
      signal: ctrl.signal,
      onPartial: (p) => setModelProgram(p),
      onQuotaLeft,
    });

    if (ctrl.signal.aborted) return;
    if (res.source === "live") {
      onCountModelCall?.();
      setModelSourceNote("Suggested by model");
    } else {
      setModelSourceNote(res.reason || "Offline substitute suggestions");
    }
    setModelProgram(res.program);
    setLoadingIdeas(false);
  };

  const handleOpenMissing = () => {
    setExpanded(true);
    if (!tableHit) {
      void requestModelIdeas();
    }
  };

  const handleSelectOption = async (opt: SubstituteSpec) => {
    if (applying) return;
    setApplying(true);
    try {
      await onApplySwap(opt, tableHit?.entry.aliases);
    } finally {
      setApplying(false);
    }
  };

  const runtimeValue: AisleRuntimeValue = {
    lang,
    liveEnabled,
    profile,
    history,
    shoppingList,
    substituteEaters: eaters,
    filterRefetchCount: 0,
    filterUsed: false,
    markFilterUsed: () => {},
    onAddToList,
    isInShoppingList,
    onSelectSubstitute: (_ing, opt) => {
      void handleSelectOption(opt);
    },
  };

  return (
    <div
      className={`aisle-bottom-sheet-backdrop${theme === "dark" ? " is-dark" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Ingredient options for ${ingredientName}`}
      data-testid="ingredient-swap-sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget && !applying) onClose();
      }}
    >
      <div className="aisle-bottom-sheet">
        <div className="aisle-bottom-sheet__grab" aria-hidden="true" />
        <header className="aisle-bottom-sheet__head">
          <div className="aisle-bottom-sheet__title-wrap">
            <h3 className="aisle-bottom-sheet__title" data-testid="swap-sheet-ingredient">
              {ingredientName}
            </h3>
            {quantityText && (
              <span className="aisle-bottom-sheet__qty" data-testid="swap-sheet-qty">
                {quantityText}
              </span>
            )}
          </div>
          <button
            type="button"
            className="aisle-icon-btn"
            onClick={onClose}
            disabled={applying}
            aria-label="Close ingredient sheet"
            data-testid="swap-sheet-close"
          >
            <X size={18} />
          </button>
        </header>

        {!expanded ? (
          <div className="aisle-bottom-sheet__intro">
            <button
              type="button"
              className="aisle-btn-primary aisle-bottom-sheet__primary"
              onClick={handleOpenMissing}
              data-testid="swap-sheet-missing-btn"
            >
              I don&apos;t have this
            </button>
            {onToggleMiseChecked && (
              <button
                type="button"
                className="aisle-btn-secondary aisle-bottom-sheet__secondary"
                onClick={() => {
                  onToggleMiseChecked();
                  onClose();
                }}
                data-testid="swap-sheet-ready-btn"
              >
                <Check size={16} aria-hidden />
                <span>{isMiseChecked ? "Unmark ready" : "Mark ready"}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="aisle-bottom-sheet__body">
            {tableHit && instantOptions.length > 0 && (
              <div className="aisle-bottom-sheet__section">
                <div className="aisle-bottom-sheet__section-head">
                  <span>Swap with</span>
                  <span className="aisle-zero-calls" data-testid="swap-instant-badge">
                    0 model calls
                  </span>
                </div>
                <SubstituteOptionCardList
                  options={instantOptions}
                  busy={applying}
                  onUse={(opt) => void handleSelectOption(opt)}
                  onAddToList={(opt) =>
                    onAddToList({
                      name: opt.name,
                      quantity: quantityText || "",
                      category: "foods",
                      dishName,
                    })
                  }
                  isInList={isInShoppingList}
                />
              </div>
            )}

            {applying && (
              <div className="aisle-bottom-sheet__loading" data-testid="swap-applying-status">
                <Loader2 size={16} className="aisle-spin" aria-hidden />
                <span>Adapting recipe steps…</span>
              </div>
            )}

            {loadingIdeas && !modelProgram.trim() && (
              <div className="aisle-bottom-sheet__loading" data-testid="swap-ideas-loading">
                <Loader2 size={16} className="aisle-spin" aria-hidden />
                <span>Finding substitutes for {ingredientName}…</span>
              </div>
            )}

            {modelProgram.trim() && (
              <div className="aisle-bottom-sheet__section" data-testid="swap-model-results">
                {modelSourceNote && (
                  <div className="aisle-bottom-sheet__section-head">
                    <span>{tableHit ? "More ideas" : "Suggestions"}</span>
                    <span className="aisle-muted" style={{ fontSize: 12 }}>
                      {modelSourceNote}
                    </span>
                  </div>
                )}
                <AisleRuntimeProvider value={runtimeValue}>
                  <Renderer
                    response={modelProgram}
                    library={library}
                    isStreaming={loadingIdeas}
                  />
                </AisleRuntimeProvider>
              </div>
            )}

            {tableHit && !loadingIdeas && (
              <div className="aisle-bottom-sheet__more">
                <button
                  type="button"
                  className="aisle-btn-secondary"
                  disabled={applying}
                  onClick={() => void requestModelIdeas()}
                  data-testid="swap-sheet-more-ideas-btn"
                >
                  <Sparkles size={15} aria-hidden />
                  <span>More ideas</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
