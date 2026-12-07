import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toneOf } from "./publighter-data.js";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function visibleAnchorY(el, bounds) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  if (rect.bottom < bounds.top + 4 || rect.top > bounds.bottom - 4) return null;
  return clamp(rect.top + rect.height / 2, bounds.top + 8, bounds.bottom - 8);
}

/**
 * Interactive margin flow cables connecting active contributors in the left
 * sidebar and right inspector directly to the manuscript page. Hovering a cable
 * highlights both connected elements; clicking selects and scrolls them into view.
 */
export function CableOverlay({
  enabled,
  activeRecord,
  activeThread,
  sidebarTab,
  inspectorOpen,
  inspectorTab,
  checkView,
  hasAiDraft,
  suggestionPending,
  colorMap,
  scrollerRef,
  pageRef,
  onSelectCable,
}) {
  const [state, setState] = useState({ clip: null, cables: [] });
  const [hoveredId, setHoveredId] = useState(null);
  const endpointsRef = useRef(new Map());
  const highlightedRef = useRef([]);
  const clipId = useId();

  const clearHighlight = useCallback(() => {
    for (const el of highlightedRef.current) {
      el?.removeAttribute?.("data-cable-hover");
    }
    highlightedRef.current = [];
  }, []);

  useEffect(() => {
    clearHighlight();
    if (!hoveredId) return;
    const pair = endpointsRef.current.get(hoveredId);
    if (!pair) return;
    const nodes = [pair.sourceEl, pair.targetEl].filter(Boolean);
    for (const el of nodes) el.setAttribute("data-cable-hover", "true");
    highlightedRef.current = nodes;
    return clearHighlight;
  }, [hoveredId, state.cables, clearHighlight]);

  const measure = useCallback(() => {
    if (!enabled) {
      endpointsRef.current.clear();
      setState({ clip: null, cables: [] });
      return;
    }
    const scroller = scrollerRef.current;
    const page = pageRef.current;
    if (!scroller || !page) return;
    const desk = scroller.getBoundingClientRect();
    const sheet = page.getBoundingClientRect();
    if (desk.width < 24 || desk.height < 24) return;

    const sidebarEl = document.querySelector('[data-landmark="app-sidebar"]');
    const sidebarRect = sidebarEl && sidebarEl.offsetWidth > 20 ? sidebarEl.getBoundingClientRect() : null;
    const inspectorEl = inspectorOpen ? document.querySelector('[data-landmark="inspector"]') : null;
    const inspectorRect = inspectorEl && inspectorEl.offsetWidth > 20 ? inspectorEl.getBoundingClientRect() : null;

    const nextMap = new Map();
    const cables = [];
    const pushLeft = ({ id, kind, refId, label, sourceEl, targetEl, tone, active = false, flow = false }) => {
      if (!sidebarRect || !sourceEl || !targetEl) return;
      const x1 = Math.max(sidebarRect.right, desk.left);
      const x2 = sheet.left;
      if (x2 - x1 < 10) return;
      const y1 = visibleAnchorY(sourceEl, sidebarRect);
      const y2 = visibleAnchorY(targetEl, desk);
      if (y1 === null || y2 === null) return;
      nextMap.set(id, { sourceEl, targetEl });
      cables.push({ id, kind, refId, label, side: "left", x1, y1, x2, y2, tone: toneOf(tone), active, flow });
    };

    const pushRight = ({ id, kind, refId, label, sourceEl, targetEl, tone, active = false, flow = false }) => {
      if (!inspectorRect || !sourceEl || !targetEl) return;
      const x1 = Math.min(inspectorRect.left, desk.right);
      const x2 = sheet.right;
      if (x1 - x2 < 10) return;
      const y1 = visibleAnchorY(sourceEl, inspectorRect);
      const y2 = visibleAnchorY(targetEl, desk);
      if (y1 === null || y2 === null) return;
      nextMap.set(id, { sourceEl, targetEl });
      cables.push({ id, kind, refId, label, side: "right", x1, y1, x2, y2, tone: toneOf(tone), active, flow });
    };

    if (sidebarRect && sidebarTab === "binder") {
      const activeSceneRow = document.querySelector('[data-landmark="binder"] [aria-current="true"]');
      const sheetHead = page.querySelector("h1");
      pushLeft({ id: "binder-scene", kind: "scene", refId: "active", label: "Active scene", sourceEl: activeSceneRow, targetEl: sheetHead, tone: colorMap.chapter, active: false });
    }

    if (sidebarRect && sidebarTab === "knowledge") {
      const recordPairs = [
        ["r-tomas", "Tomas Veale", colorMap.character],
        ["r-brindle", "Brindle Cross", colorMap.place],
      ];
      for (const [recordId, label, tone] of recordPairs) {
        const src = document.querySelector(`[data-cable-record="${recordId}"]`);
        const tgt = page.querySelector(`[data-cable-target="record:${recordId}"]`);
        pushLeft({
          id: `record-${recordId}`,
          kind: "record",
          refId: recordId,
          label,
          sourceEl: src,
          targetEl: tgt,
          tone,
          active: activeRecord === recordId,
          flow: activeRecord === recordId,
        });
      }
    }

    if (inspectorRect && hasAiDraft) {
      const src =
        document.querySelector('[data-cable-source="ai:draft"]') ??
        document.querySelector('[data-landmark="inspector"] [role="tablist"]');
      const tgt = page.querySelector('[data-cable-target="ai:draft"]');
      pushRight({ id: "ai-draft", kind: "ai", refId: "draft", label: "AI Assist", sourceEl: src, targetEl: tgt, tone: colorMap.ai, active: true, flow: true });
    }

    if (inspectorRect && inspectorTab === "assist") {
      const src = document.querySelector('[data-cable-source="check:k-1"]');
      const targets = [...page.querySelectorAll('[data-cable-target="check:k-1"]')];
      targets.forEach((tgt, index) => {
        pushRight({
          id: `check-k1-${index}`,
          kind: "check",
          refId: "k-1",
          label: "Writing check",
          sourceEl: src,
          targetEl: tgt,
          tone: colorMap.attention,
          active: checkView,
          flow: checkView,
        });
      });
    }

    if (inspectorRect && inspectorTab === "comments") {
      for (const [threadId, label] of [
        ["c-1", "Comment · Key"],
        ["c-2", "Comment · Shop"],
      ]) {
        const src = document.querySelector(`[data-cable-source="comment:${threadId}"]`);
        const tgt = page.querySelector(`[data-cable-target="comment:${threadId}"]`);
        pushRight({
          id: `comment-${threadId}`,
          kind: "comment",
          refId: threadId,
          label,
          sourceEl: src,
          targetEl: tgt,
          tone: colorMap.attention,
          active: activeThread === threadId,
          flow: activeThread === threadId,
        });
      }
    }

    if (inspectorRect && inspectorTab === "suggestions" && suggestionPending) {
      const src = document.querySelector('[data-cable-source="suggestion:s-1"]');
      const tgt = page.querySelector('[data-cable-target="suggestion:s-1"]');
      pushRight({
        id: "suggestion-s1",
        kind: "suggestion",
        refId: "s-1",
        label: "Suggestion",
        sourceEl: src,
        targetEl: tgt,
        tone: colorMap.draft,
        active: true,
        flow: true,
      });
    }

    endpointsRef.current = nextMap;
    setState({
      clip: { x: desk.left, y: desk.top, w: desk.width, h: desk.height },
      cables,
    });
  }, [enabled, activeRecord, activeThread, sidebarTab, inspectorOpen, inspectorTab, checkView, hasAiDraft, suggestionPending, colorMap, scrollerRef, pageRef]);

  useEffect(() => {
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };
    measure();
    const t = setTimeout(measure, 120);
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("scroll", schedule, { passive: true, capture: true });
    const observer = new ResizeObserver(schedule);
    if (scrollerRef.current) observer.observe(scrollerRef.current);
    if (pageRef.current) observer.observe(pageRef.current);
    const sidebarEl = document.querySelector('[data-landmark="app-sidebar"]');
    if (sidebarEl) observer.observe(sidebarEl);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("scroll", schedule, { capture: true });
      observer.disconnect();
    };
  }, [measure, scrollerRef, pageRef]);

  if (!enabled || !state.clip || state.cables.length === 0) return null;

  const hoveredCable = state.cables.find((c) => c.id === hoveredId) ?? null;

  const activate = (cable) => {
    const pair = endpointsRef.current.get(cable.id);
    pair?.sourceEl?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    pair?.targetEl?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    onSelectCable?.(cable);
  };

  return (
    <>
      <svg
        aria-hidden="true"
        data-landmark="flow-cables"
        className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
        fill="none"
        shapeRendering="geometricPrecision"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={state.clip.x} y={state.clip.y} width={state.clip.w} height={state.clip.h} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {state.cables.map((cable) => {
            const mx = (cable.x1 + cable.x2) / 2;
            const d = `M${cable.x1.toFixed(1)} ${cable.y1.toFixed(1)} C${mx.toFixed(1)} ${cable.y1.toFixed(1)}, ${mx.toFixed(1)} ${cable.y2.toFixed(1)}, ${cable.x2.toFixed(1)} ${cable.y2.toFixed(1)}`;
            const stroke = cable.tone ? "var(--tone)" : "var(--sd-fg)";
            const isHovered = hoveredId === cable.id;
            const lit = isHovered || cable.active;
            const jack = isHovered ? 6 : 5;
            return (
              <g
                key={cable.id}
                data-tone={cable.tone}
                data-cable-id={cable.id}
                data-active={cable.active ? "true" : undefined}
                data-hovered={isHovered ? "true" : undefined}
              >
                <path
                  d={d}
                  stroke={stroke}
                  strokeWidth={isHovered ? 2.2 : cable.active ? 1.65 : 1.15}
                  strokeOpacity={isHovered ? 0.85 : cable.active ? 0.52 : 0.28}
                  strokeLinecap="round"
                />
                {(cable.flow || isHovered) && (
                  <path
                    d={d}
                    stroke={stroke}
                    strokeWidth={isHovered ? 2.4 : 2}
                    strokeOpacity={0.95}
                    strokeDasharray="10 26"
                    strokeLinecap="round"
                    className="sd-cable-pulse"
                  />
                )}
                <rect x={cable.x1 - jack / 2} y={cable.y1 - jack / 2} width={jack} height={jack} fill={stroke} fillOpacity={lit ? 0.95 : 0.45} />
                <rect x={cable.x2 - jack / 2} y={cable.y2 - jack / 2} width={jack} height={jack} fill={stroke} fillOpacity={lit ? 0.95 : 0.45} />
                <path
                  d={d}
                  stroke="transparent"
                  strokeWidth="16"
                  style={{ pointerEvents: "stroke" }}
                  className="cursor-pointer"
                  onPointerEnter={() => setHoveredId(cable.id)}
                  onPointerLeave={() => setHoveredId((now) => (now === cable.id ? null : now))}
                  onClick={() => activate(cable)}
                />
              </g>
            );
          })}
        </g>
      </svg>
      {hoveredCable && (
        <div
          aria-hidden="true"
          data-tone={hoveredCable.tone}
          data-landmark="cable-label"
          className="pointer-events-none fixed z-50 flex items-center gap-1.5 bg-overlay px-2.5 py-1 text-3xs font-medium text-fg shadow-md"
          style={{
            left: `${Math.round(hoveredCable.side === "left" ? hoveredCable.x2 + 6 : hoveredCable.x2 - 6)}px`,
            top: `${Math.round(hoveredCable.y2) - 10}px`,
            transform: hoveredCable.side === "left" ? "translate(0, -100%)" : "translate(-100%, -100%)",
          }}
        >
          <span className="sd-dot" data-tone={hoveredCable.tone} />
          <span>{hoveredCable.label}</span>
        </div>
      )}
    </>
  );
}
