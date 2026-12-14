import React, { useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import type { ParseResult } from "@openuidev/lang-core";
import { AlertTriangle } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { answerTheme } from "../lib/answer-theme";
import type { AskFallbackKind } from "../lib/ask-client";
import { MAX_VISIBLE_STACK, type PrintedLabel } from "../lib/label-stack";
import { library } from "../lib/library";
import { countStatements, splitAnswerParts } from "../lib/program-parts";
import { OpenUiStatusBar } from "./openui/OpenUiSourcePanel";

export interface ActiveStreamState {
  id: string;
  question: string;
  program: string;
  isStreaming: boolean;
  answerSource: "live" | "recorded" | null;
  sourceNote: string | null;
  fallbackKind: AskFallbackKind | null;
  elapsedSec: number | null;
  instant?: string | null;
}

export function LabelStack({
  savedLabels,
  activeStream,
  selectedLabelId,
  onSelectLabel,
  modelName,
  statementCount,
  openUiOpen,
  onToggleOpenUi,
  runtimeValue,
  toolProvider,
  onParseResult,
  onPhotoFallback,
  stackRef,
}: {
  savedLabels: PrintedLabel[];
  activeStream: ActiveStreamState | null;
  selectedLabelId: string | null;
  onSelectLabel: (id: string) => void;
  modelName?: string;
  statementCount: number;
  openUiOpen: boolean;
  onToggleOpenUi: () => void;
  runtimeValue: AisleRuntimeValue;
  toolProvider: Record<string, (args: Record<string, unknown>) => Promise<unknown>>;
  onParseResult: (r: ParseResult | null) => void;
  onPhotoFallback: () => void;
  stackRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const swipeStartX = useRef<number | null>(null);
  const [slidePhase, setSlidePhase] = useState(false);

  // Merge active streaming label (if streaming or newly completed) with saved history
  const items: Array<{
    id: string;
    question: string;
    program: string;
    isStreaming: boolean;
    answerSource: "live" | "recorded" | null;
    sourceNote: string | null;
    fallbackKind: AskFallbackKind | null;
    elapsedSec: number | null;
    instant?: string | null;
  }> = [];

  if (activeStream) {
    items.push(activeStream);
  }
  for (const s of savedLabels) {
    if (
      activeStream &&
      (s.id === activeStream.id ||
        s.question.trim().toLowerCase() === activeStream.question.trim().toLowerCase())
    ) {
      continue;
    }
    items.push({
      id: s.id,
      question: s.question,
      program: s.program,
      isStreaming: false,
      answerSource: s.answerSource,
      sourceNote: s.sourceNote,
      fallbackKind: s.fallbackKind,
      elapsedSec: s.elapsedSec,
      instant: s.instant ?? null,
    });
  }

  if (items.length === 0) return null;

  const frontIdx = selectedLabelId
    ? Math.max(0, items.findIndex((x) => x.id === selectedLabelId))
    : 0;
  const frontItem = items[frontIdx] ?? items[0];
  const parts = splitAnswerParts(frontItem.program);

  // Order visible stack: front item first, then up to 3 behind it (max 4 visible total)
  const behindItems =
    parts.length > 1
      ? []
      : items.filter((_, idx) => idx !== frontIdx).slice(0, MAX_VISIBLE_STACK - 1);

  const bringForward = (id: string) => {
    setSlidePhase(true);
    onSelectLabel(id);
    setTimeout(() => setSlidePhase(false), 180);
  };

  const cycleNext = (dir: 1 | -1) => {
    if (items.length <= 1) return;
    const nextIdx = (frontIdx + dir + items.length) % items.length;
    bringForward(items[nextIdx].id);
  };

  return (
    <div
      ref={stackRef}
      className="aisle-label-stack-wrap"
      data-testid="label-stack"
      onPointerDown={(e) => {
        swipeStartX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (swipeStartX.current == null || items.length <= 1) return;
        const dx = e.clientX - swipeStartX.current;
        swipeStartX.current = null;
        if (Math.abs(dx) >= 48) {
          cycleNext(dx < 0 ? 1 : -1);
        }
      }}
    >
      <div className="aisle-label-stack-meta">
        <span className="aisle-label-stack-counter" data-testid="label-stack-counter">
          {items.length} {items.length === 1 ? "screen" : "screens"} for this product
        </span>
        {items.length > 1 && (
          <div className="aisle-label-stack-tabs" role="tablist" aria-label="Answer stack">
            {items.slice(0, MAX_VISIBLE_STACK).map((it, idx) => (
              <button
                key={it.id}
                type="button"
                role="tab"
                aria-selected={it.id === frontItem.id}
                className={it.id === frontItem.id ? "aisle-stack-tab is-active" : "aisle-stack-tab"}
                onClick={() => bringForward(it.id)}
                title={it.question}
                data-testid={`stack-tab-${idx}`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="aisle-label-stack"
        style={{
          paddingRight: behindItems.length * 6,
          paddingBottom: behindItems.length * 6,
        }}
      >
        {/* Behind answers, offset 6 px each, up to 3 behind the front answer */}
        {behindItems
          .map((item, idx) => ({ item, depth: idx + 1 }))
          .reverse()
          .map(({ item, depth }) => (
            <button
              key={item.id}
              type="button"
              className="aisle-answer-screen aisle-label-stack__back"
              style={{
                transform: `translate(${depth * 6}px, ${depth * 6}px)`,
                zIndex: MAX_VISIBLE_STACK - depth,
              }}
              onClick={() => bringForward(item.id)}
              aria-label={`Bring answer "${item.question}" forward`}
              data-testid={`stack-back-${depth}`}
            >
              <span className="aisle-answer-screen__q">{item.question}</span>
            </button>
          ))}

        {/* Active front answer: one sibling colour block per part */}
        <div
          key={frontItem.id}
          className={`aisle-label-stack__front aisle-answer-parts${slidePhase ? " is-sliding" : ""}`}
          style={{ zIndex: MAX_VISIBLE_STACK + 1 }}
        >
          {parts.map((partProgram, partIdx) => {
            const isFirst = partIdx === 0;
            const isLast = partIdx === parts.length - 1;
            const theme = answerTheme(partProgram);
            return (
              <section
                key={partIdx}
                className="aisle-answer-screen"
                aria-live="polite"
                data-testid={isFirst ? "answer-screen" : "answer-screen-part"}
                data-answer-tone={theme.tone}
              >
                {isFirst && (
                  <div className="aisle-answer-screen__head">
                    <span className="aisle-answer-screen__q">{frontItem.question}</span>
                    {frontItem.instant && (
                      <span
                        key={frontItem.id}
                        className="aisle-zero-calls is-pulsing aisle-instant-tag"
                        data-testid="instant-tag"
                      >
                        {frontItem.instant}
                      </span>
                    )}
                  </div>
                )}

                {isFirst &&
                  frontItem.answerSource === "recorded" &&
                  frontItem.fallbackKind &&
                  frontItem.fallbackKind !== "live_off" &&
                  frontItem.sourceNote && (
                    <div
                      className="aisle-notice-banner is-warning"
                      style={{ margin: "0 16px" }}
                      data-testid={`ask-fallback-${frontItem.fallbackKind}`}
                    >
                      <AlertTriangle size={16} aria-hidden />
                      <span style={{ flex: 1 }}>{frontItem.sourceNote}</span>
                      <button type="button" className="aisle-link-btn" onClick={onPhotoFallback}>
                        Photo label
                      </button>
                    </div>
                  )}

                <div className="aisle-answer-screen__body">
                  {frontItem.isStreaming && !frontItem.program.trim() ? (
                    <div className="aisle-skeleton" aria-label="Building answer screen">
                      <div className="aisle-skeleton__bar is-lg" />
                      <div className="aisle-skeleton__bar is-md" />
                      <div className="aisle-skeleton__bar is-sm" />
                    </div>
                  ) : (
                    <AisleRuntimeProvider value={runtimeValue}>
                      <Renderer
                        response={partProgram || null}
                        library={library}
                        isStreaming={frontItem.isStreaming}
                        onParseResult={isFirst ? onParseResult : undefined}
                        toolProvider={toolProvider}
                      />
                    </AisleRuntimeProvider>
                  )}
                </div>

                {isLast && (
                  <div className="aisle-answer-screen__foot">
                    <OpenUiStatusBar
                      isStreaming={frontItem.isStreaming}
                      statementCount={countStatements(frontItem.program) || statementCount}
                      answerSource={frontItem.answerSource}
                      sourceNote={frontItem.sourceNote}
                      elapsedSec={frontItem.elapsedSec}
                      modelName={modelName}
                      open={openUiOpen}
                      onToggle={onToggleOpenUi}
                    />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
