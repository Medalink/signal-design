import { useMemo, useState } from "react";
import { Badge, Button, Icon, IconButton, Input, Mark, Menu, MenuContent, MenuItem, MenuTrigger, Tree, TreeItem, WeightedBar } from "../src/react/index.js";
import { BOOK, WORD_GOAL } from "./publighter-data.js";

const format = (n) => n.toLocaleString("en-US");
const sceneStatus = (words) => (words >= 1000 ? "success" : words >= 600 ? "pending" : undefined);

/** The binder: filter, the book folder with its chapters and scenes, the manuscript total and the Trash. */
export function Binder({ chapters, trashed, selected, onSelect, onTrash, onRestore }) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState(["book", "ch-1"]);
  const [trashOpen, setTrashOpen] = useState(false);
  const [noAi, setNoAi] = useState(["sc-4-3"]);
  const query = filter.trim().toLowerCase();

  const shown = useMemo(
    () =>
      chapters
        .map((chapter) => ({ ...chapter, scenes: chapter.scenes.filter((scene) => !query || scene.title.toLowerCase().includes(query)) }))
        .filter((chapter) => !query || chapter.scenes.length > 0),
    [chapters, query],
  );
  const scenes = chapters.flatMap((chapter) => chapter.scenes);
  const total = scenes.reduce((sum, scene) => sum + scene.words, 0);
  const open = query ? ["book", ...shown.map((chapter) => chapter.id)] : expanded;

  const choose = (id) => {
    if (scenes.some((scene) => scene.id === id)) return onSelect(id);
    setExpanded((now) => (now.includes(id) ? now.filter((item) => item !== id) : [...now, id]));
  };

  const actions = (scene) => [
    { icon: <Icon name="delete" />, key: "Delete", label: "Move to Trash", onSelect: () => onTrash(scene.id) },
    {
      icon: <Icon name={noAi.includes(scene.id) ? "link" : "unlink"} />,
      key: "F4",
      label: noAi.includes(scene.id) ? "Include in AI" : "Exclude from AI",
      onSelect: () => setNoAi((now) => (now.includes(scene.id) ? now.filter((id) => id !== scene.id) : [...now, scene.id])),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-landmark="binder">
      <div className="flex items-center gap-2 p-3">
        <Input aria-label="Filter documents" className="min-w-0 flex-1" placeholder="Filter" value={filter} onChange={(event) => setFilter(event.target.value)} />
        <Menu>
          <MenuTrigger>
            <IconButton label="New" size="sm" variant="ghost">
              <Icon name="plus" />
            </IconButton>
          </MenuTrigger>
          <MenuContent label="New">
            <MenuItem>New document</MenuItem>
            <MenuItem>New folder</MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Tree label="Documents" selected={selected} onSelectedChange={choose} expanded={open} onExpandedChange={setExpanded}>
          <TreeItem id="book" label={BOOK.title} meta={scenes.length}>
            {shown.map((chapter) => (
              <TreeItem key={chapter.id} id={chapter.id} label={chapter.title} meta={chapter.scenes.length}>
                {chapter.scenes.map((scene) => (
                  <TreeItem
                    key={scene.id}
                    id={scene.id}
                    label={scene.title}
                    icon={<span className="sd-status" data-tone={sceneStatus(scene.words)} aria-hidden="true" />}
                    meta={
                      noAi.includes(scene.id) ? (
                        <>
                          <Badge aria-label="Excluded from AI">No AI</Badge> {format(scene.words)}
                        </>
                      ) : (
                        format(scene.words)
                      )
                    }
                    actions={actions(scene)}
                  />
                ))}
              </TreeItem>
            ))}
          </TreeItem>
        </Tree>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-3 pb-3" data-landmark="manuscript-map">
        <div className="flex items-baseline justify-between text-2xs text-fg-subtle">
          <span>Manuscript</span>
          <span>
            {format(total)} / {format(WORD_GOAL)}
          </span>
        </div>
        <WeightedBar
          goal={WORD_GOAL}
          label={`Manuscript map: ${format(total)} words across ${scenes.length} documents, goal ${format(WORD_GOAL)}`}
          segments={scenes.map((scene) => ({ key: scene.id, weight: scene.words, label: scene.title, state: scene.id === selected ? "current" : undefined }))}
        />
      </div>
      <div className="flex flex-col gap-1 px-2 pb-2" data-landmark="binder-trash">
        <Button variant="ghost" size="sm" className="justify-between" aria-expanded={trashOpen} onClick={() => setTrashOpen(!trashOpen)}>
          <span className="sd-icon-text">
            <Icon name="delete" />
            Trash
          </span>
          <span className="sd-count">{trashed.length}</span>
        </Button>
        {trashOpen && (
          <ul className="m-0 flex max-h-40 list-none flex-col gap-1 overflow-y-auto p-0">
            {trashed.length === 0 && <li className="px-2 text-sm text-fg-subtle">Nothing in the Trash.</li>}
            {trashed.map((scene) => (
              <li key={scene.id} className="flex items-center justify-between gap-2 px-2">
                <span className="min-w-0 truncate text-sm">{scene.title}</span>
                <Button size="sm" variant="ghost" onClick={() => onRestore(scene.id)}>
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The Knowledge tab: the records the book has detected, with how often each is named. */
export function Knowledge({ records, onSelectRecord, current }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" data-landmark="knowledge">
      <p className="m-0 text-sm text-fg-subtle">{records.length} records in this book</p>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {records.map((record) => (
          <li key={record.id}>
            <button type="button" className="sd-item w-full min-w-0 flex-col items-start text-left" aria-current={current === record.id ? "true" : undefined} onClick={() => onSelectRecord(record.id)}>
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate">{record.name}</span>
                <Badge>{record.kind}</Badge>
              </span>
              <span className="text-sm whitespace-normal text-fg-subtle">
                {record.note} Named {record.mentions} times.
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Search tab: a query over the open book, with the hit marked in each excerpt. */
export function SearchPanel({ index }) {
  const [query, setQuery] = useState("bindery");
  const needle = query.trim().toLowerCase();
  const hits = needle ? index.filter((row) => row.text.toLowerCase().includes(needle)) : [];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" data-landmark="sidebar-search">
      <Input aria-label="Search the book" placeholder="Search the book" value={query} onChange={(event) => setQuery(event.target.value)} />
      <p className="m-0 text-sm text-fg-subtle">{needle ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}` : "Type to search every document"}</p>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {hits.map((row) => {
          const at = row.text.toLowerCase().indexOf(needle);
          return (
            <li key={row.id} className="sd-item flex-col items-start">
              <span className="text-sm text-fg-subtle">{row.where}</span>
              <span className="text-sm">
                {row.text.slice(0, at)}
                <Mark kind="find">{row.text.slice(at, at + needle.length)}</Mark>
                {row.text.slice(at + needle.length)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
