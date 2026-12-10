import { useMemo, useState } from "react";
import { toast } from "../src/js/index.js";
import { Button, Dialog, DialogBody, DialogFooter, DialogHeader, HoverCard, Icon, Segment, SegmentedControl } from "../src/react/index.js";
import { PreviewCard, CardRow } from "./publighter-card.jsx";
import { DepthBar, DepthKey, HarvestLine, LeftOutLine, LedgerSheet, ScopeBar, fmt, plural } from "./publighter-scope.jsx";
import {
  ASCHAUER,
  ASCHAUER_ROWS,
  DEPTHS,
  DEPTH_TINT,
  FIRST_YEAR,
  LAST_YEAR,
  SCHOOL_LEFT,
  SCHOOL_SUBJECT,
  SUBJECT,
  SUBJECTS,
  personById,
} from "./publighter-research-data.js";

const SPAN = LAST_YEAR - FIRST_YEAR;
const pct = (year) => `${((year - FIRST_YEAR) / SPAN) * 100}%`;
const GRID = "grid-cols-[minmax(11rem,1.2fr)_minmax(9rem,1fr)_minmax(15rem,2.2fr)_minmax(9rem,1fr)_minmax(8rem,0.9fr)]";
const AXIS = [1950, 1960, 1970, 1980, 1990, 2000];

export function subjectView(kind, result) {
  if (kind === "school") {
    const rows = SCHOOL_SUBJECT.rows.map((row) => ({ ...row, person: personById(row.id) }));
    const shown = rows.reduce((sum, row) => sum + row.total, 0);
    const left = SCHOOL_LEFT;
    const total = shown + left.unresolved + left.refOnly + left.kinds + left.self + left.nameCheck;
    return { name: SCHOOL_SUBJECT.name, short: SCHOOL_SUBJECT.short, heldTexts: SCHOOL_SUBJECT.textsHeld, rows, result: { rows, shown, total, left, strictDropped: 2, knownNotHeld: left.knownNotHeld, textsInScope: Array(SCHOOL_SUBJECT.textsHeld).fill(0) } };
  }
  return { name: SUBJECT.name, short: SUBJECT.short, heldTexts: result.textsInScope.length, rows: result.rows, result };
}

function RowCard({ row, heldTexts }) {
  return (
    <PreviewCard
      title={row.person.name}
      badge={`${fmt(row.total)} citations`}
    >
      <CardRow label="In texts" value={`${row.textCount} of ${heldTexts}`} />
      <CardRow label="Cited between" value={`${row.first} and ${row.last}`} />
      {DEPTHS.map(([key, label]) => (
        <CardRow key={key} label={label} value={fmt(row.depth[key])} />
      ))}
    </PreviewCard>
  );
}

function ReachRow({ row, max, heldTexts, onOpen }) {
  return (
    <HoverCard label={`${row.person.name}: ${row.total} citations`} side="top" align="center" content={<RowCard row={row} heldTexts={heldTexts} />}>
      <button type="button" onClick={() => onOpen(row)} className={`grid ${GRID} w-full items-center gap-x-4 px-3 py-2 text-start transition-colors hover:bg-tone-2 focus-visible:bg-tone-2`} aria-label={`${row.person.name}, ${row.total} citations in ${row.textCount} of ${heldTexts} texts, cited from ${row.first} to ${row.last}. Open the ledger.`}>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-base font-medium">{row.person.name}</span>
          <span className="text-sm text-fg-subtle">{row.person.years}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="block h-3" style={{ width: `${Math.max(3, (row.total / max) * 100) * 0.72}%`, background: "var(--sd-fg)" }} />
          <span className="text-base font-medium tabular-nums">{fmt(row.total)}</span>
        </span>
        <span className="relative block h-9">
          <span className="absolute inset-x-0 top-[11px] h-px bg-line" />
          <span className="absolute top-[5px] h-3" style={{ left: pct(row.first), width: `${Math.max(1.2, ((row.last - row.first) / SPAN) * 100)}%`, background: "color-mix(in srgb, var(--sd-fg) 38%, transparent)" }} />
          <span className="absolute top-[3px] block size-4" style={{ left: `calc(${pct(row.first)} - 2px)`, background: "var(--sd-fg)" }} />
          <span className="absolute top-[22px] text-3xs tabular-nums text-fg-muted" style={{ left: `clamp(0%, calc(${pct(row.first)} - 14px), calc(100% - 28px))` }}>
            {row.first}
          </span>
        </span>
        <span className="sd-heatmap" style={{ "--cols": heldTexts, "--gap": "2px" }} aria-hidden="true">
          {Array.from({ length: heldTexts }, (_, index) => {
            const filled = row.textFlags ? row.textFlags[index] : index < row.textCount;
            return <i key={index} style={{ "--v": filled ? 1 : 0 }} {...(filled ? {} : { "data-none": "" })} />;
          })}
        </span>
        <DepthBar depth={row.depth} label={DEPTHS.map(([key, label]) => `${label} ${row.depth[key]}`).join(", ")} />
      </button>
    </HoverCard>
  );
}

