import { useCallback, useEffect, useId, useState } from "react";

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHADES = [
  { fill: "var(--sd-fg)", op: 0.2 },
  { fill: "var(--sd-fg)", op: 0.14 },
  { fill: "var(--sd-fg-muted)", op: 0.12 },
  { fill: "var(--sd-fg-subtle)", op: 0.09 },
  { fill: "var(--sd-fg-faint)", op: 0.06 },
];

function makeDots(tile, count, seed, radii, shadeRange) {
  const rand = seeded(seed);
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    const cx = +(rand() * (tile - 6) + 3).toFixed(1);
    const cy = +(rand() * (tile - 6) + 3).toFixed(1);
    const r = radii[Math.floor(rand() * radii.length)];
    const shade = SHADES[shadeRange[0] + Math.floor(rand() * (shadeRange[1] - shadeRange[0] + 1))];
    dots.push({ cx, cy, r, fill: shade.fill, op: shade.op });
  }
  return dots;
}

const DEEP_DOTS = makeDots(280, 52, 19, [0.85, 1.05, 1.3], [2, 4]);
const MID_DOTS = makeDots(320, 42, 53, [1.1, 1.4, 1.65], [1, 3]);
const NEAR_DOTS = makeDots(360, 28, 109, [1.3, 1.6, 1.9], [0, 2]);

function DotLayer({ dots, tile, side, speed }) {
  const patternId = useId();
  return (
    <svg
      className={`absolute top-0 left-0 block ${side === "left" ? "sd-dust-right" : "sd-dust-left"}`}
      style={{
        width: `calc(100% + ${tile}px)`,
        height: "100%",
        "--sd-dust-tile": `${tile}px`,
        animationDuration: `${speed}s`,
      }}
      shapeRendering="geometricPrecision"
    >
      <defs>
        <pattern id={patternId} width={tile} height={tile} patternUnits="userSpaceOnUse">
          {dots.map((dot, index) => (
            <circle key={index} cx={dot.cx} cy={dot.cy} r={dot.r} fill={dot.fill} fillOpacity={dot.op} />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/**
 * Ambient greyscale dust field: three parallax layers of small white, grey,
 * and dark dots drifting left-to-right into the manuscript's left edge and
 * right-to-left into its right edge, colliding cleanly with the paper edge.
 */
export function KnowledgeStream({ scrollerRef, pageRef, paused = false }) {
  const [box, setBox] = useState(null);

  const measure = useCallback(() => {
    const scroller = scrollerRef.current;
    const page = pageRef.current;
    if (!scroller || !page) return;
    const desk = scroller.getBoundingClientRect();
    const sheet = page.getBoundingClientRect();
    if (desk.width < 40 || desk.height < 40) return;
    const left = Math.max(0, sheet.left - desk.left);
    const right = Math.min(desk.width, sheet.right - desk.left);
    setBox({ w: desk.width, h: desk.height, left, right });
  }, [scrollerRef, pageRef]);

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
    const t = setTimeout(measure, 100);
    window.addEventListener("resize", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    if (scrollerRef.current) observer.observe(scrollerRef.current);
    if (pageRef.current) observer.observe(pageRef.current);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [measure, scrollerRef, pageRef]);

  if (!box) return null;

  const rightWidth = Math.max(0, box.w - box.right);

  return (
    <div
      aria-hidden="true"
      data-landmark="knowledge-stream"
      data-motion-paused={paused ? "true" : undefined}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {box.left > 4 && (
        <div
          className="sd-dust-mask-left absolute top-0 bottom-0 left-0 overflow-hidden"
          style={{ width: `${box.left + 6}px` }}
        >
          <DotLayer dots={DEEP_DOTS} tile={280} side="left" speed={34} />
          <DotLayer dots={MID_DOTS} tile={320} side="left" speed={22} />
          <DotLayer dots={NEAR_DOTS} tile={360} side="left" speed={14} />
        </div>
      )}
      {rightWidth > 4 && (
        <div
          className="sd-dust-mask-right absolute top-0 bottom-0 overflow-hidden"
          style={{ left: `${Math.max(0, box.right - 6)}px`, width: `${rightWidth + 6}px` }}
        >
          <DotLayer dots={DEEP_DOTS} tile={280} side="right" speed={36} />
          <DotLayer dots={MID_DOTS} tile={320} side="right" speed={23} />
          <DotLayer dots={NEAR_DOTS} tile={360} side="right" speed={15} />
        </div>
      )}
    </div>
  );
}
