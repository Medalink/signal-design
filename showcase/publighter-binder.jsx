import { useEffect, useMemo, useRef, useState } from "react";
import { hotkeys, toast } from "../src/js/index.js";
import { Badge, Button, Dialog, DialogBody, DialogFooter, DialogHeader, Field, HoverCard, HoverCardHost, Icon, IconButton, Input, Mark, Menu, MenuContent, MenuItem, MenuItemRadio, MenuRadioGroup, MenuSeparator, MenuTrigger, Select } from "../src/react/index.js";
import { useControllable } from "../src/react/util.js";
import { BOOK, DEFAULT_COLOR_MAP, WORD_GOAL, flattenTreeScenes, folderIdsWithin, hierarchyRoleOf, locateNode, sceneMonogram, shortFolderName, toneOf, treeFromChapters } from "./publighter-data.js";
import { PreviewCard } from "./publighter-card.jsx";

const format = (n) => n.toLocaleString("en-US");

function folderOptions(tree) {
  const options = [];
  const visit = (node, depth) => {
    if (node.kind === "scene") return;
    if (node.id !== BOOK.id) options.push({ id: node.id, title: node.title, depth, count: flattenTreeScenes(node).length });
    node.children.forEach((child) => visit(child, node.id === BOOK.id ? depth : depth + 1));
  };
  visit(tree, 0);
  return options;
}

function SceneActionItems({ scene, ctx }) {
  const excluded = ctx.noAi.includes(scene.id);
  const copyTitle = () => {
    navigator.clipboard?.writeText(scene.title).catch(() => {});
    toast(`Copied “${scene.title}”`);
  };
  return (
    <>
      <div className="sd-menu-tiles" role="group" aria-label="Quick actions">
        <MenuItem aria-keyshortcuts="Enter" onSelect={() => ctx.onSelect(scene.id)}>
          <Icon name="file" />
          Open
          <kbd>↵</kbd>
        </MenuItem>
        <MenuItem aria-keyshortcuts="I" onSelect={() => ctx.onToggleNoAi(scene.id)}>
          <Icon name={excluded ? "link" : "unlink"} />
          {excluded ? "Use AI" : "No AI"}
          <kbd>I</kbd>
        </MenuItem>
        <MenuItem aria-keyshortcuts="C" onSelect={copyTitle}>
          <Icon name="copy" />
          Copy
          <kbd>C</kbd>
        </MenuItem>
      </div>
      <div className="sd-menu-tiles" role="group" aria-label="Move">
        <MenuItem aria-keyshortcuts="Alt+ArrowUp" title="Alt+↑" onSelect={() => ctx.onStep(scene.id, -1)}>
          <Icon name="chevron-up" />
          Up
        </MenuItem>
        <MenuItem aria-keyshortcuts="Alt+ArrowDown" title="Alt+↓" onSelect={() => ctx.onStep(scene.id, 1)}>
          <Icon name="chevron-down" />
          Down
        </MenuItem>
        <MenuItem onSelect={() => ctx.openMoveTo(scene.id)}>
          <Icon name="forward" />
          Move to…
        </MenuItem>
      </div>
      <MenuSeparator />
      <MenuItem aria-keyshortcuts="F2" onSelect={() => ctx.startRename(scene.id)}>
        <Icon name="edit" />
        <span>Rename</span>
        <kbd className="sd-kbd ms-auto">F2</kbd>
      </MenuItem>
      <MenuItem onSelect={() => ctx.onToggleNote(scene.id)}>
        <Icon name={scene.note ? "book" : "pin"} />
        <span>{scene.note ? "Mark as chapter" : "Mark as note"}</span>
      </MenuItem>
      <MenuSeparator />
      <MenuRadioGroup label="Status" value={scene.status} onValueChange={(status) => ctx.onStatus(scene.id, status)}>
        <MenuItemRadio value="outline">Outline</MenuItemRadio>
        <MenuItemRadio value="draft">Draft</MenuItemRadio>
        <MenuItemRadio value="done">Done</MenuItemRadio>
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuItem tone={toneOf(ctx.colorMap.danger)} aria-keyshortcuts="Delete" onSelect={() => ctx.onTrash(scene.id)}>
        <Icon name="delete" />
        <span>Move to Trash</span>
        <kbd className="sd-kbd ms-auto">Del</kbd>
      </MenuItem>
    </>
  );
}

