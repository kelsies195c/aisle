import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";

type TokenKind = "ident" | "state" | "comp" | "str" | "num" | "punct" | "plain";

interface Token {
  kind: TokenKind;
  text: string;
}

const TOKEN_RE =
  /("(?:\\.|[^"\\])*"|\$[A-Za-z_]\w*|@[A-Za-z_]\w*|\b(?:Stack|Card|Verdict|IngredientText|NutrientCompare|CompareRow|FilterChips|ProductList|AdditiveCard|PricePer100g|Text|Tag|Button|Query|Mutation|Action)\b|-?\d+(?:\.\d+)?|\b[a-z_][A-Za-z0-9_]*\b|[=(),[\]{}:])/g;

export function tokenizeOpenUiLine(line: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      tokens.push({ kind: "plain", text: line.slice(last, idx) });
    }
    const text = m[0];
    let kind: TokenKind = "plain";
    if (text.startsWith('"')) kind = "str";
    else if (text.startsWith("$")) kind = "state";
    else if (text.startsWith("@") || /^[A-Z]/.test(text)) kind = "comp";
    else if (/^-?\d/.test(text)) kind = "num";
    else if (/^[=(),[\]{}:]$/.test(text)) kind = "punct";
    else kind = "ident";
    tokens.push({ kind, text });
    last = idx + text.length;
  }
  if (last < line.length) {
    tokens.push({ kind: "plain", text: line.slice(last) });
  }
  return tokens;
}

function formatModelShort(model?: string | null): string {
  const clean = (model ?? "").trim().replace(/-instruct$/i, "");
  return clean || "qwen3-next-80b";
}

export function OpenUiStatusBar({
  isStreaming,
  statementCount,
  answerSource,
  sourceNote,
  elapsedSec,
  modelName,
  open,
  onToggle,
}: {
  isStreaming: boolean;
  statementCount: number;
  answerSource: "live" | "recorded" | null;
  sourceNote: string | null;
  elapsedSec?: number | null;
  modelName?: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const secStr = typeof elapsedSec === "number" ? elapsedSec.toFixed(1) : "0.0";
  const compWord = statementCount === 1 ? "component" : "components";

  return (
    <div className="aisle-openui-bar" data-testid="openui-status-bar">
      <div className="aisle-openui-bar__left">
        {isStreaming ? (
          <span className="aisle-openui-building" data-testid="building-screen-label">
            <span>
              Building live with OpenUI, <span data-testid="openui-component-count">{statementCount}</span>{" "}
              {compWord} so far
            </span>
          </span>
        ) : answerSource === "live" ? (
          <span
            className="aisle-source-badge is-live"
            data-testid="live-badge"
            title={`Built in ${secStr} s by ${formatModelShort(modelName)}`}
          >
            <span>
              Built live by OpenUI, <span data-testid="openui-component-count">{statementCount}</span>{" "}
              {compWord}
            </span>
          </span>
        ) : answerSource === "recorded" ? (
          <span
            className="aisle-source-badge is-recorded"
            data-testid="recorded-badge"
            title={sourceNote ?? `Demo answer in ${secStr} s`}
          >
            <span>
              Built live by OpenUI, <span data-testid="openui-component-count">{statementCount}</span>{" "}
              {compWord}
            </span>
          </span>
        ) : (
          <span className="aisle-openui-building">
            <span>
              Built live by OpenUI, <span data-testid="openui-component-count">{statementCount}</span>{" "}
              {compWord}
            </span>
          </span>
        )}
      </div>

      <button
        type="button"
        className={open ? "aisle-openui-toggle is-open" : "aisle-openui-toggle"}
        aria-expanded={open}
        onClick={onToggle}
        data-testid="view-openui-toggle"
      >
        <span>{open ? "Hide OpenUI" : "View OpenUI"}</span>
      </button>
    </div>
  );
}

export function OpenUiCodeBox({
  program,
  isStreaming,
  open,
}: {
  program: string;
  isStreaming: boolean;
  open: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => {
    const raw = program.replace(/\r\n/g, "\n");
    return raw ? raw.split("\n") : [];
  }, [program]);

  const handleCopy = async () => {
    if (!program) return;
    try {
      await navigator.clipboard?.writeText(program);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className={open ? "aisle-openui-drawer is-open" : "aisle-openui-drawer"}
      data-testid="openui-source-panel"
      aria-hidden={!open}
    >
      <div className="aisle-openui-codebox">
        <div className="aisle-openui-codebox__head">
          <span>
            openui-lang, {lines.length} {lines.length === 1 ? "line" : "lines"}
            {isStreaming ? ", streaming" : ""}
          </span>
          <button
            type="button"
            className="aisle-openui-copy"
            onClick={() => void handleCopy()}
            disabled={!program}
          >
            {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
        <pre className="aisle-openui-code">
          <code>
            {lines.length === 0 ? (
              <span className="tok-plain">Waiting for OpenUI Lang stream...</span>
            ) : (
              lines.map((line, i) => (
                <span key={i} className="aisle-openui-line">
                  <span className="aisle-openui-ln" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="aisle-openui-src">
                    {tokenizeOpenUiLine(line).map((tok, j) => (
                      <span key={j} className={`tok-${tok.kind}`}>
                        {tok.text}
                      </span>
                    ))}
                  </span>
                </span>
              ))
            )}
          </code>
        </pre>
      </div>
    </div>
  );
}

export function OpenUiSourcePanel({
  program,
  isStreaming,
  statementCount,
  answerSource,
  sourceNote,
  elapsedSec,
  modelName,
  open,
  onToggle,
}: {
  program: string;
  isStreaming: boolean;
  statementCount: number;
  answerSource: "live" | "recorded" | null;
  sourceNote: string | null;
  elapsedSec?: number | null;
  modelName?: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="aisle-openui-wrap">
      <OpenUiStatusBar
        isStreaming={isStreaming}
        statementCount={statementCount}
        answerSource={answerSource}
        sourceNote={sourceNote}
        elapsedSec={elapsedSec}
        modelName={modelName}
        open={open}
        onToggle={onToggle}
      />
      <OpenUiCodeBox program={program} isStreaming={isStreaming} open={open} />
    </div>
  );
}
