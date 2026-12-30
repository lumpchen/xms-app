import { useMemo, type CSSProperties, type Ref } from "react";

type Token = { text: string; cls?: "key" | "string" | "number" | "boolean" | "null" | "punct" | "invalid" };

const MAX_HIGHLIGHT_CHARS = 400_000;

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  const push = (text: string, cls?: Token["cls"]) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.cls === cls) last.text += text;
    else out.push({ text, cls });
  };
  const numberRe = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const wordRe = /[A-Za-z_][A-Za-z0-9_]*/y;
  const n = src.length;
  let i = 0;
  while (i < n) {
    const ch = src[i];
    if (ch === '"') {
      let j = i + 1;
      let closed = false;
      while (j < n) {
        const c = src[j];
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === '"') {
          j++;
          closed = true;
          break;
        }
        if (c === "\n" || c === "\r") break;
        j++;
      }
      let k = j;
      while (k < n && isWs(src[k])) k++;
      push(src.slice(i, j), closed && src[k] === ":" ? "key" : "string");
      i = j;
    } else if (ch === "-" || (ch >= "0" && ch <= "9")) {
      numberRe.lastIndex = i;
      const m = numberRe.exec(src);
      if (m) {
        push(m[0], "number");
        i += m[0].length;
      } else {
        push(ch, "invalid");
        i++;
      }
    } else if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z") || ch === "_") {
      wordRe.lastIndex = i;
      const m = wordRe.exec(src)!;
      const word = m[0];
      push(word, word === "true" || word === "false" ? "boolean" : word === "null" ? "null" : "invalid");
      i += word.length;
    } else if (isWs(ch)) {
      let j = i + 1;
      while (j < n && isWs(src[j])) j++;
      push(src.slice(i, j));
      i = j;
    } else if (ch === "{" || ch === "}" || ch === "[" || ch === "]" || ch === ":" || ch === ",") {
      push(ch, "punct");
      i++;
    } else {
      push(ch, "invalid");
      i++;
    }
  }
  return out;
}

function isWs(c: string): boolean {
  return c === " " || c === "\n" || c === "\r" || c === "\t" || c === "\uFEFF";
}

interface Props {
  text: string;
  className?: string;
  hostRef?: Ref<HTMLPreElement>;
  onClick?: () => void;
  title?: string;
  style?: CSSProperties;
}

/** Read-only JSON text with syntax highlighting; the text content is kept verbatim so find matches it. */
export function JsonView({ text, className, hostRef, onClick, title, style }: Props) {
  const content = useMemo(() => {
    if (text.length > MAX_HIGHLIGHT_CHARS) return text;
    return tokenize(text).map((tk, i) => (tk.cls ? <span key={i} className={`json-${tk.cls}`}>{tk.text}</span> : tk.text));
  }, [text]);
  return (
    <pre
      ref={hostRef}
      className={"text-preview json-preview" + (className ? " " + className : "")}
      onClick={onClick}
      title={title}
      style={style}
    >
      {content}
    </pre>
  );
}
