import React, { useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import type { ParseResult } from "@openuidev/lang-core";
import { AlertTriangle } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { answerTheme } from "../lib/answer-theme";
import type { AskFallbackKind } from "../lib/ask-client";
import { MAX_VISIBLE_STACK, type PrintedLabel } from "../lib/label-stack";
import { library } from "../lib/library";
import { isPersonConfigured, personDisplayName, type HouseholdProfile } from "../lib/profile";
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
  profile,
  viewPersonId,
  onViewPerson,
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
  profile?: HouseholdProfile;
  viewPersonId?: string | null;
  onViewPerson?: (personId: string | null) => void;
}) {
  const swipeStartX = useRef<number | null>(null);
  const [slidePhase, setSlidePhase] = useState(false);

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
  const configuredPeople = (profile?.people ?? []).filter(isPersonConfigured);
  const inPersonView =
    Boolean(onViewPerson) &&
    (Boolean(viewPersonId) || frontItem.question === "Everyone" || /'s view$|^Your view$/.test(frontItem.question));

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
      {items.length > 1 && (
        <div className="aisle-answer-dots" role="tablist" aria-label="Answer history" data-testid="answer-dots">
          {items.slice(0, MAX_VISIBLE_STACK).map((it, idx) => (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={it.id === frontItem.id}
              aria-label={it.question}
              title={it.question}
              className={it.id === frontItem.id ? "aisle-answer-dot is-active" : "aisle-answer-dot"}
              onClick={() => bringForward(it.id)}
              data-testid={`stack-tab-${idx}`}
            />
          ))}
        </div>
      )}

      {inPersonView && configuredPeople.length > 0 && (
        <div className="aisle-person-switcher" role="group" aria-label="Switch person view">
          <button
            type="button"
            className={!viewPersonId ? "aisle-person-pill is-active" : "aisle-person-pill"}
            onClick={() => onViewPerson?.(null)}
            data-testid="person-chip-everyone"
          >
            Everyone
          </button>
          {configuredPeople.map((person) => (
            <button
              key={person.id}
              type="button"
              className={viewPersonId === person.id ? "aisle-person-pill is-active" : "aisle-person-pill"}
              onClick={() => onViewPerson?.(person.id)}
              data-testid={`person-chip-${person.id}`}
            >
              {personDisplayName(person)}
            </button>
          ))}
        </div>
      )}

      <div
        key={frontItem.id}
        className={`aisle-label-stack__front aisle-answer-parts${slidePhase ? " is-sliding" : ""}`}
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
                    style={{ margin: "0 4px" }}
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
  );
}
