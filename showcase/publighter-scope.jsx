import { useState } from "react";
import { toast } from "../src/js/index.js";
import {
  Badge,
  Button,
  DialogBody,
  DialogFooter,
  DialogHeader,
  Field,
  Icon,
  Input,
  Menu,
  MenuContent,
  MenuItemCheckbox,
  MenuTrigger,
  Select,
  Sheet,
  Switch,
} from "../src/react/index.js";
import {
  CATEGORY_LABEL,
  DEFAULT_SCOPE,
  DEPTHS,
  DEPTH_TINT,
  EVENTS,
  NAMINGS,
  NOT_HELD_WORKS,
  OTHER_TEXTS,
  POSITIONS,
  RAW_REFERENCES,
  SCHOOL_LEFT,
  SCHOOL_SUBJECT,
  SCHOOL_TITLES,
  SUBJECT,
  TEXTS,
  TEXT_KINDS,
  citesBackOf,
  ledgerEntries,
  personById,
  textOf,
} from "./publighter-research-data.js";

export const fmt = (n) => n.toLocaleString("en-US");
export const plural = (n, word, many = `${word}s`) => `${fmt(n)} ${n === 1 ? word : many}`;
const toggle = (list, key) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]);
const YEARS = TEXTS.map((text) => text.year);

export function DepthBar({ depth, label, className = "" }) {
  const total = DEPTHS.reduce((sum, [key]) => sum + depth[key], 0);
  return (
    <span className={`flex h-3 min-w-24 gap-px ${className}`} role="img" aria-label={label}>
      {DEPTHS.map(([key]) =>
        depth[key] > 0 ? <i key={key} className="block h-full" style={{ flexGrow: depth[key], background: `color-mix(in srgb, var(--sd-fg) ${DEPTH_TINT[key]}%, transparent)` }} title={`${CATEGORY_LABEL[key]} ${depth[key]} of ${total}`} /> : null,
      )}
    </span>
  );
}

export function DepthKey() {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm text-fg-subtle" aria-label="Depth legend">
      {DEPTHS.map(([key, label]) => (
        <li key={key} className="inline-flex items-center gap-2">
          <i className="block size-3" style={{ background: `color-mix(in srgb, var(--sd-fg) ${DEPTH_TINT[key]}%, transparent)` }} />
          {label}
        </li>
      ))}
    </ul>
  );
}