function withFlags(rows, kind, textsInScope) {
  return rows.map((row) => {
    if (kind === "school") return row;
    const ids = row.texts ? [...row.texts] : [];
    return { ...row, textFlags: textsInScope.map((text) => ids.includes(text.id)) };
  });
}

export function MapLegend() {
  return (
    <div className="flex flex-col gap-3" aria-label="Legend">
      <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm text-fg-subtle">
        <li className="inline-flex items-center gap-2">
          <i className="block h-3 w-8 bg-fg" />
          Bar: citations
        </li>
        <li className="inline-flex items-center gap-2">
          <i className="relative block h-3 w-10" style={{ background: "color-mix(in srgb, var(--sd-fg) 38%, transparent)" }}>
            <i className="absolute -left-0.5 -top-0.5 block size-4 bg-fg" />
          </i>
          Line: first year cited to last, square on the first
        </li>
        <li className="inline-flex items-center gap-2">
          <i className="block size-3 bg-fg" />
          <i className="block size-3" style={{ background: "color-mix(in srgb, var(--sd-fg) 6%, transparent)" }} />
          Squares: one per held text, filled when it cites them
        </li>
      </ul>
      <DepthKey />
    </div>
  );
}

function ReachMap({ rows, heldTexts, onOpen }) {
  const max = Math.max(...rows.map((row) => row.total), 1);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[56rem]">
        <div className={`grid ${GRID} items-end gap-x-4 px-3 pb-1 text-sm font-medium text-fg-muted`}>
          <span>Cited person</span>
          <span>How heavily</span>
          <span className="flex flex-col gap-1">
            <span>Since when</span>
            <span className="relative block h-4">
              {AXIS.map((year) => (
                <span key={year} className="absolute top-0 text-3xs font-normal tabular-nums text-fg-faint" style={{ left: pct(year), transform: year === 2000 ? "translateX(-100%)" : year === 1950 ? "none" : "translateX(-50%)" }}>
                  {year}
                </span>
              ))}
            </span>
          </span>
          <span>In how many texts</span>
          <span>How deeply</span>
        </div>
        <div className="flex flex-col">
          {rows.map((row) => (
            <ReachRow key={row.person.id} row={row} max={max} heldTexts={heldTexts} onOpen={onOpen} />
          ))}
        </div>
      </div>
    </div>
  );
}

const heat = (n) => (n === 0 ? 0 : n <= 1 ? 0.25 : n <= 3 ? 0.5 : n <= 5 ? 0.75 : 1);

