import { useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, Dialog, DialogBody, DialogFooter, DialogHeader, Icon, IconButton, Input, Menu, MenuContent, MenuItem, MenuTrigger, Select, Switch } from "../src/react/index.js";
import { PACK } from "./publighter-research-extra.js";

const STATE_TONE = { needed: "warning", "being looked for": "pending", arrived: "success", "not found": "danger" };
const NEXT_STATE = { needed: "being looked for", "being looked for": "arrived" };
const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);
const fileName = (item, number) => `${String(number).padStart(2, "0")} ${item.title.replace(/[:?]/g, "")}.${item.file[0]}`;

function move(list, index, delta) {
  const next = [...list];
  const target = index + delta;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function Section({ section, available, onItems, onTitle }) {
  const [editing, setEditing] = useState(false);
  return (
    <section className="flex flex-col gap-2" aria-label={section.title}>
      <div className="flex items-center justify-between gap-2">
        {editing && !section.auto ? (
          <Input aria-label="Section name" autoFocus value={section.title} onChange={(event) => onTitle(event.target.value)} onBlur={() => setEditing(false)} onKeyDown={(event) => event.key === "Enter" && setEditing(false)} />
        ) : (
          <h3 className="m-0 min-w-0 text-base font-semibold">{section.title}</h3>
        )}
        <span className="flex shrink-0 items-center gap-1">
          <Badge>{section.auto ? "Automatic" : "Yours"}</Badge>
          {!section.auto && (
            <IconButton label="Rename section" size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Icon name="edit" />
            </IconButton>
          )}
        </span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {section.items.map((item, index) => (
          <li key={item.id} className="flex items-start gap-1 bg-tone-1 py-2 ps-3 pe-1">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base font-medium">{item.title}</span>
              <span className="text-sm text-fg-subtle">{item.detail}</span>
              {!item.held && (
                <span className="pt-1">
                  <Badge tone="warning">Not held</Badge>
                </span>
              )}
            </span>
            <span className="flex shrink-0 flex-col">
              <IconButton label={`Move ${item.title} up`} size="sm" variant="ghost" disabled={index === 0} onClick={() => onItems(move(section.items, index, -1))}>
                <Icon name="chevron-up" />
              </IconButton>
              <IconButton label={`Move ${item.title} down`} size="sm" variant="ghost" disabled={index === section.items.length - 1} onClick={() => onItems(move(section.items, index, 1))}>
                <Icon name="chevron-down" />
              </IconButton>
            </span>
          </li>
        ))}
      </ul>
      {!section.auto && available.length > 0 && (
        <div>
          <Menu>
            <MenuTrigger>
              <Button size="sm">
                <Icon name="plus" />
                Add a held text
              </Button>
            </MenuTrigger>
            <MenuContent label="Held texts">
              {available.map((item) => (
                <MenuItem key={item.id} onSelect={() => onItems([...section.items, item])}>
                  {item.title}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
      )}
    </section>
  );
}

function Rebuild({ onApply, onKeep }) {
  const { outdated } = PACK;
  return (
    <section className="flex flex-col gap-3 bg-tone-1 p-3" aria-label="Rebuild preview" data-tone="warning">
      <span className="text-base font-semibold">What a rebuild changes</span>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {outdated.added.map((item) => (
          <li key={item.title} className="flex items-start gap-2">
            <span className="w-4 shrink-0 text-base font-semibold text-success" aria-hidden="true">
              +
            </span>
            <span className="sd-sr-only">Added</span>
            <span className="flex flex-col">
              <span className="text-base">{item.title}</span>
              <span className="text-sm text-fg-subtle">{item.detail}</span>
            </span>
          </li>
        ))}
        {outdated.removed.map((item) => (
          <li key={item.title} className="flex items-start gap-2">
            <span className="w-4 shrink-0 text-base font-semibold text-danger" aria-hidden="true">
              −
            </span>
            <span className="sd-sr-only">Removed</span>
            <span className="flex flex-col">
              <span className="text-base">{item.title}</span>
              <span className="text-sm text-fg-subtle">{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <span className="text-sm text-fg-muted">{outdated.cost}</span>
      <div className="flex gap-2">
        <Button size="sm" onClick={onApply}>
          Apply rebuild
        </Button>
        <Button size="sm" variant="ghost" onClick={onKeep}>
          Keep this pack
        </Button>
      </div>
    </section>
  );
}

function Needed({ rows, onRows }) {
  const patch = (id, change) => onRows(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  return (
    <section className="flex flex-col gap-2" aria-label="Needed list">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-base font-semibold">Needed list</h3>
        <span className="sd-count">{rows.length}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-2 bg-tone-1 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={row.priority === "must" ? "warning" : undefined}>{row.priority === "must" ? "Must-have" : "Optional"}</Badge>
              <Badge tone={STATE_TONE[row.state]}>{capital(row.state)}</Badge>
            </div>
            <span className="text-base font-medium">{row.title}</span>
            <span className="text-sm text-fg-subtle">{row.detail}</span>
            {row.state === "needed" ? (
              <Select aria-label={`How to look for ${row.title}`} value={row.how} onChange={(event) => patch(row.id, { how: event.target.value })}>
                {PACK.routes.map((route) => (
                  <option key={route}>{route}</option>
                ))}
              </Select>
            ) : (
              row.how && <span className="text-sm text-fg-muted">{row.how}</span>
            )}
            <Switch label="Must-have" checked={row.priority === "must"} onChange={(event) => patch(row.id, { priority: event.target.checked ? "must" : "optional" })} />
            <div className="flex flex-wrap gap-2">
              {NEXT_STATE[row.state] && (
                <Button size="sm" onClick={() => patch(row.id, { state: NEXT_STATE[row.state] })}>
                  {row.state === "needed" ? "Look for it" : "Mark as arrived"}
                </Button>
              )}
              {NEXT_STATE[row.state] && (
                <Button size="sm" variant="ghost" onClick={() => patch(row.id, { state: "not found" })}>
                  Mark as not found
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ExportDialog({ open, onClose, sections }) {
  const held = sections.flatMap((section) => section.items).filter((item) => item.held);
  const files = held.map((item, index) => [fileName(item, index + 1), item.file[1]]);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogHeader>Export {PACK.folder.name}</DialogHeader>
      <DialogBody className="flex flex-col gap-3">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {[...files, ["index.csv", "3 KB"]].map(([name, size]) => (
            <li key={name} className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-base">
                <Icon name={name === "index.csv" ? "logs" : "file"} />
                <span className="break-words">{name}</span>
              </span>
              <span className="text-sm tabular-nums text-fg-subtle">{size}</span>
            </li>
          ))}
        </ul>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => (toast(`Exported ${held.length} held files and index.csv to the folder`), onClose())}>
          Choose folder
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function PackPanel({ initialOutdated = true, initialRebuild = false }) {
  const [sections, setSections] = useState(PACK.sections);
  const [outdated, setOutdated] = useState(initialOutdated);
  const [rebuild, setRebuild] = useState(initialRebuild);
  const [needed, setNeeded] = useState(PACK.needed);
  const [exporting, setExporting] = useState(false);
  const patch = (id, change) => setSections((now) => now.map((item) => (item.id === id ? { ...item, ...change } : item)));
  const inPack = new Set(sections.flatMap((section) => section.items.map((item) => item.id)));
  const available = PACK.library.filter((item) => !inPack.has(item.id));
  const applyRebuild = () => {
    const removed = new Set(PACK.outdated.removed.map((item) => item.id));
    setSections((now) =>
      now.map((section) => ({
        ...section,
        items: [...section.items.filter((item) => !removed.has(item.id)), ...PACK.outdated.added.filter((item) => item.section === section.title)],
      })),
    );
    setOutdated(false);
    setRebuild(false);
    toast(`Rebuilt: ${PACK.outdated.added.length} texts added, ${PACK.outdated.removed.length} removed`);
  };
  const addSection = () => setSections((now) => [...now, { id: `mine-${now.length}`, title: "New section", auto: false, items: [] }]);
  return (
    <div className="flex flex-col gap-6" data-landmark="pack-panel">
      <div className="flex flex-col gap-2">
        <h2 className="m-0 text-base font-semibold">Source pack</h2>
        <span className="text-sm text-fg-subtle">
          {PACK.footnote} · {PACK.harvested}
        </span>
        {outdated && (
          <div className="flex flex-wrap items-center gap-2" role="status">
            <Badge tone="warning">Outdated</Badge>
            <span className="text-sm text-fg-muted">{PACK.outdated.since}</span>
            <Button size="sm" aria-expanded={rebuild} onClick={() => setRebuild((now) => !now)}>
              Review rebuild
            </Button>
          </div>
        )}
        {outdated && rebuild && (
          <Rebuild
            onApply={applyRebuild}
            onKeep={() => setRebuild(false)}
          />
        )}
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setExporting(true)}>
            <Icon name="download" />
            Export as folder
          </Button>
          <Button size="sm" variant="ghost" onClick={addSection}>
            <Icon name="plus" />
            Add section
          </Button>
        </div>
      </div>
      {sections.map((section) => (
        <Section key={section.id} section={section} available={available} onItems={(items) => patch(section.id, { items })} onTitle={(title) => patch(section.id, { title })} />
      ))}
      <Needed rows={needed} onRows={setNeeded} />
      <ExportDialog open={exporting} onClose={() => setExporting(false)} sections={sections} />
    </div>
  );
}
