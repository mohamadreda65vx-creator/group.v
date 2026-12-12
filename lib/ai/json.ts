/**
 * Pull the first JSON object/array out of a model reply and parse it — tolerating the mistakes LLMs actually make:
 * ```json fences, prose around the JSON, trailing commas, raw line breaks inside strings, and replies cut off
 * mid-way (long outputs). Truncated arrays keep every complete element instead of failing the whole task.
 */
export function extractJson<T = unknown>(text: string): T {
  const cleaned = text.replace(/```json|```/gi, "").replace(/^\uFEFF/, "").trim();
  const direct = tryParse(cleaned);
  if (direct.ok) return direct.value as T;

  const start = cleaned.search(/[\[{]/);
  if (start === -1) throw new Error("Model did not return JSON.");
  const candidate = cleaned.slice(start);

  // 1) the balanced top-level value, if the reply closed it properly
  const end = findBalancedEnd(candidate);
  if (end !== -1) {
    const r = tryParse(candidate.slice(0, end + 1));
    if (r.ok) return r.value as T;
  }

  // 2) repair the whole tail (trailing commas, cut-off reply)
  const repaired = tryParse(repair(candidate));
  if (repaired.ok) return repaired.value as T;

  // 3) last resort: cut back to earlier closing brackets until what remains parses
  const closers: number[] = [];
  for (let i = 0; i < candidate.length; i += 1) if (candidate[i] === "}" || candidate[i] === "]") closers.push(i);
  for (let k = closers.length - 1, tries = 0; k >= 0 && tries < 80; k -= 1, tries += 1) {
    const r = tryParse(repair(candidate.slice(0, closers[k] + 1)));
    if (r.ok) return r.value as T;
  }
  throw new Error(`Model returned JSON that could not be repaired (${repaired.error}).`);
}

function tryParse(s: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(s) };
  } catch (e) {
    try {
      return { ok: true, value: JSON.parse(repair(s)) };
    } catch {
      return { ok: false, error: e instanceof Error ? e.message : "parse error" };
    }
  }
}

function findBalancedEnd(s: string): number {
  const open = s[0];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Strip trailing commas, escape raw newlines in strings, and close anything left open. Never touches string contents otherwise. */
function repair(src: string): string {
  let out = "";
  let inStr = false;
  let esc = false;
  const stack: string[] = [];
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inStr) {
      if (esc) { esc = false; out += ch; }
      else if (ch === "\\") { esc = true; out += ch; }
      else if (ch === '"') { inStr = false; out += ch; }
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "";
      else if (ch === "\t") out += "\\t";
      else out += ch;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; continue; }
    if (ch === "{" || ch === "[") { stack.push(ch); out += ch; continue; }
    if (ch === "}" || ch === "]") {
      out = out.replace(/,\s*$/, "");
      stack.pop();
      out += ch;
      if (stack.length === 0) break; // ignore anything after the top-level value closes
      continue;
    }
    out += ch;
  }
  if (stack.length === 0) return out;
  // The reply was cut off: close the open string, drop a dangling key / comma, then close the brackets.
  if (inStr) out += '"';
  out = out.replace(/,\s*$/, "").replace(/,?\s*"(?:[^"\\]|\\.)*"\s*:\s*$/, "").replace(/,\s*$/, "");
  while (stack.length) {
    out = out.replace(/,\s*$/, "");
    out += stack.pop() === "{" ? "}" : "]";
  }
  return out;
}
