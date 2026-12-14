/**
 * Splits an OpenUI Lang answer into sibling parts so that a Card (for example the
 * alternatives list) renders as its own colour block instead of nesting inside the
 * verdict block. Each part is a self-contained program holding only the statements
 * reachable from its root children.
 */

interface Statement {
  name: string;
  text: string;
}

function parseStatements(program: string): Statement[] {
  const out: Statement[] = [];
  for (const line of program.split(/\r?\n/)) {
    const m = line.match(/^\s*(\$?[A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (m) out.push({ name: m[1], text: line });
    else if (out.length > 0 && line.trim()) out[out.length - 1].text += `\n${line}`;
  }
  return out;
}

export function countStatements(program: string): number {
  return parseStatements(program).length;
}

/** Splits a "[a, b, c]" list on top-level commas (ignores commas inside brackets or strings). */
function splitTopLevel(inner: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inStr = false;
  let cur = "";
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inStr) {
      cur += ch;
      if (ch === "\\") cur += inner[++i] ?? "";
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      cur += ch;
    } else if (ch === "[" || ch === "(" || ch === "{") {
      depth++;
      cur += ch;
    } else if (ch === "]" || ch === ")" || ch === "}") {
      depth--;
      cur += ch;
    } else if (ch === "," && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function reachable(roots: string[], byName: Map<string, Statement>): Set<string> {
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const name = queue.pop()!;
    if (seen.has(name)) continue;
    const st = byName.get(name);
    if (!st) continue;
    seen.add(name);
    const body = st.text.slice(st.text.indexOf("=") + 1).replace(/"(?:[^"\\]|\\.)*"/g, '""');
    for (const other of byName.keys()) {
      if (seen.has(other)) continue;
      const esc = other.replace(/\$/g, "\\$");
      const re = other.startsWith("$") ? new RegExp(`${esc}(?![A-Za-z0-9_])`) : new RegExp(`(?<![A-Za-z0-9_$])${esc}(?![A-Za-z0-9_])`);
      if (re.test(body)) queue.push(other);
    }
  }
  return seen;
}

/**
 * Returns the programs to render as stacked, sibling colour blocks.
 * Answers without a root Stack of mixed parts come back unchanged as a single part.
 */
export function splitAnswerParts(program: string): string[] {
  const statements = parseStatements(program);
  const root = statements.find((s) => s.name === "root");
  const m = root?.text.match(/^\s*root\s*=\s*Stack\(\s*\[([\s\S]*)\]\s*(?:,[^\]]*)?\)\s*$/);
  if (!root || !m) return [program];

  const children = splitTopLevel(m[1]).filter((c) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(c));
  const byName = new Map(statements.map((s) => [s.name, s]));
  const isCard = (name: string) => /=\s*Card\(/.test(byName.get(name)?.text ?? "");
  const cards = children.filter(isCard);
  const others = children.filter((c) => !isCard(c));
  if (cards.length === 0 || children.length < 2) return [program];

  const groups: string[][] = [];
  if (others.length > 0) groups.push(others);
  for (const c of cards) groups.push([c]);

  return groups.map((group) => {
    const keep = reachable(group, byName);
    const lines = statements
      .filter((s) => s.name !== "root" && keep.has(s.name))
      .map((s) => s.text);
    // $vars that are referenced but only declared via "$x = ..." are kept through reachable().
    return [`root = Stack([${group.join(", ")}])`, ...lines].join("\n");
  });
}
