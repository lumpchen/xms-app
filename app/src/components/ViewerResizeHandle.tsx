import { useRef } from "react";
import { t } from "../i18n";

/** Bottom-right handle that resizes the enclosing `.viewer` window. */
export function ViewerResizeHandle() {
  const ref = useRef<HTMLDivElement>(null);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const viewer = handle.parentElement;
    if (!viewer) return;
    const start = { x: e.clientX, y: e.clientY, w: viewer.offsetWidth, h: viewer.offsetHeight };
    const maxW = Math.max(320, window.innerWidth - 16);
    const maxH = Math.max(240, window.innerHeight - 16);
    const minW = Math.min(420, maxW);
    const minH = Math.min(320, maxH);
    handle.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      // the viewer is centered, so growing both sides by dx keeps the handle under the pointer
      const w = Math.min(maxW, Math.max(minW, start.w + (ev.clientX - start.x) * 2));
      const h = Math.min(maxH, Math.max(minH, start.h + (ev.clientY - start.y) * 2));
      viewer.style.width = `${w}px`;
      viewer.style.height = `${h}px`;
    };
    const onUp = (ev: PointerEvent) => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      try {
        handle.releasePointerCapture(ev.pointerId);
      } catch {
        /* already released */
      }
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  }

  return <div ref={ref} className="viewer-resize" title={t("拖动调整窗口大小")} onPointerDown={onPointerDown} />;
}