function FolderActionItems({ folder, ctx }) {
  const excluded = ctx.noAi.includes(folder.id);
  return (
    <>
      <div className="sd-menu-tiles" role="group" aria-label="Move">
        <MenuItem aria-keyshortcuts="Alt+ArrowUp" title="Alt+↑" onSelect={() => ctx.onStep(folder.id, -1)}>
          <Icon name="chevron-up" />
          Up
        </MenuItem>
        <MenuItem aria-keyshortcuts="Alt+ArrowDown" title="Alt+↓" onSelect={() => ctx.onStep(folder.id, 1)}>
          <Icon name="chevron-down" />
          Down
        </MenuItem>
        <MenuItem onSelect={() => ctx.openMoveTo(folder.id)}>
          <Icon name="forward" />
          Move to…
        </MenuItem>
      </div>
      <MenuSeparator />
      <MenuItem aria-keyshortcuts="F2" onSelect={() => ctx.startRename(folder.id)}>
        <Icon name="edit" />
        <span>Rename</span>
        <kbd className="sd-kbd ms-auto">F2</kbd>
      </MenuItem>
      <MenuItem aria-keyshortcuts="F3" onSelect={() => ctx.onReadFolder(folder.id)}>
        <Icon name="book" />
        <span>Read as one manuscript</span>
        <kbd className="sd-kbd ms-auto">F3</kbd>
      </MenuItem>
      <MenuItem aria-keyshortcuts="F6" onSelect={() => ctx.onShareFolder(folder.id)}>
        <Icon name="people" />
        <span>Share with other writers</span>
        <kbd className="sd-kbd ms-auto">F6</kbd>
      </MenuItem>
      <MenuItem aria-keyshortcuts="F4" onSelect={() => ctx.onToggleNoAi(folder.id)}>
        <Icon name={excluded ? "link" : "unlink"} />
        <span>{excluded ? "Include in AI" : "Exclude from AI"}</span>
        <kbd className="sd-kbd ms-auto">F4</kbd>
      </MenuItem>
      <MenuSeparator />
      <MenuItem tone={toneOf(ctx.colorMap.danger)} aria-keyshortcuts="Delete" onSelect={() => ctx.onTrash(folder.id)}>
        <Icon name="delete" />
        <span>Move to Trash</span>
        <kbd className="sd-kbd ms-auto">Del</kbd>
      </MenuItem>
    </>
  );
}

