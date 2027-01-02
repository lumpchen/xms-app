import { useEffect, useState } from "react";
import { api } from "../api";
import { displayName } from "../format";
import { t } from "../i18n";
import type { DiffRow, Doc } from "../types";
import { ViewerResizeHandle } from "./ViewerResizeHandle";

/** Side-by-side comparison of two .docx documents, aligned line by line. */
export function DocxCompare({ docs, onClose }: { docs: [Doc, Doc]; onClose: () => void }) {
  const [order, setOrder] = useState<[Doc, Doc]>(docs);
  const [rows, setRows] = useState<DiffRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setErr(null);
    setRows(null);
    api
      .compareDocx(order[0].id, order[1].id)
      .then((r) => live && setRows(r))
      .catch((e) => live && setErr(String(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [order]);

  const changed = rows ? rows.filter((r) => r.kind !== "equal").length : 0;

  return (
    <div className="viewer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="viewer compare-viewer" role="dialog" aria-modal="true" aria-label={t("文档比较")}>
        <div className="viewer-bar">
          <span className="viewer-title">{t("文档比较")}</span>
          {rows && <span className="muted">{changed ? t("差异 {n} 行", { n: changed }) : t("内容相同")}</span>}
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
        <div className="compare-body">
          {loading && (
            <div className="pv-loading static" role="status">
              <span className="spinner" />
              <span>{t("正在比较…")}</span>
            </div>
          )}
          {!loading && err && <div className="compare-error">{t("比较失败：{m}", { m: err })}</div>}
          {!loading && !err && rows && rows.length === 0 && <div className="compare-empty">{t("两个文档内容相同")}</div>}
          {!loading && !err && rows?.map((r, i) => (
            <div key={i} className={"compare-row " + r.kind}>
              <div className="compare-cell left">
                <span className="compare-ln">{r.left_no ?? ""}</span>
                <span className="compare-text">{r.left ?? ""}</span>
              </div>
              <div className="compare-cell right">
                <span className="compare-ln">{r.right_no ?? ""}</span>
                <span className="compare-text">{r.right ?? ""}</span>
              </div>
            </div>
          ))}
        </div>
        <ViewerResizeHandle />
      </div>
    </div>
  );
}