function Timeline({ rows, scope }) {
  const from = Math.min(scope.from, scope.to);
  const to = Math.max(scope.from, scope.to);
  const years = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <div className="min-w-[56rem]">
          <div className="grid grid-cols-[13rem_minmax(0,1fr)_3rem] items-center gap-x-4">
            {rows.map((row) => (
              <TimelineRow key={row.person.id} row={row} years={years} />
            ))}
            <span />
            <span className="relative block h-5">
              {years.filter((year) => year % 5 === 0).map((year) => (
                <span key={year} className="absolute top-0 text-3xs tabular-nums text-fg-faint" style={{ left: `${((year - from + 0.5) / years.length) * 100}%`, transform: "translateX(-50%)" }}>
                  {year}
                </span>
              ))}
            </span>
            <span />
          </div>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1 p-0 text-sm text-fg-subtle" aria-label="Legend">
        {[
          ["0", 0],
          ["1", 0.25],
          ["2 to 3", 0.5],
          ["4 to 5", 0.75],
          ["6 or more", 1],
        ].map(([label, v]) => (
          <li key={label} className="inline-flex items-center gap-2">
            <span className="sd-heatmap-key" style={{ "--v": v }}>
              <i style={{ "--v": v }} />
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TimelineRow({ row, years }) {
  return (
    <>
      <span className="truncate py-0.5 text-base">{row.person.name}</span>
      <span className="sd-heatmap py-0.5" style={{ "--cols": years.length, "--gap": "2px" }}>
        {years.map((year) => {
          const n = row.perYear[year] ?? 0;
          return <i key={year} style={{ "--v": heat(n) }} title={`${row.person.name}, ${year}: ${n} ${n === 1 ? "citation" : "citations"}`} />;
        })}
      </span>
      <span className="py-0.5 text-end text-base tabular-nums">{fmt(row.total)}</span>
    </>
  );
}

function Compare({ left, right, leftShort, rightShort }) {
  const rightById = new Map(right.map((row) => [row.id ?? row.person.id, row]));
  const leftById = new Map(left.map((row) => [row.person.id, row]));
  const onlyLeft = left.filter((row) => !rightById.has(row.person.id));
  const both = left.filter((row) => rightById.has(row.person.id));
  const onlyRight = right.filter((row) => !leftById.has(row.id));
  const column = (title, count, children) => (
    <section className="flex min-w-0 flex-col gap-3 bg-tone-1 p-4" aria-label={title}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="m-0 text-base font-semibold">{title}</h3>
        <span className="sd-count">{count}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">{children}</ul>
    </section>
  );
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {column(`Cited only by ${leftShort}`, onlyLeft.length, onlyLeft.map((row) => (
        <li key={row.person.id} className="flex items-baseline justify-between gap-3">
          <span className="text-base">{row.person.name}</span>
          <span className="text-base tabular-nums">{row.total}</span>
        </li>
      )))}
      {column("Cited by both", both.length, both.map((row) => {
        const other = rightById.get(row.person.id);
        const peak = Math.max(row.total, other.total);
        return (
          <li key={row.person.id} className="flex flex-col gap-1">
            <span className="text-base font-medium">{row.person.name}</span>
            <span className="flex items-center gap-2 text-sm tabular-nums text-fg-muted">
              <span className="w-36 shrink-0 whitespace-nowrap">{leftShort} {row.total}</span>
              <span className="block h-2 bg-fg" style={{ width: `${(row.total / peak) * 40}%` }} />
            </span>
            <span className="flex items-center gap-2 text-sm tabular-nums text-fg-muted">
              <span className="w-36 shrink-0 whitespace-nowrap">{rightShort} {other.total}</span>
              <span className="block h-2" style={{ width: `${(other.total / peak) * 40}%`, background: "color-mix(in srgb, var(--sd-fg) 45%, transparent)" }} />
            </span>
          </li>
        );
      }))}
      {column(`Cited only by ${rightShort}`, onlyRight.length, onlyRight.map((row) => (
        <li key={row.id} className="flex items-baseline justify-between gap-3">
          <span className="text-base">{personById(row.id).name}</span>
          <span className="text-base tabular-nums">{row.total}</span>
        </li>
      )))}
    </div>
  );
}

const LAYOUTS = {
  full: { width: 880, bar: 196, barWidth: 110, from: 360, to: 660, texts: 690, depth: 770, depthWidth: 100, name: 15, small: 14, ticks: [1950, 1960, 1970, 1980, 1990, 2000], legendStep: 130 },
  compact: { width: 528, bar: 86, barWidth: 48, from: 178, to: 320, texts: 332, depth: 394, depthWidth: 130, name: 14, small: 14, ticks: [1960, 1980, 2000], legendStep: 118 },
};

export function MapFigureSvg({ rows, heldTexts, title, scopeLine, id = "map-figure", compact = false, fluid = false }) {
  const L = compact ? LAYOUTS.compact : LAYOUTS.full;
  const rowH = 34;
  const top = 64;
  const max = Math.max(...rows.map((row) => row.total), 1);
  const at = (year) => L.from + ((year - FIRST_YEAR) / SPAN) * (L.to - L.from);
  const legendY = top + rows.length * rowH + 28;
  const height = legendY + 80 + scopeLine.length * 18;
  const text = { fill: "var(--sd-fg)", fontFamily: "var(--sd-font-sans)" };
  const muted = { ...text, fill: "var(--sd-fg-muted)" };
  return (
    <svg id={id} role="img" aria-label={title} viewBox={`0 0 ${L.width} ${height}`} width={fluid ? "100%" : L.width} height={fluid ? undefined : height} style={{ display: "block", maxWidth: fluid ? "100%" : "none" }}>
      <text x="0" y="24" style={{ ...text, fontSize: 18, fontWeight: 600 }}>{title}</text>
      {L.ticks.map((year) => (
        <g key={year}>
          <line x1={at(year)} x2={at(year)} y1={top - 8} y2={top + rows.length * rowH} stroke="var(--sd-line)" />
          <text x={at(year)} y={top - 14} textAnchor="middle" style={{ ...muted, fontSize: L.small }}>{year}</text>
        </g>
      ))}
      {rows.map((row, index) => {
        const y = top + index * rowH;
        const length = (row.total / max) * L.barWidth;
        return (
          <g key={row.person.id}>
            <text x="0" y={y + 20} style={{ ...text, fontSize: L.name }}>{row.person.short}</text>
            <rect x={L.bar} y={y + 8} width={length} height="14" fill="var(--sd-fg)" />
            <text x={L.bar + length + 6} y={y + 20} style={{ ...text, fontSize: L.small }}>{row.total}</text>
            <rect x={at(row.first)} y={y + 8} width={Math.max(4, at(row.last) - at(row.first))} height="14" fill="var(--sd-fg)" fillOpacity="0.38" />
            <rect x={at(row.first) - 3} y={y + 5} width="8" height="20" fill="var(--sd-fg)" />
            <text x={L.texts} y={y + 20} style={{ ...text, fontSize: L.small }}>{row.textCount} of {heldTexts}</text>
            {DEPTHS.map(([key], i) => {
              const before = DEPTHS.slice(0, i).reduce((sum, [k]) => sum + row.depth[k], 0);
              return row.depth[key] > 0 ? <rect key={key} x={L.depth + (before / row.total) * L.depthWidth} y={y + 8} width={(row.depth[key] / row.total) * L.depthWidth - 1} height="14" fill="var(--sd-fg)" fillOpacity={DEPTH_TINT[key] / 100} /> : null;
            })}
          </g>
        );
      })}
      <g transform={`translate(0 ${legendY})`}>
        <text x="0" y="0" style={{ ...muted, fontSize: L.small }}>Bar: citations. Line: first to last year cited.</text>
        <text x="0" y="18" style={{ ...muted, fontSize: L.small }}>Right: texts that cite them, then depth.</text>
        {DEPTHS.map(([key, label], i) => (
          <g key={key} transform={`translate(${i * L.legendStep} 38)`}>
            <rect width="12" height="12" fill="var(--sd-fg)" fillOpacity={DEPTH_TINT[key] / 100} />
            <text x="18" y="11" style={{ ...muted, fontSize: L.small }}>{label}</text>
          </g>
        ))}
        {scopeLine.map((line, index) => (
          <text key={line} x="0" y={82 + index * 18} style={{ ...text, fontSize: L.small }}>{line}</text>
        ))}
      </g>
    </svg>
  );
}

function TimelineFigureSvg({ rows, scope, title, scopeLine, id = "timeline-export" }) {
  const from = Math.min(scope.from, scope.to);
  const to = Math.max(scope.from, scope.to);
  const years = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  const cell = 14;
  const left = 190;
  const top = 64;
  const rowH = 22;
  const width = left + years.length * cell + 56;
  const legendY = top + rows.length * rowH + 36;
  const height = legendY + 56 + scopeLine.length * 18;
  const text = { fill: "var(--sd-fg)", fontFamily: "var(--sd-font-sans)" };
  const muted = { ...text, fill: "var(--sd-fg-muted)" };
  const opacity = (n) => (n === 0 ? 0.06 : 0.2 + heat(n) * 0.8);
  const legend = [
    ["0", 0],
    ["1", 1],
    ["2 to 3", 2],
    ["4 to 5", 4],
    ["6 or more", 6],
  ];
  return (
    <svg id={id} role="img" aria-label={title} viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ display: "block", maxWidth: "none" }}>
      <text x="0" y="24" style={{ ...text, fontSize: 18, fontWeight: 600 }}>{title}</text>
      {years.filter((year) => year % 5 === 0).map((year) => (
        <text key={year} x={left + (year - from) * cell + cell / 2} y={top - 12} textAnchor="middle" style={{ ...muted, fontSize: 14 }}>{year}</text>
      ))}
      {rows.map((row, index) => (
        <g key={row.person.id}>
          <text x="0" y={top + index * rowH + 15} style={{ ...text, fontSize: 14 }}>{row.person.short}</text>
          {years.map((year) => (
            <rect key={year} x={left + (year - from) * cell} y={top + index * rowH + 2} width={cell - 2} height={rowH - 4} fill="var(--sd-fg)" fillOpacity={opacity(row.perYear[year] ?? 0)} />
          ))}
          <text x={left + years.length * cell + 10} y={top + index * rowH + 15} style={{ ...text, fontSize: 14 }}>{row.total}</text>
        </g>
      ))}
      <g transform={`translate(0 ${legendY})`}>
        {legend.map(([label, n], i) => (
          <g key={label} transform={`translate(${i * 110} 0)`}>
            <rect width="14" height="14" fill="var(--sd-fg)" fillOpacity={opacity(n)} />
            <text x="22" y="12" style={{ ...muted, fontSize: 14 }}>{label}</text>
          </g>
        ))}
        {scopeLine.map((line, index) => (
          <text key={line} x="0" y={44 + index * 18} style={{ ...text, fontSize: 14 }}>{line}</text>
        ))}
      </g>
    </svg>
  );
}

function ExportDialog({ open, onClose, view, rows, heldTexts, scope, scopeLine, name }) {
  const timeline = view === "timeline";
  const kind = timeline ? "timeline" : "map";
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} className="w-[62rem] max-w-[calc(100vw-2rem)]!">
      <DialogHeader>{timeline ? "Export the timeline" : "Export the citation map"}</DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <div className="overflow-x-auto bg-tone-1 p-4">
          {timeline ? (
            <TimelineFigureSvg rows={rows} scope={scope} title={`Citations per year, ${name}`} scopeLine={scopeLine} />
          ) : (
            <MapFigureSvg rows={rows} heldTexts={heldTexts} title={`Whom ${name} cites`} scopeLine={scopeLine} id="map-export" />
          )}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => (toast(`Saved the ${kind} as SVG with its legend and scope line`), onClose())}>
          <Icon name="download" />
          Save SVG
        </Button>
        <Button variant="primary" onClick={() => (toast(`Saved the ${kind} as a PNG at twice its size, with its legend and scope line`), onClose())}>
          <Icon name="download" />
          Save PNG
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export const scopeLineOf = (result, scope, date = "9 Dec 2026") => [
  `Scope: ${scope.position.length} positions, ${scope.naming.length} namings, ${scope.kinds.length} kinds, self-citations ${scope.self ? "shown" : "hidden"}.`,
  `${scope.from} to ${scope.to}, minimum ${scope.min}, top ${scope.top}.`,
  `${fmt(result.shown)} of ${fmt(result.total)} citations shown. Drawn ${date}.`,
];