function SceneStatus({ scene, colorMap = DEFAULT_COLOR_MAP }) {
  if (scene.status === "done") {
    const tone = toneOf(colorMap.done);
    return (
      <span className={`inline-flex items-center gap-1 font-medium ${tone ? "text-(--tone)" : "text-fg"}`} data-tone={tone}>
        <Icon name="check" />
        Done
      </span>
    );
  }
  if (scene.status === "draft") {
    const tone = toneOf(colorMap.draft);
    return (
      <span className={`inline-flex items-center gap-1 font-medium ${tone ? "text-(--tone)" : "text-fg-muted"}`} data-tone={tone}>
        <span className="sd-status" data-tone={tone} aria-hidden="true" />
        Draft
      </span>
    );
  }
  const outlineTone = toneOf(colorMap.outline);
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${outlineTone ? "text-(--tone)" : "text-fg-subtle"}`} data-tone={outlineTone}>
      <span className="sd-dot" data-tone={outlineTone} aria-hidden="true" />
      Outline
    </span>
  );
}

function SceneHoverDetail({ scene, excluded, colorMap = DEFAULT_COLOR_MAP }) {
  const fullPath = [BOOK.title, ...scene.path].join(" › ");
  const aiTone = toneOf(colorMap.ai);
  const statusTone = scene.status === "done" ? colorMap.done : scene.status === "draft" ? colorMap.draft : colorMap.outline;
  const statusLabel = scene.status === "done" ? "Done" : scene.status === "draft" ? "Draft" : "Outline";
  return (
    <PreviewCard
      tone={statusTone}
      kicker={fullPath}
      title={scene.title}
      badge={statusLabel}
      className="w-[24rem] max-w-[min(26rem,calc(100vw-16px))]"
      footer={
        <>
          <span className="font-medium text-fg tabular-nums">{format(scene.words)} words</span>
          <span aria-hidden="true">·</span>
          {excluded ? (
            <Badge tone={toneOf(colorMap.attention)}>Excluded from AI</Badge>
          ) : (
            <span className={`inline-flex items-center gap-1 ${aiTone ? "text-(--tone)" : "text-fg-muted"}`} data-tone={aiTone}>
              <Icon name="sparkle" />
              Included in AI
            </span>
          )}
        </>
      }
    >
      {scene.excerpt && <p className="m-0 border-s-2 border-line-strong ps-3 text-sm text-fg-muted">{scene.excerpt}</p>}
    </PreviewCard>
  );
}

function RenameField({ title, label, onDone, className = "" }) {
  const [draft, setDraft] = useState(title);
  const finish = (save) => onDone(save && draft.trim() !== "" && draft.trim() !== title ? draft.trim() : null);
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        finish(true);
      }}
    >
      <Input
        autoFocus
        aria-label={label}
        className="w-full"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          finish(false);
        }}
      />
    </form>
  );
}

function SceneRow({ scene, ctx }) {
  const current = ctx.selected === scene.id;
  const excluded = ctx.noAi.includes(scene.id) || scene.pathIds.some((id) => ctx.noAi.includes(id));
  const { colorMap } = ctx;
  const sceneTone = toneOf(colorMap.scene);
  const aiTone = toneOf(colorMap.ai);
  const drop = ctx.dropAt?.id === scene.id ? ctx.dropAt.side : null;
  const keys = (event) => {
    const handled = {
      F2: () => ctx.startRename(scene.id),
      F4: () => ctx.onToggleNoAi(scene.id),
      Delete: () => ctx.onTrash(scene.id),
      ArrowUp: event.altKey ? () => ctx.onStep(scene.id, -1) : null,
      ArrowDown: event.altKey ? () => ctx.onStep(scene.id, 1) : null,
    }[event.key];
    if (!handled) return;
    event.preventDefault();
    handled();
  };
  return (
    <li className="relative">
      {drop && <span aria-hidden="true" className={`pointer-events-none absolute inset-x-1 z-10 h-[2px] bg-fg ${drop === "before" ? "-top-px" : "-bottom-px"}`} />}
      {ctx.renaming === scene.id ? (
        <div className="flex flex-col gap-1 bg-raised px-2.5 py-2.5">
          <span className="text-2xs text-fg-subtle">Rename</span>
          <RenameField title={scene.title} label={`Rename ${scene.title}`} onDone={(title) => ctx.finishRename(scene.id, title)} />
        </div>
      ) : (
        <button
          type="button"
          draggable
          className={`group flex w-full flex-col gap-1 px-2.5 py-2.5 text-left transition-colors hover:bg-raised${current ? " bg-raised" : ""}${ctx.dragId === scene.id ? " opacity-50" : ""}`}
          aria-current={current ? "true" : undefined}
          aria-keyshortcuts="F2 F4 Delete Alt+ArrowUp Alt+ArrowDown"
          onClick={() => (ctx.hidePreview(true), ctx.onSelect(scene.id))}
          onContextMenu={(event) => (ctx.hidePreview(true), ctx.openMenu(event, scene.id))}
          onKeyDown={keys}
          onPointerEnter={(event) => (ctx.setHovered(scene.id), event.pointerType !== "touch" && ctx.schedulePreview(event, scene, excluded))}
          onPointerMove={(event) => event.pointerType !== "touch" && ctx.movePreview(event)}
          onPointerLeave={(event) => (ctx.setHovered(null), event.pointerType !== "touch" && ctx.hidePreview(false))}
          onPointerDown={() => ctx.hidePreview(true)}
          onDragStart={(event) => {
            ctx.hidePreview(true);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", scene.title);
            ctx.setDragId(scene.id);
          }}
          onDragOver={(event) => {
            if (!ctx.dragId || ctx.dragId === scene.id) return;
            event.preventDefault();
            const box = event.currentTarget.getBoundingClientRect();
            const side = event.clientY < box.top + box.height / 2 ? "before" : "after";
            if (ctx.dropAt?.id !== scene.id || ctx.dropAt.side !== side) ctx.setDropAt({ id: scene.id, side });
          }}
          onDrop={(event) => {
            event.preventDefault();
            ctx.dropOn(scene.id);
          }}
          onDragEnd={ctx.endDrag}
          data-scene-id={scene.id}
        >
          <span className="flex w-full min-w-0 items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="sd-badge shrink-0 font-data tabular-nums text-3xs">
                {sceneMonogram(scene)}
              </span>
              <span className="min-w-0 truncate text-2xs text-fg-subtle">
                {scene.path.length > 0 ? (
                  scene.path.map((segment, index) => {
                    const segTone = toneOf(colorMap[hierarchyRoleOf(segment, index)]);
                    return (
                      <span key={`${segment}-${index}`}>
                        {index > 0 && <span className="text-fg-faint"> / </span>}
                        <span data-tone={segTone} className={segTone ? "text-(--tone)" : undefined}>
                          {shortFolderName(segment)}
                        </span>
                      </span>
                    );
                  })
                ) : (
                  <span data-tone={toneOf(colorMap.book)} className={toneOf(colorMap.book) ? "text-(--tone)" : undefined}>
                    {BOOK.title}
                  </span>
                )}
              </span>
            </span>
            <span className="ms-auto flex shrink-0 items-center gap-1 text-2xs">
              <SceneStatus scene={scene} colorMap={colorMap} />
            </span>
          </span>
          <span
            data-tone={sceneTone}
            className={
              sceneTone
                ? `line-clamp-2 break-words text-base leading-snug text-(--tone) ${current ? "font-semibold" : "font-medium"}`
                : current
                  ? "line-clamp-2 break-words text-base font-semibold leading-snug text-fg"
                  : "line-clamp-2 break-words text-base font-medium leading-snug text-fg-muted group-hover:text-fg"
            }
          >
            {scene.title}
          </span>
          <span className="flex w-full min-w-0 items-center justify-between gap-2 text-2xs text-fg-subtle tabular-nums">
            <span className="inline-flex items-center gap-2">
              {format(scene.words)} words
              {scene.note && <Badge>Note</Badge>}
            </span>
            {excluded ? (
              <Badge tone={toneOf(colorMap.attention)}>No AI</Badge>
            ) : (
              <span data-tone={ctx.aiConnected ? aiTone : undefined} className={ctx.aiConnected && aiTone ? "inline-flex shrink-0 text-(--tone)" : "inline-flex shrink-0 text-fg-faint"}>
                <Icon name="sparkle" />
              </span>
            )}
          </span>
        </button>
      )}
    </li>
  );
}

function MoveToDialog({ node, tree, onMove, onClose }) {
  const folders = useMemo(() => folderOptions(tree), [tree]);
  const blocked = useMemo(() => (node ? folderIdsWithin(node) : []), [node]);
  const [target, setTarget] = useState(BOOK.id);
  return (
    <Dialog open={node !== null} onOpenChange={(open) => !open && onClose()} unmountOnClose>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onMove(node.id, { into: target });
          onClose();
        }}
      >
        <DialogHeader>Move “{node?.title}”</DialogHeader>
        <DialogBody>
          <Field label="Move to">
            <Select value={target} onChange={(event) => setTarget(event.target.value)}>
              <option value={BOOK.id}>Top level</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id} disabled={blocked.includes(folder.id)}>
                  {`${"  ".repeat(folder.depth)}${folder.title}${blocked.includes(folder.id) ? " (a folder cannot move into itself)" : ""}`}
                </option>
              ))}
            </Select>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Move
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function ManuscriptMeter({ scenes, total, goal, colorMap }) {
  const stats = scenes.reduce(
    (acc, scene) => {
      acc[scene.status].count += 1;
      acc[scene.status].words += scene.words;
      return acc;
    },
    { done: { count: 0, words: 0 }, draft: { count: 0, words: 0 }, outline: { count: 0, words: 0 } },
  );
  const pct = goal > 0 ? Math.min(100, Math.round((total / goal) * 100)) : 0;
  const remaining = Math.max(0, goal - total);
  const scale = Math.max(goal, total, 1);
  const doneTone = toneOf(colorMap.done);
  const draftTone = toneOf(colorMap.draft);
  const outlineTone = toneOf(colorMap.outline);
  const donePct = (stats.done.words / scale) * 100;
  const draftPct = (stats.draft.words / scale) * 100;
  const outlinePct = (stats.outline.words / scale) * 100;
  return (
    <div className="flex shrink-0 flex-col gap-2 bg-tone-0 px-4 pt-3 pb-2.5 shadow-(--sd-edge-above)" data-landmark="manuscript-map">
      <div className="flex items-baseline justify-between gap-2 text-2xs tabular-nums">
        <span className="flex items-baseline gap-2">
          <span className="font-medium text-fg">Manuscript</span>
          <span className="text-fg-subtle">{pct}%</span>
        </span>
        <span className="text-fg-subtle">
          <span className="text-fg">{format(total)}</span> / {format(goal)}
        </span>
      </div>
      <HoverCard
        side="top"
        align="start"
        openDelay={70}
        closeDelay={100}
        label="Manuscript progress breakdown"
        className="p-0!"
        content={
          <PreviewCard
            tone={doneTone}
            kicker="Manuscript goal"
            title={`${format(total)} / ${format(goal)}`}
            badge={`${pct}%`}
            footer={remaining > 0 ? `${format(remaining)} words left to reach your goal` : "Manuscript goal reached"}
            className="min-w-[19rem]"
          >
            <div className="flex flex-col gap-1.5 tabular-nums">
              <div className="flex items-center justify-between gap-6">
                <span className={`inline-flex items-center gap-2 ${doneTone ? "text-(--tone)" : "text-fg"}`} data-tone={doneTone}>
                  <span className="sd-dot" data-tone={doneTone} aria-hidden="true" />
                  Done ({stats.done.count})
                </span>
                <span className="font-medium text-fg">{format(stats.done.words)} words</span>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span className={`inline-flex items-center gap-2 ${draftTone ? "text-(--tone)" : "text-fg"}`} data-tone={draftTone}>
                  <span className="sd-status" data-tone={draftTone} aria-hidden="true" />
                  Draft ({stats.draft.count})
                </span>
                <span className="font-medium text-fg">{format(stats.draft.words)} words</span>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span className={`inline-flex items-center gap-2 ${outlineTone ? "text-(--tone)" : "text-fg-subtle"}`} data-tone={outlineTone}>
                  <span className="sd-dot" data-tone={outlineTone} aria-hidden="true" />
                  Outline ({stats.outline.count})
                </span>
                <span className="font-medium text-fg">{format(stats.outline.words)} words</span>
              </div>
            </div>
          </PreviewCard>
        }
      >
        <div
          tabIndex={0}
          role="progressbar"
          aria-label={`Manuscript progress: ${format(total)} of ${format(goal)} words (${pct}%)`}
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={total}
          className="flex h-2 w-full overflow-hidden bg-tone-2"
        >
          {stats.done.words > 0 && (
            <span data-tone={doneTone} className={doneTone ? "h-full bg-(--tone)" : "h-full bg-fg"} style={{ width: `${donePct}%` }} />
          )}
          {stats.draft.words > 0 && (
            <span data-tone={draftTone} className={draftTone ? "h-full bg-(--tone)" : "h-full bg-fg-muted"} style={{ width: `${draftPct}%` }} />
          )}
          {stats.outline.words > 0 && (
            <span data-tone={outlineTone} className={outlineTone ? "h-full bg-(--tone)" : "h-full bg-fg-faint"} style={{ width: `${outlinePct}%` }} />
          )}
        </div>
      </HoverCard>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xs text-fg-subtle tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="sd-dot" data-tone={doneTone} aria-hidden="true" />
          Done {stats.done.count}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="sd-status" data-tone={draftTone} aria-hidden="true" />
          Draft {stats.draft.count}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="sd-dot" data-tone={outlineTone} aria-hidden="true" />
          Outline {stats.outline.count}
        </span>
      </div>
    </div>
  );
}

/** The binder: a filter, a folder scope, a calm list of scenes, the manuscript total and the Trash. */
export function Binder({
  chapters,
  tree,
  goal = WORD_GOAL,
  trashed,
  selected,
  onSelect,
  onTrash,
  onRestore,
  onDeleteForever,
  onRename,
  onStatus,
  onToggleNote,
  onMove,
  onStep,
  onCreate,
  onReadFolder,
  onShareFolder,
  noAi: noAiProp,
  onToggleNoAi,
  aiConnected = false,
  colorMap = DEFAULT_COLOR_MAP,
  filterRef,
}) {
  const [filter, setFilter] = useState("");
  const [scope, setScope] = useState(BOOK.id);
  const [trashOpen, setTrashOpen] = useState(false);
  const [innerNoAi, setInnerNoAi] = useState(["sc-4-3"]);
  const [menu, setMenu] = useState({ open: false, anchor: undefined, id: null });
  const [renaming, setRenaming] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dropAt, setDropAt] = useState(null);
  const [moveId, setMoveId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const preview = useRef(null);
  const hoverTimer = useRef(0);
  const hoveredId = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const previewOpen = useRef(false);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const query = filter.trim().toLowerCase();
  const noAi = noAiProp ?? innerNoAi;
  const source = useMemo(() => tree ?? treeFromChapters(chapters), [tree, chapters]);
  const scenes = useMemo(() => flattenTreeScenes(source), [source]);
  const folders = useMemo(() => folderOptions(source), [source]);
  const manuscript = scenes.filter((scene) => !scene.note);
  const total = manuscript.reduce((sum, scene) => sum + scene.words, 0);
  const scopeFolder = folders.find((folder) => folder.id === scope);
  const matches = scenes.filter((scene) => (scope === BOOK.id || scene.pathIds.includes(scope)) && scene.title.toLowerCase().includes(query));

  const toggleNoAi = (id) => {
    if (onToggleNoAi) return onToggleNoAi(id);
    setInnerNoAi((now) => (now.includes(id) ? now.filter((item) => item !== id) : [...now, id]));
  };
  useEffect(() => {
    const targetSceneId = () => {
      if (menu.open && menu.id) return menu.id;
      const focused = document.activeElement?.closest?.("[data-scene-id]")?.getAttribute("data-scene-id");
      return focused || hoveredId.current || selected;
    };
    return hotkeys({
      i: () => {
        const id = targetSceneId();
        if (!id) return;
        const target = scenes.find((item) => item.id === id);
        if (!target) return;
        if (menu.open) setMenu((now) => ({ ...now, open: false }));
        toggleNoAi(id);
        toast(noAi.includes(id) ? `Included “${target.title}” in AI` : `Excluded “${target.title}” from AI`);
      },
      c: () => {
        const id = menu.open ? menu.id : document.activeElement?.closest?.("[data-scene-id]")?.getAttribute("data-scene-id") || hoveredId.current;
        if (!id) return;
        const sel = window.getSelection?.();
        if (sel && !sel.isCollapsed) return;
        const target = scenes.find((item) => item.id === id);
        if (!target) return;
        if (menu.open) setMenu((now) => ({ ...now, open: false }));
        navigator.clipboard?.writeText(target.title).catch(() => {});
        toast(`Copied “${target.title}”`);
      },
    });
  }, [menu.open, menu.id, scenes, selected, noAi, onToggleNoAi]);
  const movePreview = (event) => {
    pointer.current = { x: event.clientX, y: event.clientY };
  };
  const schedulePreview = (event, scene, excluded) => {
    clearTimeout(hoverTimer.current);
    const el = event.currentTarget;
    pointer.current = { x: event.clientX, y: event.clientY };
    const delay = previewOpen.current ? 30 : 70;
    hoverTimer.current = setTimeout(() => {
      const box = el.getBoundingClientRect();
      const x = pointer.current.x || box.left + box.width * 0.5;
      const y = pointer.current.y || box.top + box.height * 0.5;
      const anchor = { left: x - 4, right: x + 10, top: y - 10, bottom: y + 10 };
      preview.current?.show(anchor, <SceneHoverDetail scene={scene} excluded={excluded} colorMap={colorMap} />, { side: "right", align: "start", label: scene.title });
    }, delay);
  };
  const hidePreview = (immediate) => {
    clearTimeout(hoverTimer.current);
    preview.current?.hide({ immediate });
  };
  const openMenu = (event, id) => {
    if (event.shiftKey) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    setMenu({ open: true, anchor: { x: keyboard ? box.left + 24 : event.clientX, y: keyboard ? box.top + 24 : event.clientY }, id });
  };
  const setHovered = (id) => {
    hoveredId.current = id;
  };
  const endDrag = () => {
    setDragId(null);
    setDropAt(null);
  };
  const dropOn = (targetId) => {
    if (dragId && dropAt?.id === targetId) onMove(dragId, { [dropAt.side]: targetId });
    endDrag();
  };
  const startRename = (id) => {
    setMenu((now) => ({ ...now, open: false }));
    setRenaming(id);
  };
  const finishRename = (id, title) => {
    setRenaming(null);
    if (title) onRename(id, title);
    requestAnimationFrame(() => document.querySelector(`[data-scene-id="${id}"]`)?.focus());
  };
  const create = (kind) => {
    const parentId = scopeFolder ? scopeFolder.id : (scenes.find((scene) => scene.id === selected)?.pathIds.at(-1) ?? BOOK.id);
    const id = onCreate(kind, parentId);
    if (kind === "folder") setScope(id);
    setFilter("");
    setRenaming(id);
  };
  const ctx = {
    selected,
    noAi,
    aiConnected,
    colorMap,
    renaming,
    dragId,
    dropAt,
    onSelect,
    onTrash,
    onStatus,
    onStep,
    onToggleNote,
    onReadFolder,
    onShareFolder,
    onToggleNoAi: toggleNoAi,
    openMenu,
    schedulePreview,
    movePreview,
    hidePreview,
    setHovered,
    startRename,
    finishRename,
    setDragId,
    setDropAt,
    dropOn,
    endDrag,
    openMoveTo: (id) => (setMenu((now) => ({ ...now, open: false })), setMoveId(id)),
  };
  const menuScene = scenes.find((scene) => scene.id === menu.id);
  const scopeNode = scopeFolder ? locateNode(source, scopeFolder.id)?.node : null;
  const moveNodeShown = moveId ? (locateNode(source, moveId)?.node ?? null) : null;
  const folderKeys = (event) => {
    if (!scopeFolder) return;
    const handled = {
      F2: () => startRename(scopeFolder.id),
      F3: () => onReadFolder(scopeFolder.id),
      F4: () => toggleNoAi(scopeFolder.id),
      F6: () => onShareFolder(scopeFolder.id),
    }[event.key];
    if (!handled) return;
    event.preventDefault();
    handled();
  };
  const folderTone = toneOf(colorMap.folder);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-landmark="binder">
      <div className="flex h-[3.125rem] shrink-0 items-stretch gap-1 bg-tone-0 px-1 pt-0.5 pb-1 shadow-(--sd-edge-below)">
        <div className="flex min-w-0 flex-1 items-stretch bg-tone-1">
          <Input
            ref={filterRef}
            aria-label="Filter documents"
            aria-keyshortcuts="/"
            className="h-full! w-full min-w-0 rounded-none! border-0! border-b! border-line-control! bg-transparent! px-3"
            placeholder="Filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
        <div className="flex w-11 shrink-0 items-stretch bg-tone-1">
          <Menu>
            <MenuTrigger>
              <IconButton label="Filter by folder" variant="ghost" className="h-full! w-full! rounded-none!">
                <span data-tone={scopeFolder ? folderTone : undefined} className={scopeFolder && folderTone ? "inline-flex text-(--tone)" : "inline-flex"}>
                  <Icon name="archive" />
                </span>
              </IconButton>
            </MenuTrigger>
            <MenuContent label="Filter by folder" align="end">
              <MenuRadioGroup label="Folder" value={scope} onValueChange={setScope}>
                <MenuItemRadio value={BOOK.id} hint={String(scenes.length)}>
                  All folders
                </MenuItemRadio>
                {folders.map((folder) => (
                  <MenuItemRadio key={folder.id} value={folder.id} hint={String(folder.count)} style={{ paddingInlineStart: `calc(12px + ${folder.depth * 12}px)` }}>
                    {folder.title}
                  </MenuItemRadio>
                ))}
              </MenuRadioGroup>
            </MenuContent>
          </Menu>
        </div>
        <div className="flex w-11 shrink-0 items-stretch bg-tone-1">
          <Menu>
            <MenuTrigger>
              <IconButton label="New" variant="ghost" className="h-full! w-full! rounded-none!">
                <Icon name="plus" />
              </IconButton>
            </MenuTrigger>
            <MenuContent label="New" align="end">
              <MenuItem onSelect={() => create("scene")}>New document</MenuItem>
              <MenuItem onSelect={() => create("folder")}>New folder</MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
      {scopeFolder && (
        <div className="flex shrink-0 items-center gap-2 px-3 py-1.5" onKeyDown={folderKeys} data-landmark="binder-folder">
          {renaming === scopeFolder.id ? (
            <RenameField className="min-w-0 flex-1" title={scopeFolder.title} label={`Rename ${scopeFolder.title}`} onDone={(title) => (setRenaming(null), title && onRename(scopeFolder.id, title))} />
          ) : (
            <span className="min-w-0 flex-1 truncate text-2xs text-fg-subtle" title={scopeFolder.title}>
              {scopeFolder.title}
              {noAi.includes(scopeFolder.id) && (
                <>
                  {" "}
                  <Badge tone={toneOf(colorMap.attention)}>No AI</Badge>
                </>
              )}
            </span>
          )}
          <Menu>
            <MenuTrigger>
              <IconButton label={`Folder actions for ${scopeFolder.title}`} variant="ghost" size="sm">
                <Icon name="more" />
              </IconButton>
            </MenuTrigger>
            <MenuContent label="Folder actions" align="end">
              {scopeNode && <FolderActionItems folder={scopeNode} ctx={ctx} />}
            </MenuContent>
          </Menu>
          <Button size="sm" variant="link" onClick={() => setScope(BOOK.id)}>
            Clear
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5 [scrollbar-gutter:stable_both-edges]">
        {matches.length === 0 && (query || !scopeFolder) && <p className="m-0 px-2.5 py-2 text-sm text-fg-subtle">No documents match.</p>}
        {matches.length === 0 && !query && scopeFolder && (
          <div className="flex flex-col items-start gap-2 px-2.5 py-2">
            <p className="m-0 text-sm text-fg-subtle">No documents in this folder.</p>
            <Button size="sm" onClick={() => create("scene")}>
              <Icon name="plus" />
              New document
            </Button>
          </div>
        )}
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {matches.map((scene) => (
            <SceneRow key={scene.id} scene={scene} ctx={ctx} />
          ))}
        </ul>
      </div>
      <Menu open={menu.open} onOpenChange={(open) => setMenu((now) => ({ ...now, open }))}>
        <MenuContent label="Scene actions" anchor={menu.anchor}>
          {menuScene && <SceneActionItems scene={menuScene} ctx={ctx} />}
        </MenuContent>
      </Menu>
      <HoverCardHost
        ref={preview}
        closeDelay={100}
        onOpenChange={(open) => {
          previewOpen.current = open;
        }}
        className="p-0! max-w-[min(26rem,calc(100vw-16px))]!"
      />
      <MoveToDialog node={moveNodeShown} tree={source} onMove={onMove} onClose={() => setMoveId(null)} />
      <ManuscriptMeter scenes={manuscript} total={total} goal={goal} colorMap={colorMap} />
      <div className="flex shrink-0 flex-col gap-1 bg-tone-0 px-2 pb-2" data-landmark="binder-trash">
        <Button variant="ghost" size="sm" className="justify-between" aria-expanded={trashOpen} onClick={() => setTrashOpen(!trashOpen)}>
          <span className="sd-icon-text">
            <Icon name="delete" />
            Trash
          </span>
          <span className="sd-count" data-tone={trashed.length > 0 ? toneOf(colorMap.danger) : undefined}>
            {trashed.length}
          </span>
        </Button>
        {trashOpen && (
          <ul className="m-0 flex max-h-40 list-none flex-col gap-1 overflow-y-auto p-0">
            {trashed.length === 0 && <li className="px-2 text-sm text-fg-subtle">Nothing in the Trash.</li>}
            {trashed.map((item) =>
              confirmId === item.id ? (
                <li key={item.id} className="flex flex-col gap-1.5 px-2 py-1">
                  <span className="text-sm">
                    Delete “{item.title}” forever? This cannot be undone.{item.kind === "folder" ? " Everything in it goes too." : ""}
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="danger" onClick={() => (setConfirmId(null), onDeleteForever(item.id))}>
                      Delete forever
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                      Cancel
                    </Button>
                  </span>
                </li>
              ) : (
                <li key={item.id} className="flex items-center justify-between gap-2 px-2">
                  <span className="min-w-0 break-words text-sm">
                    {item.title}
                    {item.kind === "folder" && <span className="text-fg-subtle"> · Folder</span>}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => onRestore(item.id)}>
                      Restore
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmId(item.id)}>
                      Delete forever
                    </Button>
                  </span>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The Knowledge tab: the records the book has detected, with how often each is named. */
export function Knowledge({ records, onSelectRecord, current, colorMap = DEFAULT_COLOR_MAP }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" data-landmark="knowledge">
      <p className="m-0 text-sm text-fg-subtle">{records.length} records in this book</p>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {records.map((record) => (
          <li key={record.id}>
            <button
              type="button"
              data-cable-record={record.id}
              className="sd-item w-full min-w-0 flex-col items-start text-left"
              aria-current={current === record.id ? "true" : undefined}
              onClick={() => onSelectRecord(record.id)}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate">{record.name}</span>
                <Badge tone={toneOf(colorMap[record.kind.toLowerCase()])}>{record.kind}</Badge>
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
export function SearchPanel({ index, query: queryProp, onQueryChange, initialQuery = "bindery", inputRef }) {
  const [query, setQuery] = useControllable(queryProp, initialQuery, onQueryChange);
  const needle = query.trim().toLowerCase();
  const hits = needle ? index.filter((row) => row.text.toLowerCase().includes(needle)) : [];
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-landmark="sidebar-search">
      <div className="flex h-[3.125rem] shrink-0 items-stretch bg-tone-0 px-1 pt-0.5 pb-1 shadow-(--sd-edge-below)">
        <div className="flex min-w-0 flex-1 items-stretch bg-tone-1">
          <Input
            ref={inputRef}
            aria-label="Search the book"
            aria-keyshortcuts="/"
            className="h-full! w-full min-w-0 rounded-none! border-0! border-b! border-line-control! bg-transparent! px-3"
            placeholder="Search the book"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [scrollbar-gutter:stable_both-edges]">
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
    </div>
  );
}
