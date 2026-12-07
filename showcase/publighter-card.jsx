import { Badge } from "../src/react/index.js";
import { toneOf } from "./publighter-data.js";

function CardArt({ tone }) {
  const accent = tone ? "var(--tone)" : "var(--sd-fg)";
  return (
    <svg aria-hidden="true" viewBox="0 0 120 76" className="pointer-events-none absolute right-0 bottom-0 h-[4.75rem] w-[7.5rem]" fill="none" shapeRendering="geometricPrecision">
      <path d="M74 72C56 62 36 60 14 66L6 34C28 28 50 32 70 46" stroke="var(--sd-fg)" strokeOpacity="0.09" strokeWidth="1" />
      <path d="M74 72C90 62 104 60 122 65L128 34C108 29 90 33 70 46" stroke="var(--sd-fg)" strokeOpacity="0.09" strokeWidth="1" />
      <path d="M70 46L74 72" stroke={accent} strokeOpacity="0.28" strokeWidth="1.2" />
      <path d="M64 59C49 52 33 50 16 54" stroke="var(--sd-fg)" strokeOpacity="0.07" strokeWidth="1" />
      <path d="M62 51C47 44 31 42 14 46" stroke="var(--sd-fg)" strokeOpacity="0.06" strokeWidth="1" />
      <rect x="68.5" y="44.5" width="3" height="3" fill={accent} fillOpacity="0.45" />
    </svg>
  );
}

export function PreviewCard({ tone, kicker, title, badge, badgeTone, footer, children, landmark, className = "" }) {
  const resolved = toneOf(tone);
  const resolvedBadge = badgeTone !== undefined ? toneOf(badgeTone) : resolved;
  return (
    <div
      data-tone={resolved}
      data-landmark={landmark}
      className={`relative flex min-w-[17rem] flex-col gap-2.5 overflow-hidden px-4 pt-3.5 pb-3.5 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${resolved ? "bg-(--tone)" : "bg-line-strong"}`}
      />
      <CardArt tone={resolved} />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          {kicker && (
            <span className={`text-3xs font-medium tracking-normal ${resolved ? "text-(--tone)" : "text-fg-subtle"}`}>
              {kicker}
            </span>
          )}
          {title && <p className="m-0 text-base font-semibold leading-snug tracking-tight text-fg">{title}</p>}
        </div>
        {badge && (
          <Badge tone={resolvedBadge} className="shrink-0">
            {badge}
          </Badge>
        )}
      </div>
      {children && <div className="relative z-10 flex flex-col gap-2 text-sm text-fg-muted">{children}</div>}
      {footer && <div className="relative z-10 flex flex-wrap items-center gap-2 pt-1 text-3xs text-fg-subtle">{footer}</div>}
    </div>
  );
}

export function CardRow({ label, value, mono = false, tone }) {
  const resolved = toneOf(tone);
  return (
    <div className="flex items-baseline justify-between gap-5 text-sm tabular-nums">
      <span className="text-fg-subtle">{label}</span>
      <span data-tone={resolved} className={`text-right font-medium ${mono ? "font-mono text-3xs" : ""} ${resolved ? "text-(--tone)" : "text-fg"}`}>
        {value}
      </span>
    </div>
  );
}