export function CitationMapTab({ scope, onScope, harvest, onHarvest, result, onOpenReason, params }) {
  const [subject, setSubject] = useState(params.get("subject") ?? "person");
  const [view, setView] = useState(params.get("view") ?? "map");
  const [against, setAgainst] = useState("0");
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(params.get("export") === "1");
  const current = useMemo(() => subjectView(subject, result), [subject, result]);
  const rows = useMemo(() => withFlags(current.rows, subject, current.result.textsInScope), [current, subject]);
  const aschauer = { name: ASCHAUER.name, short: ASCHAUER.short, rows: ASCHAUER_ROWS };
  const others =
    subject === "person"
      ? [aschauer, { name: SCHOOL_SUBJECT.name, short: SCHOOL_SUBJECT.short, rows: SCHOOL_SUBJECT.rows }]
      : [{ name: SUBJECT.name, short: SUBJECT.short, rows: result.rows }, aschauer];
  const other = others[Number(against)] ?? others[0];
  const comparing = view === "compare";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl label="Subject" inline wrap value={subject} onValueChange={setSubject}>
          {SUBJECTS.map((item) => (
            <Segment key={item.id} value={item.id}>
              {item.label}
            </Segment>
          ))}
        </SegmentedControl>
        <SegmentedControl label="View" inline wrap value={view} onValueChange={setView}>
          <Segment value="map">Map</Segment>
          <Segment value="timeline">Timeline</Segment>
          <Segment value="compare">Comparison</Segment>
        </SegmentedControl>
        <span className="ms-auto flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={comparing} onClick={() => toast("Inserted as Figure 1 in Afterword, frozen 9 Dec 2026 with its data")}>
            <Icon name="plus" />
            Insert into chapter
          </Button>
          <Button size="sm" disabled={comparing} onClick={() => setExporting(true)}>
            <Icon name="download" />
            Export
          </Button>
        </span>
      </div>
      <ScopeBar scope={scope} onScope={onScope} />
      <LeftOutLine result={current.result} onOpen={(key) => onOpenReason(key, subject === "school")} />
      <HarvestLine harvest={harvest} onHarvest={onHarvest} />
      {view === "map" && (
        <section className="flex flex-col gap-4" aria-label="Citation map">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">Whom {current.name} cites</h2>
            <span className="text-sm text-fg-subtle">
              {plural(rows.length, "person", "people")} · {plural(current.heldTexts, "text")} {subject === "person" ? "in scope" : "held"}
            </span>
          </div>
          <ReachMap rows={rows} heldTexts={current.heldTexts} onOpen={setOpen} />
          <MapLegend />
        </section>
      )}
      {view === "timeline" && (
        <section className="flex flex-col gap-4" aria-label="Timeline">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">Citations per cited person per year, {current.name}</h2>
          </div>
          <Timeline rows={rows} scope={scope} />
        </section>
      )}
      {view === "compare" && (
        <section className="flex flex-col gap-4" aria-label="Comparison">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">
              {current.name} and {other.name}
            </h2>
            <SegmentedControl label="Compare with" inline wrap value={against} onValueChange={setAgainst} className="ms-auto">
              {others.map((item, index) => (
                <Segment key={item.name} value={String(index)}>
                  {item.name}
                </Segment>
              ))}
            </SegmentedControl>
          </div>
          <Compare left={rows} right={other.rows} leftShort={current.short} rightShort={other.short} />
        </section>
      )}
      <LedgerSheet row={open} subject={current.name} onClose={() => setOpen(null)} />
      <ExportDialog open={exporting && !comparing} onClose={() => setExporting(false)} view={view} rows={rows} heldTexts={current.heldTexts} scope={scope} scopeLine={scopeLineOf(current.result, scope)} name={current.name} />
    </div>
  );
}
