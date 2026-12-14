import { useMemo, useState } from "react";
import { Renderer, type ParseResult } from "@openuidev/react-lang";
import { ArrowLeft, BarChart3, Loader2, Sparkles } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { answerTheme } from "../lib/answer-theme";
import { askAisle } from "../lib/ask-client";
import type { HistoryEntry } from "../lib/history";
import { t, type SupportedLang } from "../lib/i18n";
import { library } from "../lib/library";
import { trimProfileForModel, type HouseholdProfile } from "../lib/profile";
import type { ShoppingListItem } from "../lib/shopping-list";
import { computeWeeklyStats } from "../lib/weekly-report";
import { OpenUiCodeBox, OpenUiStatusBar } from "./openui/OpenUiSourcePanel";

const NS_GRADES: Array<{ key: "a" | "b" | "c" | "d" | "e"; label: string; colorVar: string }> = [
  { key: "a", label: "A", colorVar: "var(--ns-a)" },
  { key: "b", label: "B", colorVar: "var(--ns-b)" },
  { key: "c", label: "C", colorVar: "var(--ns-c)" },
  { key: "d", label: "D", colorVar: "var(--ns-d)" },
  { key: "e", label: "E", colorVar: "var(--ns-e)" },
];

export function WeeklyReportScreen({
  lang,
  history,
  shoppingList,
  profile,
  liveEnabled,
  modelName,
  runtimeValue,
  toolProvider,
  onQuotaLeft,
  onBack,
}: {
  lang: SupportedLang;
  history: HistoryEntry[];
  shoppingList: ShoppingListItem[];
  profile: HouseholdProfile;
  liveEnabled: boolean;
  modelName?: string;
  runtimeValue: AisleRuntimeValue;
  toolProvider: Record<string, (args: Record<string, unknown>) => Promise<unknown>>;
  onQuotaLeft: (left: number) => void;
  onBack: () => void;
}) {
  const stats = useMemo(
    () => computeWeeklyStats(history, shoppingList),
    [history, shoppingList],
  );

  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [ideasProgram, setIdeasProgram] = useState("");
  const [ideasSource, setIdeasSource] = useState<"live" | "recorded" | null>(null);
  const [ideasNote, setIdeasNote] = useState<string | null>(null);
  const [ideasElapsed, setIdeasElapsed] = useState<number | null>(null);
  const [ideasParseResult, setIdeasParseResult] = useState<ParseResult | null>(null);
  const [openUiOpen, setOpenUiOpen] = useState(false);

  const totalRatedNs = NS_GRADES.reduce((sum, g) => sum + stats.nutriScoreCounts[g.key], 0);

  const handleGetIdeas = async () => {
    if (stats.topItemsForSwaps.length === 0 || loadingIdeas) return;
    setLoadingIdeas(true);
    setIdeasProgram("");
    setIdeasSource(null);
    setIdeasNote(null);
    setIdeasElapsed(null);
    const started = performance.now();

    const res = await askAisle({
      question:
        "Suggest 3 factual swaps from these weekly scanned products using SwapIdea cards. Report only declared label facts (sugar, Nutri-Score, NOVA), never health or dietary advice.",
      products: stats.topItemsForSwaps,
      profile: trimProfileForModel(profile),
      lang,
      mode: "weekly",
      liveEnabled,
      onPartial: (p) => setIdeasProgram(p),
      onQuotaLeft,
    });

    setIdeasElapsed(Math.max(0.1, (performance.now() - started) / 1000));
    setLoadingIdeas(false);
    setIdeasSource(res.source);
    setIdeasNote(res.reason ?? null);
  };

  const weeklyRuntime: AisleRuntimeValue = {
    ...runtimeValue,
    products: stats.topItemsForSwaps,
  };

  return (
    <section
      className="aisle-weekly-screen"
      aria-label={t(lang, "weekTitle")}
      data-testid="weekly-report-screen"
    >
      <div className="aisle-list-toolbar">
        <button type="button" className="aisle-btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden />
          <span>{t(lang, "backHome")}</span>
        </button>

        <span className="aisle-zero-calls" data-testid="weekly-zero-calls">
          0 model calls for stats
        </span>
      </div>

      <div className="aisle-weekly-card">
        <div className="aisle-weekly-card__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BarChart3 size={22} aria-hidden />
            <h2 className="aisle-weekly-card__title">{t(lang, "weekTitle")}</h2>
          </div>
          <p className="aisle-muted" style={{ margin: "4px 0 0" }}>
            {t(lang, "weekSubtitle")}
          </p>
        </div>

        <div className="aisle-weekly-metrics">
          <div className="aisle-weekly-metric" data-testid="weekly-metric-scanned">
            <span className="aisle-weekly-metric__val">{stats.itemsScanned}</span>
            <span className="aisle-weekly-metric__lbl">{t(lang, "weekItemsScanned")}</span>
          </div>

          <div className="aisle-weekly-metric" data-testid="weekly-metric-sugar">
            <span className="aisle-weekly-metric__val">
              {stats.avgSugarPer100g != null ? `${stats.avgSugarPer100g} g` : "—"}
            </span>
            <span className="aisle-weekly-metric__lbl">{t(lang, "weekAvgSugar")}</span>
          </div>

          <div className="aisle-weekly-metric" data-testid="weekly-metric-nova4">
            <span className="aisle-weekly-metric__val">
              {stats.nova4SharePct != null ? `${stats.nova4SharePct}%` : "—"}
            </span>
            <span className="aisle-weekly-metric__lbl">
              {t(lang, "weekNova4Share")}
              {stats.novaTotalCount > 0 ? ` (${stats.nova4Count}/${stats.novaTotalCount})` : ""}
            </span>
          </div>
        </div>

        <div className="aisle-weekly-dist" data-testid="weekly-nutriscore-chart">
          <div className="aisle-section-head">{t(lang, "weekNutriDist")}</div>
          {totalRatedNs === 0 ? (
            <p className="aisle-muted" style={{ margin: 0 }}>
              {t(lang, "weekNoData")}
            </p>
          ) : (
            <>
              <div className="aisle-ns-band-chart" role="img" aria-label={t(lang, "weekNutriDist")}>
                {NS_GRADES.map((g) => {
                  const count = stats.nutriScoreCounts[g.key];
                  if (count === 0) return null;
                  const pct = (count / totalRatedNs) * 100;
                  return (
                    <div
                      key={g.key}
                      className="aisle-ns-band-chart__seg"
                      style={{
                        width: `${pct}%`,
                        background: g.colorVar,
                        color: g.key === "c" ? "#000000" : "#ffffff",
                      }}
                      title={`Nutri-Score ${g.label}: ${count}`}
                    >
                      <span>
                        {g.label} ({count})
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="aisle-ns-legend">
                {NS_GRADES.map((g) => (
                  <div key={g.key} className="aisle-ns-legend__item">
                    <span
                      className="aisle-ns-legend__swatch"
                      style={{ background: g.colorVar }}
                      aria-hidden
                    />
                    <strong>{g.label}:</strong>
                    <span>{stats.nutriScoreCounts[g.key]}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="aisle-weekly-ideas-bar">
          <div>
            <strong>3 factual swaps</strong>
            <p className="aisle-muted" style={{ margin: "2px 0 0" }}>
              {t(lang, "weekIdeasHint")}
            </p>
          </div>
          <button
            type="button"
            className="aisle-btn-primary"
            disabled={stats.topItemsForSwaps.length === 0 || loadingIdeas}
            onClick={() => void handleGetIdeas()}
            data-testid="weekly-ideas-btn"
          >
            {loadingIdeas ? <Loader2 size={16} className="aisle-spin" /> : <Sparkles size={16} aria-hidden />}
            <span>{t(lang, "weekIdeasBtn")}</span>
          </button>
        </div>
      </div>

      {(loadingIdeas || ideasProgram) && (
        <>
          <section
            className="aisle-answer-screen"
            aria-live="polite"
            data-testid="weekly-ideas-screen"
            data-answer-tone={answerTheme(ideasProgram).tone}
          >
            <div className="aisle-answer-screen__head">
              <span className="aisle-answer-screen__q">Label-based swap ideas</span>
            </div>
            <div className="aisle-answer-screen__body">
              {loadingIdeas && !ideasProgram.trim() ? (
                <div className="aisle-skeleton" aria-label="Loading swap ideas">
                  <div className="aisle-skeleton__bar is-lg" />
                  <div className="aisle-skeleton__bar is-md" />
                </div>
              ) : (
                <AisleRuntimeProvider value={weeklyRuntime}>
                  <Renderer
                    response={ideasProgram || null}
                    library={library}
                    isStreaming={loadingIdeas}
                    onParseResult={setIdeasParseResult}
                    toolProvider={toolProvider}
                  />
                </AisleRuntimeProvider>
              )}
            </div>
            <div className="aisle-answer-screen__foot">
              <OpenUiStatusBar
                isStreaming={loadingIdeas}
                statementCount={ideasParseResult?.meta.statementCount ?? 0}
                answerSource={ideasSource}
                sourceNote={ideasNote}
                elapsedSec={ideasElapsed}
                modelName={modelName}
                open={openUiOpen}
                onToggle={() => setOpenUiOpen((v) => !v)}
              />
            </div>
          </section>
          {ideasProgram && (
            <OpenUiCodeBox program={ideasProgram} isStreaming={loadingIdeas} open={openUiOpen} />
          )}
        </>
      )}
    </section>
  );
}