function Chip({ pressed, onClick, children }) {
  return (
    <button type="button" className="sd-chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

export function ScopeBar({ scope, onScope }) {
  const set = (patch) => onScope({ ...scope, ...patch });
  return (
    <section className="flex flex-col gap-4 bg-tone-1 p-4" aria-label="Scope">
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="flex flex-col gap-2" role="group" aria-label="Position">
          <span className="text-sm font-medium text-fg-muted">Position</span>
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map(([key, label]) => (
              <Chip key={key} pressed={scope.position.includes(key)} onClick={() => set({ position: toggle(scope.position, key) })}>
                {label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2" role="group" aria-label="Naming">
          <span className="text-sm font-medium text-fg-muted">Naming</span>
          <div className="flex flex-wrap gap-2">
            {NAMINGS.map(([key, label]) => (
              <Chip key={key} pressed={scope.naming.includes(key)} onClick={() => set({ naming: toggle(scope.naming, key) })}>
                {label}
              </Chip>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <Field label="Text kind">
          <Menu>
            <MenuTrigger>
              <Button size="sm">
                {scope.kinds.length === TEXT_KINDS.length ? "All 9 kinds" : `${scope.kinds.length} of 9 kinds`}
                <Icon name="chevron-down" />
              </Button>
            </MenuTrigger>
            <MenuContent label="Text kind">
              {TEXT_KINDS.map(([key, label]) => (
                <MenuItemCheckbox key={key} checked={scope.kinds.includes(key)} hint={fmt(TEXTS.filter((text) => text.kind === key).length)} onCheckedChange={() => set({ kinds: toggle(scope.kinds, key) })}>
                  {label}
                </MenuItemCheckbox>
              ))}
            </MenuContent>
          </Menu>
        </Field>
        <div className="flex items-end gap-2">
          <Field label="From year">
            <Select value={scope.from} onChange={(event) => set({ from: Number(event.target.value), to: Math.max(scope.to, Number(event.target.value)) })}>
              {YEARS.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </Select>
          </Field>
          <Field label="To year">
            <Select value={scope.to} onChange={(event) => set({ to: Number(event.target.value), from: Math.min(scope.from, Number(event.target.value)) })}>
              {YEARS.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Minimum citations">
          <Input type="number" min={1} className="w-24" value={scope.min} onChange={(event) => set({ min: Math.max(1, Number(event.target.value) || 1) })} />
        </Field>
        <Field label="Top">
          <Select value={scope.top} onChange={(event) => set({ top: Number(event.target.value) })}>
            {[5, 10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} people
              </option>
            ))}
          </Select>
        </Field>
        <div className="pb-2">
          <Switch label="Show self-citations" checked={scope.self} onChange={(event) => set({ self: event.target.checked })} />
        </div>
        <Button size="sm" variant="ghost" className="mb-1" onClick={() => onScope(DEFAULT_SCOPE)}>
          Reset scope
        </Button>
      </div>
    </section>
  );
}

const REASONS = [
  ["unresolved", (n) => plural(n, "unresolved reference"), "Unresolved references"],
  ["refOnly", (n) => `${fmt(n)} only in a reference list`, "Found only in a reference list"],
  ["kinds", (n) => `${fmt(n)} in excluded kinds`, "Citations in excluded kinds"],
  ["self", (n) => `${fmt(n)} ${n === 1 ? "self-citation" : "self-citations"} hidden`, "Hidden self-citations"],
  ["nameCheck", null, "Texts the name check dropped"],
  ["knownNotHeld", null, "Works known but not held"],
  ["narrowed", (n) => `${fmt(n)} outside the filters above`, "Outside the filters above"],
];

const schoolMembers = SCHOOL_SUBJECT.rows.map((row) => row.person?.name ?? personById(row.id).name);

function schoolLeftRows(reason) {
  const titled = (list, secondary) => list.map((text, index) => ({ primary: text.title, secondary: secondary(text, index) }));
  if (reason === "unresolved") return RAW_REFERENCES.map((raw, index) => ({ primary: raw, secondary: `${SCHOOL_TITLES[index % SCHOOL_TITLES.length].title}, ${SCHOOL_TITLES[index % SCHOOL_TITLES.length].year}` }));
  if (reason === "refOnly") return titled(SCHOOL_TITLES, (text, index) => `${text.year}, reference list names ${schoolMembers[index % schoolMembers.length]}`);
  if (reason === "kinds") return titled(SCHOOL_TITLES.slice(0, 3), (text) => `${text.year}, magazine`);
  if (reason === "self") return titled(SCHOOL_TITLES, (text) => `${text.year}, cites its own author`);
  if (reason === "nameCheck") return titled(SCHOOL_TITLES.slice(3, 5), (text) => `${text.year}, by a namesake`);
  if (reason === "knownNotHeld") return NOT_HELD_WORKS.map((title) => ({ primary: title, secondary: "Known from the external index, no edition held" }));
  return [{ primary: "Years, naming, position, minimum and top", secondary: "Excluded by the scope above" }];
}

function leftOutRows(reason, scope, school) {
  if (school) return schoolLeftRows(reason);
  if (reason === "unresolved") return RAW_REFERENCES.map((raw, index) => ({ primary: raw, secondary: `${TEXTS[index * 2 % TEXTS.length].title}, ${TEXTS[index * 2 % TEXTS.length].year}` }));
  if (reason === "refOnly") return EVENTS.filter((event) => event.position === "list").slice(0, 10).map((event) => ({ primary: personById(event.personId).name, secondary: `${textOf(event.textId).title}, ${textOf(event.textId).year}, reference list` }));
  if (reason === "kinds") return TEXTS.filter((text) => !scope.kinds.includes(text.kind)).map((text) => ({ primary: text.title, secondary: `${text.year}, ${text.kind}, ${EVENTS.filter((event) => event.textId === text.id && event.position !== "list" && event.personId !== SUBJECT.id).length} citations` }));
  if (reason === "self") return EVENTS.filter((event) => event.personId === SUBJECT.id).map((event) => ({ primary: textOf(event.textId).title, secondary: `${textOf(event.textId).year}, cites ${SUBJECT.name}` }));
  if (reason === "nameCheck") return OTHER_TEXTS.map((text) => ({ primary: text.title, secondary: `${text.year}, ${text.by}, ${EVENTS.filter((event) => event.textId === text.id).length} citations` }));
  if (reason === "knownNotHeld") return NOT_HELD_WORKS.map((title) => ({ primary: title, secondary: "Known from the external index, no edition held" }));
  return [{ primary: "Years, naming, position, minimum and top", secondary: "Excluded by the scope above" }];
}

export function LeftOutLine({ result, onOpen }) {
  const counts = { ...result.left, knownNotHeld: result.knownNotHeld };
  const labelOf = {
    nameCheck: (n) => `${plural(result.strictDropped, "text")} dropped by the name check, ${plural(n, "citation")}`,
    knownNotHeld: (n) => `${plural(n, "work")} known but not held`,
  };
  return (
    <div className="m-0 flex flex-wrap items-baseline gap-x-1 gap-y-1 text-base" role="group" aria-label="What this scope left out">
      <span className="font-medium">
        Shown {fmt(result.shown)} of {fmt(result.total)} citations.
      </span>
      <span className="text-fg-subtle">Left out:</span>
      {REASONS.map(([key, text], index) => {
        const n = counts[key];
        if (key === "narrowed" && n === 0) return null;
        const label = (labelOf[key] ?? text)(n);
        return (
          <span key={key} className="inline-flex items-baseline">
            <Button variant="link" size="sm" disabled={n === 0} onClick={() => onOpen(key)}>
              {label}
            </Button>
            {index < REASONS.length - 1 && !(key === "knownNotHeld" && counts.narrowed === 0) ? <span aria-hidden="true">·</span> : null}
          </span>
        );
      })}
    </div>
  );
}

export function LeftOutSheet({ target, scope, result, onClose }) {
  const reason = target?.key ?? null;
  const school = Boolean(target?.school);
  const spec = REASONS.find(([key]) => key === reason);
  const rows = reason ? leftOutRows(reason, scope, school) : [];
  const counts = school ? SCHOOL_LEFT : { ...result.left, knownNotHeld: result.knownNotHeld };
  const count = reason ? counts[reason] : 0;
  return (
    <Sheet open={Boolean(reason)} onOpenChange={(open) => !open && onClose()}>
      <DialogHeader>{spec ? spec[2] : "Left out"}</DialogHeader>
      <DialogBody className="flex flex-col gap-3">
        {rows.length < count && <p className="m-0 text-base text-fg-muted">Showing {rows.length} of {fmt(count)}.</p>}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map((row, index) => (
            <li key={`${row.primary}-${index}`} className="flex flex-col">
              <span className="text-base font-medium">{row.primary}</span>
              <span className="text-sm text-fg-subtle">{row.secondary}</span>
            </li>
          ))}
        </ul>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose}>Close</Button>
      </DialogFooter>
    </Sheet>
  );
}

export function HarvestLine({ harvest, onHarvest }) {
  const running = harvest.state === "running";
  return (
    <div className="flex flex-col gap-3 bg-tone-1 px-4 py-3" role="status" aria-label="Last harvest">
      <div className="flex flex-col">
        <span className="text-base font-medium">Last harvested 7 Nov 2026, 09:14</span>
        <span className="text-sm text-fg-subtle">14 texts · 12 read by parser at no cost, 2 by a model pass for $0.38 · cap $2.00 per run</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Switch label="Harvest new texts in this scope as they are added" checked={harvest.auto} onChange={(event) => onHarvest({ ...harvest, auto: event.target.checked })} />
        {running ? (
          <div className="flex items-center gap-3">
            <span className="text-sm text-fg-muted">Reading text 2 of 3 · $0.09 of $2.00</span>
            <Button size="sm" tone="danger" onClick={() => (onHarvest({ ...harvest, state: "stopped" }), toast("Harvest stopped. 1 new text added to the ledger."))}>
              <Icon name="pause" />
              Stop
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-sm text-fg-muted">Stopped with 1 of 3 new texts read</span>
            <Button size="sm" onClick={() => onHarvest({ ...harvest, state: "running" })}>
              Resume
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function LedgerSheet({ row, subject = SUBJECT.name, onClose }) {
  const entries = row ? ledgerEntries(row, 8) : [];
  return (
    <Sheet open={Boolean(row)} onOpenChange={(open) => !open && onClose()}>
      <DialogHeader>{row ? `${row.person.name} cited by ${subject}` : "Ledger"}</DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        {row && (
          <>
            <p className="m-0 text-base text-fg-muted">
              {plural(row.total, "citation")} in {plural(row.textCount, "text")}, {row.first} to {row.last}. Showing {entries.length} of {fmt(row.total)}.
            </p>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {entries.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-medium">
                      {entry.text.title}, {entry.text.year}
                    </span>
                    <Badge>{CATEGORY_LABEL[entry.depth]}</Badge>
                  </div>
                  <span className="text-sm text-fg-subtle">
                    {entry.position} · {entry.locator}
                  </span>
                  <p className="m-0 text-base">{entry.sentence}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose}>Close</Button>
      </DialogFooter>
    </Sheet>
  );
}

export function CitesBack({ person }) {
  const back = citesBackOf(person);
  if (back.state === "unknown") return <span className="text-fg-subtle">not known</span>;
  return (
    <span className="flex flex-col">
      <span className="font-medium tabular-nums">{fmt(back.n)}</span>
      {back.n > 0 && (
        <span className="text-sm text-fg-subtle">
          held {back.held}
          {back.index !== null ? ` · index ${back.index}` : ""}
        </span>
      )}
    </span>
  );
}

