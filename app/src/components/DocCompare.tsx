import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, pngToUrl } from "../api";
import { displayName } from "../format";
import { t } from "../i18n";
import type { Doc } from "../types";
import { ViewerResizeHandle } from "./ViewerResizeHandle";

const RENDER_SCALE = 2.5;
const MIN_ZOOM = 25;
const MAX_ZOOM = 400;
const ZOOM_STEP = 25;
const FIT_PAD = 32;
const GAP = 24;

type Shot = { url: string; w: number; h: number };

/** Formats whose pages can be drawn on demand by the backend. */
const PAGE_PREVIEW_EXTS = new Set([
  "pdf", "docx", "pptx", "xlsx", "xlsm", "xls",
  "png", "jpg", "jpeg", "bmp", "webp", "tif", "tiff",
]);

/** Whether a document can open in the page comparison view. */
export function canCompareDoc(doc: Doc): boolean {
  return PAGE_PREVIEW_EXTS.has(doc.ext.toLowerCase());
}

/** Side-by-side rendered page comparison of two documents with shared page/zoom/pan controls. */
export function DocCompare({ docs, onClose }: { docs: [Doc, Doc]; onClose: () => void }) {
  const [order, setOrder] = useState<[Doc, Doc]>(docs);
  const counts: [number, number] = [Math.max(1, order[0].pages ?? 1), Math.max(1, order[1].pages ?? 1)];
  const last = Math.max(counts[0], counts[1]) - 1;
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState("1");
  const [shots, setShots] = useState<[Shot | null, Shot | null]>([null, null]);
  const [errs, setErrs] = useState<[string | null, string | null]>([null, null]);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState<"fit" | number>("fit");
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [canPan, setCanPan] = useState(false);
  const [panning, setPanning] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const panFrom = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const go = (p: number) => {
    const n = Math.max(0, Math.min(last, Math.floor(p)));
    setPage(n);
    setDraft(String(n + 1));
  };
  const zoomTo = (p: number) => setZoom(Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, p))));

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // load the current page of both documents; pages outside a shorter document stay blank
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    setLoading(true);
    setErrs([null, null]);
    setShots([null, null]);
    const load = async (side: 0 | 1, doc: Doc, count: number) => {
      if (page >= count) return;
      try {
        const buf = await api.renderPreview(doc.id, page, RENDER_SCALE);
        if (!live) return;
        const url = pngToUrl(buf);
        if (!url) throw new Error(t("无预览"));
        urls.push(url);
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error(t("加载失败")));
          img.src = url;
        });
        if (!live) {
          URL.revokeObjectURL(url);
          return;
        }
        const shot: Shot = { url, w: img.naturalWidth / RENDER_SCALE, h: img.naturalHeight / RENDER_SCALE };
        setShots((prev) => (side === 0 ? [shot, prev[1]] : [prev[0], shot]));
      } catch (e) {
        if (live) setErrs((prev) => (side === 0 ? [String(e), prev[1]] : [prev[0], String(e)]));
      }
    };
    void Promise.all([load(0, order[0], counts[0]), load(1, order[1], counts[1])]).then(() => {
      if (live) setLoading(false);
    });
    return () => {
      live = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, order[0].id, order[1].id, counts[0], counts[1]]);

  // reset view position when the page changes
  useEffect(() => {
    stageRef.current?.scrollTo(0, 0);
  }, [page]);

  const w0 = shots[0]?.w ?? shots[1]?.w ?? 612;
  const w1 = shots[1]?.w ?? shots[0]?.w ?? 612;
  const maxH = Math.max(shots[0]?.h ?? shots[1]?.h ?? 792, shots[1]?.h ?? shots[0]?.h ?? 792);
  const fitPct =
    box.w > 0 && box.h > 0
      ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(((box.w - FIT_PAD - GAP) / (w0 + w1)) * 100, ((box.h - FIT_PAD) / maxH) * 100)))
      : 100;
  const pct = zoom === "fit" ? fitPct : zoom;

  const checkPan = () => {
    const el = stageRef.current;
    if (!el) return;
    setCanPan(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
  };

  useLayoutEffect(checkPan, [pct, shots, box, loading]);

  useEffect(() => {
    if (!panning) return;
    const move = (e: MouseEvent) => {
      const el = stageRef.current;
      const f = panFrom.current;
      if (!el || !f) return;
      el.scrollLeft = f.left - (e.clientX - f.x);
      el.scrollTop = f.top - (e.clientY - f.y);
    };
    const up = () => {
      panFrom.current = null;
      setPanning(false);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [panning]);

  // keyboard: Esc close, arrows/PageUp/PageDown turn both pages, +/- zoom, 0 fit
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        if (page > 0) {
          e.preventDefault();
          go(page - 1);
        }
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        if (page < last) {
          e.preventDefault();
          go(page + 1);
        }
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomTo(pct + ZOOM_STEP);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomTo(pct - ZOOM_STEP);
      } else if (e.key === "0") {
        setZoom("fit");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const pane = (side: 0 | 1) => {
    const doc = order[side];
    const shot = shots[side];
    const err = errs[side];
    const missing = page >= counts[side];
    const other = shots[side === 0 ? 1 : 0];
    const dw = (shot?.w ?? other?.w ?? 612) * (pct / 100);
    const dh = (shot?.h ?? other?.h ?? 792) * (pct / 100);
    return (
      <div className="compare-pane" style={{ width: dw, height: dh }}>
        {shot ? (
          <img src={shot.url} alt={doc.name} draggable={false} style={{ width: dw, height: dh }} />
        ) : missing ? (
          <div className="compare-missing">{t("此页不存在")}</div>
        ) : err ? (
          <div className="compare-missing compare-error">{err}</div>
        ) : (
          <div className="compare-missing" role="status">
            <span className="spinner" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="viewer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="viewer compare-viewer" role="dialog" aria-modal="true" aria-label={t("文档比较")}>
        <div className="viewer-bar">
          <span className="viewer-title">{t("文档比较")}</span>
          <button className="wide" onClick={() => setOrder([order[1], order[0]])}>{t("交换左右")}</button>
          <button className="viewer-close" title={t("关闭 (Esc)")} onClick={onClose}>×</button>
        </div>
        <div className="compare-head">
          <div title={order[0].name}>
            {displayName(order[0])}
            <span className="compare-name">{order[0].name}</span>
          </div>
          <div title={order[1].name}>
            {displayName(order[1])}
            <span className="compare-name">{order[1].name}</span>
          </div>
        </div>
        <div
          className={"compare-stage" + (canPan ? " pannable" : "") + (panning ? " panning" : "")}
          ref={stageRef}
          onMouseDown={(e) => {
            const el = stageRef.current;
            if (e.button !== 0 || !el) return;
            if ((e.target as HTMLElement).closest("button, input")) return;
            if (!(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) return;
            panFrom.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
            setPanning(true);
            e.preventDefault();
          }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            zoomTo(pct + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
          }}
        >
          {loading && !shots[0] && !shots[1] ? (
            <div className="pv-loading static" role="status">
              <span className="spinner" />
              <span>{t("正在打开…")}</span>
            </div>
          ) : (
            <div className="compare-pages">
              {pane(0)}
              {pane(1)}
            </div>
          )}
        </div>
        <div className="viewer-controls">
          <div className="viewer-group">
            <button title={t("上一页")} disabled={page === 0 || loading} onClick={() => go(page - 1)}>‹</button>
            <span className="viewer-page">
              {t("第")}
              <input
                value={draft}
                inputMode="numeric"
                aria-label={t("页码")}
                onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const n = parseInt(draft, 10);
                    n >= 1 ? go(n - 1) : setDraft(String(page + 1));
                  }
                }}
                onBlur={() => setDraft(String(page + 1))}
              />
              {t("页")} / {last + 1}
            </span>
            <button title={t("下一页")} disabled={page >= last || loading} onClick={() => go(page + 1)}>›</button>
          </div>
          <div className="viewer-group">
            <button title={t("缩小 (-)")} disabled={pct <= MIN_ZOOM} onClick={() => zoomTo(pct - ZOOM_STEP)}>−</button>
            <span className="viewer-zoom">{Math.round(pct)}%</span>
            <button title={t("放大 (+)")} disabled={pct >= MAX_ZOOM} onClick={() => zoomTo(pct + ZOOM_STEP)}>+</button>
            <button className="wide" title={t("适应窗口 (0)")} disabled={zoom === "fit"} onClick={() => setZoom("fit")}>{t("适应窗口")}</button>
          </div>
        </div>
        <ViewerResizeHandle />
      </div>
    </div>
  );
}
