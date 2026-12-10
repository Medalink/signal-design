import { useMemo, useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, Checkbox, Icon, Input, Menu, MenuContent, MenuItem, MenuTrigger, Segment, SegmentedControl, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../src/react/index.js";
import { fmt, plural } from "./publighter-scope.jsx";
import { FREQUENT_AUTHORS, LIBRARY_KINDS, LIBRARY_RESULTS, LIBRARY_SCOPES, RECENT, SAVED_VIEWS } from "./publighter-research-extra.js";

const KIND_LABEL = Object.fromEntries(LIBRARY_KINDS);
const BIN = 10;
const binOf = (year) => Math.floor(year / BIN) * BIN;
const FIRST_BIN = binOf(Math.min(...LIBRARY_RESULTS.map((item) => item.year)));
const LAST_BIN = binOf(Math.max(...LIBRARY_RESULTS.map((item) => item.year)));
const BINS = Array.from({ length: (LAST_BIN - FIRST_BIN) / BIN + 1 }, (_, index) => FIRST_BIN + index * BIN);

function matches(item, query, scope) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const fields = scope === "full" ? [item.title, item.author, item.snippet] : scope === "meta" ? [item.title, item.kind, String(item.year)] : [item.author];
  const haystack = fields.join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

function Histogram({ items, range, onRange }) {
  const counts = BINS.map((year) => [year, items.filter((item) => binOf(item.year) === year).length]);
  const max = Math.max(...counts.map(([, count]) => count), 1);
  return (
    <div className="overflow-x-auto" role="group" aria-label="Results by year">
      <div className="flex flex-col gap-2" style={{ minWidth: `${counts.length * 2.75 + (counts.length - 1) * 0.25}rem` }}>
        <div className="flex h-24 items-end gap-1">
          {counts.map(([year, count]) => {
            const active = range === null || range === year;
            return (
              <button
                key={year}
                type="button"
                aria-pressed={range === year}
                aria-label={`${year} to ${year + BIN - 1}: ${plural(count, "result")}`}
                title={`${year} to ${year + BIN - 1}: ${plural(count, "result")}`}
                className="relative flex h-full min-w-11 flex-1 items-end"
                onClick={() => onRange(range === year ? null : year)}
              >
                <span className="block w-full" style={{ height: `${count === 0 ? 2 : Math.max(8, (count / max) * 100)}%`, background: active ? "var(--sd-fg)" : "color-mix(in srgb, var(--sd-fg) 22%, transparent)" }} />
              </button>
            );
          })}
        </div>
        <div className="flex gap-1 text-3xs tabular-nums text-fg-faint" aria-hidden="true">
          {counts.map(([year]) => (
            <span key={year} className="min-w-11 flex-1 text-center">
              {year}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LibraryTab({ params }) {
  const [query, setQuery] = useState(params.get("q") ?? "oiled press");
  const [scope, setScope] = useState("full");
  const [kinds, setKinds] = useState(LIBRARY_KINDS.map(([key]) => key));
  const [range, setRange] = useState(null);
  const [view, setView] = useState(null);
  const [picked, setPicked] = useState(["r1", "r2", "r5"]);
  const found = useMemo(() => LIBRARY_RESULTS.filter((item) => kinds.includes(item.kind) && matches(item, query, scope)), [kinds, query, scope]);
  const shown = useMemo(() => found.filter((item) => range === null || binOf(item.year) === range), [found, range]);
  const toggleKind = (key) => setKinds((now) => (now.includes(key) ? now.filter((item) => item !== key) : [...now, key]));
  const togglePick = (id) => setPicked((now) => (now.includes(id) ? now.filter((item) => item !== id) : [...now, id]));
  const chosen = shown.filter((item) => picked.includes(item.id));
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
      <aside className="flex flex-col gap-8" aria-label="Library shortcuts">
        <section className="flex flex-col gap-2" aria-label="Saved views">
          <h2 className="m-0 text-base font-semibold">Saved views</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {SAVED_VIEWS.map((item) => (
              <li key={item.id}>
                <button type="button" className="sd-item w-full items-center justify-between gap-3 py-2 text-start" aria-current={view === item.id ? "true" : undefined} onClick={() => (setView(item.id), setQuery(item.query), setRange(null))}>
                  <span className="min-w-0 break-words text-base">{item.name}</span>
                  <span className="sd-count">{item.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2" aria-label="Authors you open most">
          <h2 className="m-0 text-base font-semibold">Authors you open most</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {FREQUENT_AUTHORS.map((item) => (
              <li key={item.name}>
                <button type="button" className="sd-item w-full items-center justify-between gap-3 py-2 text-start" onClick={() => setQuery(item.name)}>
                  <span className="text-base">{item.name}</span>
                  <span className="text-sm tabular-nums text-fg-subtle">{item.opened} opens</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2" aria-label="Recently added">
          <h2 className="m-0 text-base font-semibold">Recently added</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {RECENT.map((item) => (
              <li key={item.title} className="flex flex-col">
                <span className="text-base">{item.title}</span>
                <span className="text-sm text-fg-subtle">{item.added}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <Input aria-label="Search the library" className="min-w-0 flex-1 basis-64" value={query} onChange={(event) => (setQuery(event.target.value), setView(null))} />
          <SegmentedControl label="Search scope" inline wrap value={scope} onValueChange={setScope}>
            {LIBRARY_SCOPES.map(([key, label]) => (
              <Segment key={key} value={key}>
                {label}
              </Segment>
            ))}
          </SegmentedControl>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kinds">
          {LIBRARY_KINDS.map(([key, label]) => (
            <button key={key} type="button" className="sd-chip" aria-pressed={kinds.includes(key)} onClick={() => toggleKind(key)}>
              {label}
            </button>
          ))}
        </div>
        <section className="flex flex-col gap-2" aria-label="Year histogram">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-base font-semibold">Results by year</h2>
            {range !== null && (
              <Button size="sm" variant="ghost" onClick={() => setRange(null)}>
                Clear {range} to {range + BIN - 1}
              </Button>
            )}
          </div>
          <Histogram items={found} range={range} onRange={setRange} />
        </section>
        <section className="flex flex-col gap-3" aria-label="Results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-base font-semibold">
              {plural(shown.length, "result")}
              {query.trim() !== "" && ` for “${query.trim()}”`}
            </h2>
            <Menu>
              <MenuTrigger>
                <Button size="sm" disabled={chosen.length === 0}>
                  <Icon name="download" />
                  Export {chosen.length} selected
                  <Icon name="chevron-down" />
                </Button>
              </MenuTrigger>
              <MenuContent label="Export format" align="end">
                {["CSV", "BibTeX", "RIS"].map((format) => (
                  <MenuItem key={format} onSelect={() => toast(`Exported ${plural(chosen.length, "item")} as ${format}`)}>
                    {format}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          </div>
          <Table hover>
            <TableHead>
              <TableRow>
                <TableHeader>
                  <span className="sd-sr-only">Select</span>
                </TableHeader>
                <TableHeader>Text</TableHeader>
                <TableHeader>Kind</TableHeader>
                <TableHeader numeric>Year</TableHeader>
                <TableHeader numeric>Opened</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5}>No results. Clear the year or widen the kinds.</TableCell>
                </TableRow>
              )}
              {shown.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Checkbox aria-label={`Select ${item.title}`} checked={picked.includes(item.id)} onChange={() => togglePick(item.id)} />
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-base font-medium">{item.title}</span>
                      <span className="text-sm text-fg-subtle">{item.author}</span>
                      <span className="text-base text-fg-muted">{item.snippet}</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge>{KIND_LABEL[item.kind]}</Badge>
                  </TableCell>
                  <TableCell numeric>{item.year}</TableCell>
                  <TableCell numeric>{fmt(item.opened)}</TableCell>
                </TableRow>
              ))}
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5}>No results in these kinds and years.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </section>
      </div>
    </div>
  );
}
