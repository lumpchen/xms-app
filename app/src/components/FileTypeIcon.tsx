/** A file-type icon for documents without a thumbnail (page shape with the type's colour and mark). */

type Kind =
  | "md"
  | "json"
  | "text"
  | "csv"
  | "doc"
  | "xls"
  | "ppt"
  | "odt"
  | "ods"
  | "odp"
  | "pdf"
  | "image"
  | "code"
  | "generic";

const SETS: Record<string, Kind> = {};
function set(kind: Kind, ...exts: string[]) {
  for (const e of exts) SETS[e] = kind;
}
set("md", "md", "markdown", "mdown", "mkd");
set("json", "json", "jsonc", "json5");
set("text", "txt", "log", "text", "rtf");
set("csv", "csv", "tsv");
set("doc", "doc", "docx");
set("xls", "xls", "xlsx", "xlsm");
set("ppt", "ppt", "pptx");
set("odt", "odt");
set("ods", "ods");
set("odp", "odp");
set("pdf", "pdf");
set("image", "png", "jpg", "jpeg", "bmp", "webp", "gif", "tif", "tiff", "svg", "heic");
set("code", "html", "htm", "xml", "yaml", "yml", "toml", "ini", "css", "js", "ts", "tsx", "jsx", "py", "rs", "java", "c", "cpp", "h", "sh", "sql");

const COLOR: Record<Kind, string> = {
  md: "#4a7fe0",
  json: "#d98e2e",
  text: "#7d899c",
  csv: "#2fa684",
  doc: "#496fae",
  xls: "#418d67",
  ppt: "#d96a4d",
  odt: "#359fc0",
  ods: "#45b06c",
  odp: "#d96a4d",
  pdf: "#df5151",
  image: "#34a69b",
  code: "#8f6ce0",
  generic: "#9ea6b3",
};

function Glyph({ kind }: { kind: Kind }) {
  const line = { fill: "none", stroke: "#fff", strokeWidth: 3.1, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "md":
      return (
        <>
          <path {...line} d="M18 44V29l7.5 9 7.5-9v15" />
          <path {...line} d="M42 29v14m-4.5-4.5L42 43l4.5-4.5" />
        </>
      );
    case "json":
      return (
        <path
          {...line}
          strokeWidth={2.7}
          d="M26 26c-4 0-4 2.2-4 5v3.2c0 2.1-1.4 3.3-4 3.3 2.6 0 4 1.2 4 3.3V44c0 2.8 0 5 4 5M38 26c4 0 4 2.2 4 5v3.2c0 2.1 1.4 3.3 4 3.3-2.6 0-4 1.2-4 3.3V44c0 2.8 0 5-4 5"
        />
      );
    case "text":
    case "generic":
    case "odt":
      return (
        <>
          <path {...line} strokeWidth={2.9} d="M19 27h26M19 34h20M19 41h26M19 48h15" />
        </>
      );
    case "csv":
    case "ods":
      return (
        <>
          <rect x="18" y="28" width="28" height="22" rx="2.5" fill="none" stroke="#fff" strokeWidth="2.4" />
          <path {...line} strokeWidth={2.2} d="M18 35.3h28M18 42.7h28M27.3 28v22M36.7 28v22" />
        </>
      );
    case "doc":
      return <path {...line} strokeWidth={3.2} d="M17 28l5.5 17 9.5-14 9.5 14L47 28" />;
    case "xls":
      return <path {...line} strokeWidth={3.2} d="M19 28l26 18M45 28L19 46" />;
    case "ppt":
      return <path {...line} strokeWidth={3.2} d="M24 47V26h8.5a6.5 6.5 0 0 1 0 13H24" />;
    case "odp":
      return (
        <>
          <rect x="17" y="27" width="30" height="21" rx="2.5" fill="none" stroke="#fff" strokeWidth="2.4" />
          <path d="M29 32.5v10l9-5z" fill="#fff" />
          <path {...line} strokeWidth={2.4} d="M25 52h14M32 48v4" />
        </>
      );
    case "pdf":
      return (
        <text x="32" y="40" textAnchor="middle" fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif" fontSize="13.5" fontWeight="800" fill="#fff">
          PDF
        </text>
      );
    case "image":
      return (
        <>
          <rect x="17" y="27" width="30" height="21" rx="2.5" fill="none" stroke="#fff" strokeWidth="2.4" />
          <circle cx="24" cy="34" r="2" fill="#fff" />
          <path {...line} strokeWidth={2.4} d="M19.5 45l7.5-8 5 5 4-4 6 7" />
        </>
      );
    case "code":
      return <path {...line} strokeWidth={3} d="M25 29l-7 8 7 8M39 29l7 8-7 8M35.5 26l-7 21" />;
  }
}

export function FileTypeIcon({ ext, className }: { ext: string; className?: string }) {
  const key = ext.toLowerCase().replace(/^\./, "");
  const kind = SETS[key] ?? "generic";
  const color = COLOR[kind];
  return (
    <svg className={"file-icon" + (className ? " " + className : "")} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M16 4h20l16 16v36a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill={color} />
      <path d="M36 4l16 16H36V4z" fill="#000" fillOpacity=".17" />
      <Glyph kind={kind} />
    </svg>
  );
}
