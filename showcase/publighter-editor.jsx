import { useEffect, useRef, useState } from "react";
import { hotkeys, paintOrnaments, toast } from "../src/js/index.js";
import { useControllable } from "../src/react/util.js";
import {
  Button,
  DialogBody,
  DialogHeader,
  HoverCard,
  Icon,
  IconButton,
  Input,
  Manuscript,
  Menu,
  MenuContent,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuLabel,
  MenuRadioGroup,
  MenuSeparator,
  MenuTrigger,
  PickerCell,
  PickerGrid,
  ResizablePanel,
  Sheet,
  StepBar,
  StepButton,
  StepTrigger,
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMore,
  ToolbarSeparator,
} from "../src/react/index.js";
import { COMMENTS, DEFAULT_COLOR_MAP, DESK_ORNAMENTS, OPENINGS, PAPER_STOCKS, SUGGESTIONS, breadcrumbLevels, flattenTreeScenes, hierarchyRoleOf, sceneMonogram, shortFolderName, toneOf } from "./publighter-data.js";
import { Inspector } from "./publighter-inspector.jsx";
import { AFTERWORD_ID, AfterwordBody } from "./publighter-figure.jsx";
import { CableOverlay } from "./publighter-cables.jsx";
import { CardRow, PreviewCard } from "./publighter-card.jsx";
import { FlowingContours } from "./publighter-contours.jsx";
import { KnowledgeStream } from "./publighter-streams.jsx";
import { FOOTNOTE, Found, Prose, findCount, proseWords } from "./publighter-prose.jsx";

const MODES = { editing: ["Editing", "edit"], suggesting: ["Suggesting", "comment"], viewing: ["Viewing", "view"] };
const BLOCKS = { paragraph: "Paragraph", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", quote: "Quote" };
const ALIGNS = { left: ["Align left", "align-left"], center: ["Align center", "align-center"], right: ["Align right", "align-right"], justify: ["Justify", "align-justify"] };
const EDITOR_FONTS = {
  geist: { name: "Geist", hint: "Sans", font: "geist", family: "Geist" },
  literata: { name: "Literata", hint: "Serif", face: "reading", family: "Literata" },
  "leon-sans": { name: "Leon Sans", hint: "Geometric", font: "leon-sans", family: "Leon Sans" },
  system: { name: "System UI", hint: "Native", font: "system" },
  mono: { name: "Source Code Pro", hint: "Mono", face: "mono", family: "Source Code Pro" },
};
const CANVAS_DEFAULT = 700;
const CANVAS_MIN = 440;
const CANVAS_STEP = 20;
const FONT_SIZE_MIN = 14;
const FONT_SIZE_MAX = 32;
const FONT_SIZE_DEFAULT = 17;
const INSPECTOR_DEFAULT = 384;
const clampFontSize = (px) => Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(px)));
const format = (n) => n.toLocaleString("en-US");
const clip = (text, length = 48) => (text.length > length ? `${text.slice(0, length).trimEnd()}…` : text);

const INITIAL_THREADS = [
  ...COMMENTS.map((thread) => ({ ...thread, resolved: false })),
  { id: "c-3", quote: "the snow had stopped pretending", resolved: true, replies: [{ who: "Priya Nair", when: "last week", text: "Keep this. It is the best line on the page." }] },
];

function ToolbarMenu({ label, current, trigger, disabled, children }) {
  return (
    <Menu>
      <MenuTrigger>
        <ToolbarButton aria-label={current ? `${label}: ${current}` : label} disabled={disabled}>
          {trigger}
        </ToolbarButton>
      </MenuTrigger>
      <MenuContent label={label}>{children}</MenuContent>
    </Menu>
  );
}

function FontSizeRotary({ value, onChange }) {
  const dial = useRef(null);
  const drag = useRef(null);
  const wheelAcc = useRef(0);
  const [nudge, setNudge] = useState(0);
  const [dragging, setDragging] = useState(false);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  const stepTo = (next) => {
    const clamped = clampFontSize(next);
    if (clamped === latest.current.value) return;
    setNudge(clamped > latest.current.value ? -2 : 2);
    latest.current.onChange(clamped);
  };

  useEffect(() => {
    if (nudge === 0) return;
    const timer = setTimeout(() => setNudge(0), 120);
    return () => clearTimeout(timer);
  }, [nudge, value]);

  useEffect(() => {
    const el = dial.current;
    if (!el) return;
    const onWheel = (event) => {
      event.preventDefault();
      wheelAcc.current += event.deltaY;
      const threshold = event.deltaMode === 1 ? 1 : 28;
      if (Math.abs(wheelAcc.current) < threshold) return;
      const dir = wheelAcc.current < 0 ? 1 : -1;
      wheelAcc.current = 0;
      stepTo(latest.current.value + dir);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, fromY: event.clientY, startVal: value, moved: false };
    setDragging(true);
  };

  const onPointerMove = (event) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointer) return;
    const dy = state.fromY - event.clientY;
    if (Math.abs(dy) >= 4) state.moved = true;
    if (!state.moved) return;
    stepTo(state.startVal + Math.round(dy / 8));
  };

  const onPointerUp = (event) => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    if (!state || state.moved) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const topHalf = event.clientY < rect.top + rect.height / 2;
    stepTo(value + (topHalf ? 1 : -1));
  };

  const onKeyDown = (event) => {
    const delta = event.shiftKey ? 4 : 1;
    let next;
    if (event.key === "ArrowUp") next = value + delta;
    else if (event.key === "ArrowDown") next = value - delta;
    else if (event.key === "Home") next = FONT_SIZE_MIN;
    else if (event.key === "End") next = FONT_SIZE_MAX;
    else if (event.key === "0") next = FONT_SIZE_DEFAULT;
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    stepTo(next);
  };

  return (
    <div
      ref={dial}
      role="spinbutton"
      tabIndex={0}
      aria-label="Editor font size"
      aria-valuemin={FONT_SIZE_MIN}
      aria-valuemax={FONT_SIZE_MAX}
      aria-valuenow={value}
      aria-valuetext={`${value} pixels`}
      title="Flick up/down, scroll, or drag to resize editor text (double-click to reset)"
      data-dragging={dragging ? "" : undefined}
      className={`inline-flex min-h-[28px] shrink-0 cursor-ns-resize select-none items-center gap-1.5 rounded-sm bg-field-fill px-2.5 text-sm font-medium text-fg shadow-(--sd-shadow-control) touch-none transition-[background-color,color] hover:bg-raised ${dragging ? "bg-raised outline-1 outline-accent" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => ((drag.current = null), setDragging(false))}
      onLostPointerCapture={() => ((drag.current = null), setDragging(false))}
      onDoubleClick={() => stepTo(FONT_SIZE_DEFAULT)}
      onKeyDown={onKeyDown}
    >
      <span className="inline-block min-w-[2.2ch] text-end tabular-nums transition-transform duration-100" style={{ transform: nudge ? `translateY(${nudge}px)` : undefined }}>
        {value}
      </span>
      <svg viewBox="0 0 12 16" className="h-3.5 w-3 shrink-0 text-fg-subtle" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 6l3-3 3 3M3 10l3 3 3-3" />
      </svg>
    </div>
  );
}

function FormattingToolbar({ work, viewing }) {
  const { marks, setMarks, block, setBlock, align, setAlign, find, setFind } = work;
  const flip = (name) => (pressed) => setMarks((now) => ({ ...now, [name]: pressed }));
  return (
    <Toolbar label="Formatting" className="shrink-0 text-base [&_.sd-toolbar-btn]:text-base" data-landmark="formatting-toolbar">
      <ToolbarGroup label="History">
        <ToolbarButton label="Undo" disabled={work.past.length === 0} onClick={work.undo}>
          <Icon name="undo" />
        </ToolbarButton>
        <ToolbarButton label="Redo" disabled={work.future.length === 0} onClick={work.redo}>
          <Icon name="redo" />
        </ToolbarButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarMenu label="Paragraph style" current={BLOCKS[block]} disabled={viewing} trigger={<span className="sd-icon-text">{BLOCKS[block]}<Icon name="chevron-down" /></span>}>
        <MenuRadioGroup label="Paragraph style" value={block} onValueChange={setBlock}>
          {Object.entries(BLOCKS).map(([value, name]) => (
            <MenuItemRadio key={value} value={value}>
              {name}
            </MenuItemRadio>
          ))}
        </MenuRadioGroup>
      </ToolbarMenu>
      <ToolbarMenu label="Font" current={EDITOR_FONTS[work.editorFont].name} trigger={<span className="sd-icon-text">{EDITOR_FONTS[work.editorFont].name}<Icon name="chevron-down" /></span>}>
        <MenuRadioGroup label="Font" value={work.editorFont} onValueChange={work.setEditorFont}>
          {Object.entries(EDITOR_FONTS).map(([value, font]) => (
            <MenuItemRadio key={value} value={value} hint={font.hint}>
              {font.name}
            </MenuItemRadio>
          ))}
        </MenuRadioGroup>
      </ToolbarMenu>
      <FontSizeRotary value={work.fontSize} onChange={work.setFontSize} />
      <ToolbarMenu
        label="Paper stock"
        current={PAPER_STOCKS[work.paperStock].name}
        trigger={
          <span className="sd-icon-text">
            <span className="inline-block size-3.5 shrink-0 border border-line-control" style={{ backgroundColor: PAPER_STOCKS[work.paperStock].swatch }} aria-hidden="true" />
            <span className="@max-[46rem]:sr-only">{PAPER_STOCKS[work.paperStock].name}</span>
            <Icon name="chevron-down" />
          </span>
        }
      >
        <MenuRadioGroup label="Paper stock" value={work.paperStock} onValueChange={work.setPaperStock}>
          <MenuLabel>Dark</MenuLabel>
          {Object.entries(PAPER_STOCKS)
            .filter(([, item]) => item.group === "dark")
            .map(([value, item]) => (
              <MenuItemRadio key={value} value={value} hint={item.hint}>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block size-3.5 shrink-0 border border-line-control" style={{ backgroundColor: item.swatch }} aria-hidden="true" />
                  <span>{item.name}</span>
                </span>
              </MenuItemRadio>
            ))}
          <MenuSeparator />
          <MenuLabel>Light</MenuLabel>
          {Object.entries(PAPER_STOCKS)
            .filter(([, item]) => item.group === "light")
            .map(([value, item]) => (
              <MenuItemRadio key={value} value={value} hint={item.hint}>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block size-3.5 shrink-0 border border-line-control" style={{ backgroundColor: item.swatch }} aria-hidden="true" />
                  <span>{item.name}</span>
                </span>
              </MenuItemRadio>
            ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuLabel>Margin ornament</MenuLabel>
        <MenuRadioGroup label="Margin ornament" value={work.deskOrnament} onValueChange={work.setDeskOrnament}>
          {Object.entries(DESK_ORNAMENTS).map(([value, item]) => (
            <MenuItemRadio key={value} value={value} hint={item.hint}>
              {item.name}
            </MenuItemRadio>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItemCheckbox checked={work.showCables} onCheckedChange={work.setShowCables}>
          Flow cables
        </MenuItemCheckbox>
      </ToolbarMenu>
      <ToolbarSeparator />
      <ToolbarGroup label="Text">
        {[
          ["bold", "Bold", "Control+B"],
          ["italic", "Italic", "Control+I"],
          ["underline", "Underline", "Control+U"],
          ["strike", "Strikethrough", undefined],
        ].map(([name, label, shortcut]) => (
          <ToolbarButton key={name} label={label} aria-keyshortcuts={shortcut} pressed={marks[name]} onPressedChange={flip(name)} disabled={viewing}>
            <Icon name={name} />
          </ToolbarButton>
        ))}
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup label="Lists and alignment">
        <ToolbarButton label="Bulleted list" pressed={work.list === "bullet"} onPressedChange={(on) => work.setList(on ? "bullet" : null)} disabled={viewing}>
          <Icon name="list-bullet" />
        </ToolbarButton>
        <ToolbarButton label="Numbered list" pressed={work.list === "number"} onPressedChange={(on) => work.setList(on ? "number" : null)} disabled={viewing}>
          <Icon name="list-number" />
        </ToolbarButton>
        <ToolbarMenu label={ALIGNS[align][0]} disabled={viewing} trigger={<Icon name={ALIGNS[align][1]} />}>
          <MenuRadioGroup label="Alignment" value={align} onValueChange={setAlign}>
            {Object.entries(ALIGNS).map(([value, [name]]) => (
              <MenuItemRadio key={value} value={value}>
                {name}
              </MenuItemRadio>
            ))}
          </MenuRadioGroup>
        </ToolbarMenu>
      </ToolbarGroup>
      <ToolbarSeparator className="@max-[42rem]:hidden" />
      <ToolbarButton label="Comment on selection" aria-keyshortcuts="M" className="@max-[42rem]:hidden" disabled={viewing} onClick={() => (work.setInspector(true), work.setTab("comments"))}>
        <Icon name="comment" />
      </ToolbarButton>
      <ToolbarButton aria-keyshortcuts="A" disabled={viewing} onClick={() => (work.setInspector(true), work.setTab("assist"))}>
        <span className="sd-icon-text">
          <span data-tone={work.aiConnected ? toneOf(work.colorMap.ai) : undefined} className={work.aiConnected && toneOf(work.colorMap.ai) ? "inline-flex text-(--tone)" : "inline-flex"}>
            <Icon name="sparkle" />
          </span>
          <span className="@max-[42rem]:sr-only">Ask AI</span>
        </span>
      </ToolbarButton>
      <ToolbarGroup label="View" className="sd-toolbar-end @max-[42rem]:hidden">
        <ToolbarButton label="Find in document" aria-keyshortcuts="Control+F" data-find-toggle="" pressed={find.open} onPressedChange={(open) => setFind((now) => ({ ...now, open }))}>
          <Icon name="search" />
        </ToolbarButton>
        <ToolbarButton label="Focus mode" aria-keyshortcuts="F" pressed={work.focus} onPressedChange={work.setFocus}>
          <Icon name="expand" />
        </ToolbarButton>
      </ToolbarGroup>
      <div className="sd-toolbar-end hidden @max-[42rem]:block">
        <ToolbarMore label="More tools">
          <MenuItemCheckbox checked={find.open} hint={<kbd className="sd-kbd">Ctrl F</kbd>} aria-keyshortcuts="Control+F" onCheckedChange={(open) => setFind((now) => ({ ...now, open }))}>
            Find in document
          </MenuItemCheckbox>
          <MenuItemCheckbox checked={work.focus} hint={<kbd className="sd-kbd">F</kbd>} aria-keyshortcuts="F" onCheckedChange={work.setFocus}>
            Focus mode
          </MenuItemCheckbox>
        </ToolbarMore>
      </div>
    </Toolbar>
  );
}

function DocumentHeader({ work, scene, tree, onSelectScene, onUpdateCheck, onOpenShortcuts, leading }) {
  const [modeName, modeIcon] = MODES[work.mode];
  const openComments = work.threads.filter((thread) => !thread.resolved).length;
  const levels = tree ? breadcrumbLevels(tree, scene.id) : [];
  const fallbackCrumbs = (scene.path?.length ? scene.path : [scene.chapter]).map(shortFolderName);
  const { colorMap } = work;
  const lastFolder = scene.path?.at(-1) ?? scene.chapter ?? "";
  const monogramRole = hierarchyRoleOf(lastFolder, Math.max(0, (scene.path?.length ?? 1) - 1));
  const monogramTone = toneOf(colorMap[monogramRole]);
  const attentionTone = toneOf(colorMap.attention);
  return (
    <header className="flex min-h-12 shrink-0 items-center gap-3 bg-tone-1 px-3 py-2 shadow-(--sd-edge-below)" data-landmark="document-app-bar">
      {leading}
      <nav aria-label="Document location" className="@container flex min-w-0 flex-1 items-center gap-1">
        <span className="sd-badge me-1 shrink-0 font-data tabular-nums text-3xs @max-[10rem]:hidden">
          {sceneMonogram(scene)}
        </span>
        {levels.length > 0 ? (
          levels.map((level, index) => {
            const isLeaf = level.kind === "scene";
            const crumbTone = toneOf(colorMap[level.role]);
            return (
              <span key={level.id} className={`min-w-0 items-center gap-1 ${isLeaf ? "inline-flex" : "hidden shrink-0 @xs:inline-flex"}`}>
                {index > 0 && (
                  <span aria-hidden="true" className={`text-fg-faint ${isLeaf ? "hidden @xs:inline" : ""}`}>
                    /
                  </span>
                )}
                <Menu>
                  <MenuTrigger>
                    <Button
                      size="sm"
                      variant="ghost"
                      className={`min-w-6 max-w-full px-1.5 max-md:min-w-11 ${isLeaf ? "text-base font-semibold text-fg" : "text-sm font-medium text-fg-subtle"}`}
                      aria-label={`Switch ${isLeaf ? "scene" : "folder"}: ${level.label}`}
                    >
                      <span data-tone={crumbTone} className={crumbTone ? "truncate text-(--tone)" : "truncate"}>
                        {level.label}
                      </span>
                    </Button>
                  </MenuTrigger>
                  <MenuContent label={isLeaf ? "Switch scene" : `Switch ${level.label}`}>
                    <MenuRadioGroup
                      label={isLeaf ? "Scenes" : "Folders"}
                      value={level.id}
                      onValueChange={(nextId) => {
                        const chosen = level.options.find((item) => item.id === nextId);
                        if (chosen) onSelectScene?.(chosen.sceneId);
                      }}
                    >
                      {level.options.map((option) => (
                        <MenuItemRadio key={option.id} value={option.id} hint={option.hint}>
                          {option.title}
                        </MenuItemRadio>
                      ))}
                    </MenuRadioGroup>
                  </MenuContent>
                </Menu>
              </span>
            );
          })
        ) : (
          <>
            <div className="hidden min-w-0 shrink items-center gap-2 @xs:flex">
              {fallbackCrumbs.map((part, index) => (
                <span key={`${part}-${index}`} className="inline-flex min-w-0 items-center gap-2">
                  {index > 0 && (
                    <span aria-hidden="true" className="text-fg-faint">
                      /
                    </span>
                  )}
                  <span className="truncate text-sm text-fg-subtle">{part}</span>
                </span>
              ))}
              <span aria-hidden="true" className="text-fg-faint">
                /
              </span>
            </div>
            <p className="m-0 min-w-0 truncate text-base font-semibold text-fg">{scene.title}</p>
          </>
        )}
      </nav>
      <div className="flex shrink-0 items-center gap-2">
        <Menu>
          <MenuTrigger>
            <Button size="sm" tone={work.mode === "suggesting" ? attentionTone : undefined} aria-label={`Editing mode: ${modeName}`}>
              <Icon name={modeIcon} />
              <span className="hidden min-[64rem]:inline">{modeName}</span>
              <Icon name="chevron-down" />
            </Button>
          </MenuTrigger>
          <MenuContent label="Editing mode">
            <MenuRadioGroup label="Mode" value={work.mode} onValueChange={work.setMode}>
              {Object.entries(MODES).map(([value, [name]]) => (
                <MenuItemRadio key={value} value={value}>
                  {name}
                </MenuItemRadio>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <Button size="sm" aria-label={`Open comments ${openComments}`} aria-keyshortcuts="M" aria-pressed={work.inspector && work.tab === "comments"} onClick={() => (work.inspector && work.tab === "comments" ? work.setInspector(false) : (work.setInspector(true), work.setTab("comments")))}>
          <Icon name="comment" />
          <span className="sd-count" data-tone={openComments > 0 ? attentionTone : undefined}>
            {openComments}
          </span>
        </Button>
        <IconButton label="History" aria-keyshortcuts="H" size="sm" variant="ghost" className="max-md:hidden" onClick={() => (work.setInspector(true), work.setTab("history"))}>
          <Icon name="history" />
        </IconButton>
        <Menu>
          <MenuTrigger>
            <IconButton label="More" size="sm" variant="ghost">
              <Icon name="more" />
            </IconButton>
          </MenuTrigger>
          <MenuContent label="More" align="end">
            <MenuItem>Export…</MenuItem>
            <MenuItem>Document details</MenuItem>
            <MenuItem className="md:hidden" aria-keyshortcuts="H" onSelect={() => (work.setInspector(true), work.setTab("history"))}>
              <span>History</span>
              <kbd className="sd-kbd ms-auto">H</kbd>
            </MenuItem>
            {onOpenShortcuts && (
              <MenuItem aria-keyshortcuts="?" onSelect={onOpenShortcuts}>
                <span>Keyboard shortcuts</span>
                <kbd className="sd-kbd ms-auto">?</kbd>
              </MenuItem>
            )}
            <MenuSeparator />
            <MenuItem onSelect={onUpdateCheck}>Check for updates</MenuItem>
          </MenuContent>
        </Menu>
        {!work.inspector && (
          <IconButton label="Open inspector" aria-keyshortcuts="Control+." size="sm" variant="ghost" className="max-[74.99rem]:hidden" onClick={() => work.setInspector(true)}>
            <Icon name="chevrons-left" />
          </IconButton>
        )}
      </div>
    </header>
  );
}

function FindBar({ work }) {
  const { find, setFind, suggestion } = work;
  const matches = findCount(find.query, suggestion, work.opening);
  return (
    <div className="flex shrink-0 items-center gap-2 bg-tone-1 px-3 py-2 shadow-(--sd-edge-below)" role="search">
      <Input aria-label="Find in document" autoFocus className="min-w-0 flex-1" placeholder="Find in document" value={find.query} onChange={(event) => setFind((now) => ({ ...now, query: event.target.value }))} />
      <span className="text-sm text-fg-subtle" role="status">
        {find.query.trim() ? `${matches} ${matches === 1 ? "match" : "matches"}` : "Type to find"}
      </span>
      <IconButton label="Close find" size="sm" variant="ghost" onClick={() => (setFind({ open: false, query: "" }), requestAnimationFrame(() => document.querySelector("[data-find-toggle]")?.focus()))}>
        <Icon name="close" />
      </IconButton>
    </div>
  );
}

function Sparkline({ points, width = 62, height = 22, tone = "accent" }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const coords = points.map((value, index) => [
    +((index / Math.max(points.length - 1, 1)) * (width - 6) + 3).toFixed(1),
    +(height - 3 - ((value - min) / range) * (height - 6)).toFixed(1),
  ]);
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point[0]} ${point[1]}`).join(" ");
  const last = coords.at(-1);
  const resolved = toneOf(tone);
  const stroke = resolved ? "var(--tone)" : "var(--sd-fg)";
  return (
    <svg
      aria-hidden="true"
      data-tone={resolved}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="block shrink-0 overflow-visible"
      shapeRendering="geometricPrecision"
    >
      <path d={`${line} L${last[0]} ${height} L${coords[0][0]} ${height} Z`} fill={stroke} fillOpacity="0.14" />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x={last[0] - 2} y={last[1] - 2} width="4" height="4" fill={stroke} />
    </svg>
  );
}

function collectChapters(tree, activeSceneId) {
  if (!tree) return [];
  const chapters = [];
  const visit = (node) => {
    if (node.kind === "scene") return;
    if (/^Chapter\b/i.test(node.title)) {
      const own = flattenTreeScenes(node);
      chapters.push({
        id: node.id,
        short: shortFolderName(node.title),
        title: node.title,
        words: own.reduce((sum, item) => sum + item.words, 0),
        active: own.some((item) => item.id === activeSceneId),
      });
      return;
    }
    node.children?.forEach(visit);
  };
  visit(tree);
  return chapters;
}

function StatusIcon({ label, title, badge, badgeTone, tone, rows, note, footer, shortcut, pressed, onClick, children }) {
  const resolved = toneOf(tone);
  return (
    <HoverCard
      side="top"
      align="end"
      openDelay={70}
      closeDelay={100}
      label={label}
      className="p-0!"
      content={
        <PreviewCard
          tone={tone}
          title={title}
          badge={badge}
          badgeTone={badgeTone}
          footer={
            footer || shortcut ? (
              <>
                {footer && <span>{footer}</span>}
                {shortcut && <kbd className="sd-kbd ms-auto">{shortcut}</kbd>}
              </>
            ) : undefined
          }
          className="min-w-[16.5rem]"
        >
          {note && <p className="m-0">{note}</p>}
          {rows && (
            <div className="flex flex-col gap-1">
              {rows.map((row) => (
                <CardRow key={row.label} {...row} />
              ))}
            </div>
          )}
        </PreviewCard>
      }
    >
      <button
        type="button"
        className="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        aria-pressed={pressed}
        onClick={onClick}
      >
        <span data-tone={resolved} className={`inline-flex ${resolved ? "text-(--tone)" : "text-fg-faint"}`}>
          {children}
        </span>
      </button>
    </HoverCard>
  );
}

function StatusBar({ work, scene, tree, words, manuscriptWords, goal, onOpenAi }) {
  const { colorMap } = work;
  const doneTone = toneOf(colorMap.done);
  const draftTone = toneOf(colorMap.draft);
  const outlineTone = toneOf(colorMap.outline);
  const chapterTone = toneOf(colorMap.chapter);
  const attentionTone = toneOf(colorMap.attention);
  const aiTone = toneOf(colorMap.ai);

  const allScenes = tree ? flattenTreeScenes(tree) : [];
  const stats = allScenes.reduce(
    (acc, item) => {
      acc[item.status].count += 1;
      acc[item.status].words += item.words;
      return acc;
    },
    { done: { count: 0, words: 0 }, draft: { count: 0, words: 0 }, outline: { count: 0, words: 0 } },
  );
  const chapters = collectChapters(tree, scene?.id);
  const maxChapterWords = Math.max(...chapters.map((item) => item.words), 1);
  const activeChapter = chapters.find((item) => item.active)?.short ?? shortFolderName(scene?.chapter ?? "");
  const scale = Math.max(goal, manuscriptWords, 1);
  const pct = goal > 0 ? Math.min(100, Math.round((manuscriptWords / goal) * 100)) : 0;
  const remaining = Math.max(0, goal - manuscriptWords);
  const readMins = Math.max(1, Math.round(words / 220));
  const sessionPoints = [180, 420, 310, 690, 540, 820, words];
  const cell = "h-full shrink-0 items-center gap-2.5 bg-tone-1 px-3";

  return (
    <footer
      className="@container flex h-[3.25rem] shrink-0 items-stretch gap-1 overflow-x-auto bg-tone-0 p-1 text-2xs text-fg-muted shadow-(--sd-edge-above) tabular-nums"
      aria-label="Editor status"
      data-landmark="status-bar"
    >
      <HoverCard
        side="top"
        align="start"
        openDelay={70}
        closeDelay={100}
        label="Session cadence"
        className="p-0!"
        content={
          <PreviewCard
            tone={outlineTone ?? "accent"}
            kicker="Current scene"
            title={`${format(words)} words`}
            badge={`~${readMins} min read`}
            footer="7-day writing cadence ending today"
          >
            <div className="flex flex-col gap-1">
              <CardRow label="7-day peak" value="820 words" />
              <CardRow label="Daily average" value="461 words" />
            </div>
          </PreviewCard>
        }
      >
        <div tabIndex={0} className={`${cell} flex @max-[28rem]:[&>svg]:hidden`}>
          <Sparkline points={sessionPoints} tone={outlineTone ?? "accent"} />
          <span className="font-medium text-fg">{format(words)}w</span>
        </div>
      </HoverCard>

      {chapters.length > 0 && (
        <HoverCard
          side="top"
          align="start"
          openDelay={70}
          closeDelay={100}
          label="Chapter pacing"
          className="p-0!"
          content={
            <PreviewCard
              tone={chapterTone}
              kicker="Structure"
              title="Chapter pacing"
              badge={activeChapter}
              className="min-w-[18.5rem]"
            >
              <div className="flex flex-col gap-1.5">
                {chapters.map((item) => {
                  const pctBar = Math.max(8, Math.round((item.words / maxChapterWords) * 100));
                  return (
                    <div key={item.id} className="grid grid-cols-[3.5rem_1fr_3.75rem] items-center gap-2.5 text-sm tabular-nums">
                      <span
                        data-tone={item.active ? chapterTone : undefined}
                        className={item.active ? (chapterTone ? "font-medium text-(--tone)" : "font-medium text-fg") : "text-fg-subtle"}
                      >
                        {item.short}
                      </span>
                      <span className="h-1.5 w-full overflow-hidden bg-tone-2">
                        <span
                          data-tone={item.active ? chapterTone : undefined}
                          className={`block h-full ${item.active ? (chapterTone ? "bg-(--tone)" : "bg-fg") : "bg-fg-faint"}`}
                          style={{ width: `${pctBar}%` }}
                        />
                      </span>
                      <span className="text-right text-fg-muted">{format(item.words)}w</span>
                    </div>
                  );
                })}
              </div>
            </PreviewCard>
          }
        >
          <div tabIndex={0} className={`${cell} hidden @3xl:flex`}>
            <span className="flex h-5 items-end gap-[2px] border-b border-line-strong pb-[2px]" aria-hidden="true">
              {chapters.map((item) => {
                const height = Math.max(18, Math.round((item.words / maxChapterWords) * 100));
                return (
                  <span
                    key={item.id}
                    data-tone={item.active ? chapterTone : undefined}
                    className={`block w-[5px] ${item.active ? (chapterTone ? "bg-(--tone)" : "bg-fg") : "bg-fg-faint"}`}
                    style={{ height: `${height}%` }}
                  />
                );
              })}
            </span>
            <span data-tone={chapterTone} className={chapterTone ? "font-medium text-(--tone)" : "text-fg-subtle"}>
              {activeChapter}
            </span>
          </div>
        </HoverCard>
      )}

      <HoverCard
        side="top"
        align="center"
        openDelay={70}
        closeDelay={100}
        label="Manuscript progress"
        className="p-0!"
        content={
          <PreviewCard
            tone={doneTone}
            kicker="Manuscript goal"
            title={`${format(manuscriptWords)} / ${format(goal)}`}
            badge={`${pct}%`}
            footer={remaining > 0 ? `${format(remaining)} words remaining to goal` : "Manuscript goal reached"}
            className="min-w-[19rem]"
          >
            <div className="flex flex-col gap-1.5">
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
                <span className={`inline-flex items-center gap-2 ${outlineTone ? "text-(--tone)" : "text-fg"}`} data-tone={outlineTone}>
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
          aria-label={`Manuscript progress: ${format(manuscriptWords)} of ${format(goal)} words (${pct}%)`}
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={manuscriptWords}
          className={`${cell} hidden flex-1 @xl:flex`}
        >
          <span className="flex h-1.5 min-w-12 flex-1 overflow-hidden bg-tone-2">
            {stats.done.words > 0 && (
              <span data-tone={doneTone} className={doneTone ? "h-full bg-(--tone)" : "h-full bg-fg"} style={{ width: `${(stats.done.words / scale) * 100}%` }} />
            )}
            {stats.draft.words > 0 && (
              <span data-tone={draftTone} className={draftTone ? "h-full bg-(--tone)" : "h-full bg-fg-muted"} style={{ width: `${(stats.draft.words / scale) * 100}%` }} />
            )}
            {stats.outline.words > 0 && (
              <span data-tone={outlineTone} className={outlineTone ? "h-full bg-(--tone)" : "h-full bg-fg-faint"} style={{ width: `${(stats.outline.words / scale) * 100}%` }} />
            )}
          </span>
          <span className="shrink-0 font-medium text-fg">{pct}%</span>
        </div>
      </HoverCard>

      <div className="ms-auto flex h-full shrink-0 items-center gap-0.5 bg-tone-1 px-1.5">
        {work.mode === "suggesting" && (
          <StatusIcon
            label="Suggesting mode"
            title="Suggesting mode"
            badge="Active"
            tone={attentionTone}
            note="Edits are tracked as inline suggestions instead of changing text directly."
            footer="Click to return to Editing"
            shortcut="S"
            onClick={() => work.setMode("editing")}
          >
            <Icon name="comment" />
          </StatusIcon>
        )}
        <StatusIcon
          label={work.canvasMotion ? "Canvas dust motion playing" : "Canvas dust motion paused"}
          title="Canvas motion"
          badge={work.canvasMotion ? "Playing" : "Paused"}
          tone={work.canvasMotion ? outlineTone ?? "accent" : undefined}
          note={work.canvasMotion ? "Ambient margin dust is drifting into the manuscript edges." : "Margin dust animation is paused in place."}
          footer={work.canvasMotion ? "Click to pause" : "Click to resume"}
          shortcut="P"
          pressed={work.canvasMotion}
          onClick={() => work.setCanvasMotion(!work.canvasMotion)}
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
            <circle cx="3.5" cy="5" r="1.4" />
            <circle cx="8" cy="4" r="1.1" opacity="0.65" />
            <circle cx="12.5" cy="5.5" r="1.4" />
            <circle cx="5" cy="11" r="1.1" opacity="0.65" />
            <circle cx="10.5" cy="11.5" r="1.5" />
            {!work.canvasMotion && <path d="M2.5 13.5L13.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          </svg>
        </StatusIcon>
        <StatusIcon
          label="Saved"
          title="Local vault"
          badge="Saved"
          tone={doneTone}
          rows={[
            { label: "Status", value: "Up to date", tone: doneTone },
            { label: "Location", value: "Brindle Cross", mono: true },
          ]}
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.5 12h7.2a2.8 2.8 0 0 0 .3-5.6A4 4 0 0 0 4.3 5a3 3 0 0 0 .2 7z" />
            <path d="M6.3 9l1.3 1.3 2.3-2.5" />
          </svg>
        </StatusIcon>
        <StatusIcon
          label="Index current"
          title="Story index"
          badge="Current"
          tone={doneTone}
          rows={[
            { label: "Scenes indexed", value: String(allScenes.length) },
            { label: "Recall & links", value: "Ready", tone: doneTone },
          ]}
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <ellipse cx="8" cy="4" rx="5" ry="2" />
            <path d="M3 4v4c0 1.1 2.2 2 5 2s5-.9 5-2V4" />
            <path d="M3 8v4c0 1.1 2.2 2 5 2s5-.9 5-2V8" />
          </svg>
        </StatusIcon>
        <StatusIcon
          label={work.auto ? "Auto-continue on" : "Auto-continue off"}
          title="Auto-continue"
          badge={work.auto ? "On" : "Off"}
          tone={work.auto ? aiTone : undefined}
          note={work.auto ? "Generates quiet inline continuations when you pause at a sentence end." : "Paused. Inline AI continuations will not trigger automatically."}
          footer={work.auto ? "Click to turn off" : "Click to turn on"}
          pressed={work.auto}
          onClick={() => work.setAuto(!work.auto)}
        >
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9.2 2L4 9h4l-1.2 5L12 7H8l1.2-5z" />
          </svg>
        </StatusIcon>
        <StatusIcon
          label={work.aiConnected ? `Local AI connected: ${work.aiModelName ?? "ready"}` : "No AI connected"}
          title="Local AI"
          badge={work.aiConnected ? "Connected" : "Offline"}
          tone={work.aiConnected ? aiTone : undefined}
          rows={
            work.aiConnected
              ? [
                  { label: "Model", value: work.aiModelName ?? "llama3.3:70b", mono: true, tone: aiTone },
                  { label: "Runtime", value: "Ollama · local only" },
                ]
              : [{ label: "Runtime", value: "No model configured" }]
          }
          footer="Click to open AI settings"
          onClick={onOpenAi}
        >
          <Icon name="sparkle" />
        </StatusIcon>
      </div>
    </footer>
  );
}

/** One scene's page, with the toolbar above it, the inspector beside it and the status bar under it. */
export function Workspace({
  scene,
  tree,
  onSelectScene,
  manuscriptWords,
  goal,
  focus,
  onFocus,
  onWords,
  onRecord,
  onOpenAi,
  onUpdateCheck,
  leading,
  fontSize: fontSizeProp,
  onFontSizeChange,
  editorFont: editorFontProp,
  onEditorFontChange,
  paperStock: paperStockProp,
  onPaperStockChange,
  deskOrnament: deskOrnamentProp,
  onDeskOrnamentChange,
  sidebarTab = "binder",
  activeRecord = null,
  colorMap = DEFAULT_COLOR_MAP,
  aiConnected = false,
  aiModelName,
  onSearchText,
  onOpenSource,
  sources,
  onOpenComments,
  onOpenShortcuts,
}) {
  const [fontSize, setFontSize] = useControllable(fontSizeProp, FONT_SIZE_DEFAULT, onFontSizeChange);
  const [editorFont, changeEditorFont] = useControllable(editorFontProp, "geist", onEditorFontChange);
  const [paperStock, setPaperStock] = useControllable(paperStockProp, "charcoal", onPaperStockChange);
  const [deskOrnament, setDeskOrnament] = useControllable(deskOrnamentProp, "stream", onDeskOrnamentChange);
  const [inspectorWidth, setInspectorWidth] = useState(INSPECTOR_DEFAULT);
  const [canvasWidth, setCanvasWidth] = useState(CANVAS_DEFAULT);
  const [canvasMax, setCanvasMax] = useState(CANVAS_DEFAULT);
  const [canvasDragging, setCanvasDragging] = useState(false);
  const [direction, setDirection] = useState("");
  const [menu, setMenu] = useState({ open: false, anchor: undefined, text: "" });
  const [mode, setMode] = useState("editing");
  const [tab, setTab] = useState(() => new URLSearchParams(location.search).get("inspector") ?? "assist");
  const [inspector, setInspector] = useState(() => new URLSearchParams(location.search).has("inspector") || matchMedia("(min-width: 75rem)").matches);
  const [threads, setThreads] = useState(INITIAL_THREADS);
  const [activeThread, setActiveThread] = useState(null);
  const [suggestion, setSuggestion] = useState({ ...SUGGESTIONS[0], state: "pending" });
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [checks, setChecks] = useState([{ id: "k-1", kind: "Repeated phrase", places: 2, message: "“had never” appears 2 times in this scene." }]);
  const [checkView, setCheckView] = useState(false);
  const [auto, setAuto] = useState(false);
  const [marks, setMarks] = useState({ bold: false, italic: false, underline: false, strike: false });
  const [block, setBlock] = useState("paragraph");
  const [align, setAlign] = useState("left");
  const [list, setList] = useState(null);
  const [find, setFind] = useState({ open: false, query: "" });
  const [notes, setNotes] = useState([]);
  const [showCables, setShowCables] = useState(true);
  const [canvasMotion, setCanvasMotion] = useState(true);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [aiDraft, setAiDraft] = useState(null);
  const [aiCommitted, setAiCommitted] = useState([]);
  const scroller = useRef(null);
  const viewing = mode === "viewing";
  const real = scene.id === "sc-1-1";
  const aiWords = (aiDraft ? aiDraft.text.split(/\s+/).filter(Boolean).length : 0) + aiCommitted.reduce((sum, text) => sum + text.split(/\s+/).filter(Boolean).length, 0);
  const words = (real ? proseWords(suggestion) : scene.words) + (real ? aiWords : 0);
  useEffect(() => {
    if (real) onWords(words);
  }, [real, words, onWords]);
  const openThreads = [...threads, ...notes].filter((thread) => !thread.resolved).length;
  useEffect(() => {
    onOpenComments?.(openThreads);
  }, [openThreads, onOpenComments]);

  const canvasDrag = useRef(null);
  const page = useRef(null);
  const canvasLimit = () => {
    const el = scroller.current;
    if (!el) return canvasMax;
    const style = getComputedStyle(el);
    const inner = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return Math.max(CANVAS_MIN, Math.floor(inner));
  };
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () => setCanvasMax(canvasLimit());
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const preset = DESK_ORNAMENTS[deskOrnament] ?? DESK_ORNAMENTS.stream;
    if (preset.custom) {
      el.dataset.sdOrnaments = "none";
      paintOrnaments(el);
      return;
    }
    el.dataset.sdOrnaments = preset.ornaments;
    el.dataset.sdOrnamentsSize = preset.size;
    if (preset.seed) el.dataset.sdOrnamentsSeed = preset.seed;
    else delete el.dataset.sdOrnamentsSeed;
    const repaint = () => requestAnimationFrame(() => el.isConnected && paintOrnaments(el));
    paintOrnaments(el);
    const observer = new ResizeObserver(repaint);
    observer.observe(el);
    document.addEventListener("sd:theme", repaint);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", repaint);
    return () => {
      observer.disconnect();
      document.removeEventListener("sd:theme", repaint);
      motion.removeEventListener("change", repaint);
    };
  }, [deskOrnament]);

  const clampCanvas = (pixels) => Math.min(canvasLimit(), Math.max(CANVAS_MIN, Math.round(pixels)));
  const startCanvasDrag = (event, edge) => {
    if (event.button !== 0 || canvasDrag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const current = Math.round(page.current?.getBoundingClientRect().width ?? canvasWidth);
    canvasDrag.current = { pointer: event.pointerId, from: event.clientX, width: Math.min(canvasWidth, current), sign: edge === "end" ? 2 : -2 };
    setCanvasDragging(true);
  };
  const moveCanvasDrag = (event) => {
    const start = canvasDrag.current;
    if (!start || event.pointerId !== start.pointer) return;
    setCanvasWidth(clampCanvas(start.width + (event.clientX - start.from) * start.sign));
  };
  const endCanvasDrag = () => {
    canvasDrag.current = null;
    setCanvasDragging(false);
  };
  const resetCanvas = () => setCanvasWidth(CANVAS_DEFAULT);
  const stepCanvas = (event, edge) => {
    const toward = { ArrowLeft: edge === "start" ? 1 : -1, ArrowRight: edge === "start" ? -1 : 1 }[event.key];
    let next;
    if (event.key === "Home") next = CANVAS_MIN;
    else if (event.key === "End") next = canvasLimit();
    else if (toward !== undefined) next = canvasWidth + toward * CANVAS_STEP * 2 * (event.shiftKey ? 4 : 1);
    if (next === undefined) return;
    event.preventDefault();
    setCanvasWidth(clampCanvas(next));
  };
  const setEditorFont = (name) => {
    const family = EDITOR_FONTS[name].family;
    if ((name === "leon-sans" || name === "geist") && document.fonts) document.fonts.load(`400 ${fontSize}px "${family}"`).catch(() => {});
    changeEditorFont(name);
  };
  const typeface = EDITOR_FONTS[editorFont];

  const decide = (state) => {
    setPast((now) => [...now, suggestion.state]);
    setFuture([]);
    setSuggestion((now) => ({ ...now, state }));
  };
  const undo = () => {
    setFuture((now) => [suggestion.state, ...now]);
    setSuggestion((now) => ({ ...now, state: past.at(-1) }));
    setPast((now) => now.slice(0, -1));
  };
  const redo = () => {
    setPast((now) => [...now, suggestion.state]);
    setSuggestion((now) => ({ ...now, state: future[0] }));
    setFuture((now) => now.slice(1));
  };
  useEffect(() => {
    if (!focus) return;
    const leave = (event) => event.key === "Escape" && !event.defaultPrevented && !event.target.closest?.("dialog[open], [popover]") && onFocus(false);
    document.addEventListener("keydown", leave);
    return () => document.removeEventListener("keydown", leave);
  }, [focus, onFocus]);
  useEffect(() => {
    if (!inspector) return;
    const leave = (event) => event.key === "Escape" && !event.defaultPrevented && !event.target.closest?.("dialog[open], [popover]") && matchMedia("(max-width: 74.99rem)").matches && setInspector(false);
    document.addEventListener("keydown", leave);
    return () => document.removeEventListener("keydown", leave);
  }, [inspector]);
  const change = (id, edit) => {
    setThreads((now) => now.map((thread) => (thread.id === id ? edit(thread) : thread)));
    setNotes((now) => now.map((thread) => (thread.id === id ? edit(thread) : thread)));
  };
  const openThread = (id) => {
    setActiveThread(id);
    setTab("comments");
    setInspector(true);
  };
  const addSelectionComment = (quote) => {
    const id = `n-${notes.length + 1}`;
    setNotes((now) => [...now, { id, quote: clip(quote, 120), resolved: false, replies: [] }]);
    openThread(id);
  };
  const openAssist = (text) => {
    setDirection(text);
    setInspector(true);
    setTab("assist");
  };
  const runAi = (action = "Continue", scope = "paragraph") => {
    const prompt = direction.trim();
    const samples = {
      Continue:
        "Tomas unlocked the side latch without looking at the window. Inside, the press smelled of linseed oil and cold iron, and a fresh thread of waxed linen lay coiled beside the sewing frame as if someone had stepped away for a kettle.",
      "Write on":
        "Tomas unlocked the side latch without looking at the window. Inside, the press smelled of linseed oil and cold iron, and a fresh thread of waxed linen lay coiled beside the sewing frame as if someone had stepped away for a kettle.",
      Rewrite:
        "It was the open ledger in the glass that stopped her cold. Her aunt treated damp as an enemy; nobody who belonged in this shop would ever have left stitched signatures exposed to a January thaw.",
      Expand:
        "Beneath the brass lamp, the open signatures still held the crease of a bone folder. Ines touched the margin and felt the dry warmth of a room that had been heated less than an hour ago.",
      Condense:
        "The open book broke her composure—her aunt never left pages to the damp. Someone had been inside since the funeral.",
    };
    const base = samples[action] ?? samples.Continue;
    const text = prompt ? `${base} (${prompt})` : scope === "sentence" ? base.split(/(?<=\.)\s+/)[0] : base;
    setAiDraft({ action, text });
    setInspector(true);
    setTab("assist");
    requestAnimationFrame(() => page.current?.querySelector('[data-cable-target="ai:draft"]')?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const keepAi = () => {
    if (!aiDraft) return;
    setAiCommitted((now) => [...now, aiDraft.text]);
    setAiDraft(null);
  };
  const discardAi = () => setAiDraft(null);
  const openContext = (event) => {
    if (event.shiftKey) return;
    event.preventDefault();
    const selection = window.getSelection();
    const text = selection && !selection.isCollapsed && page.current?.contains(selection.anchorNode) ? selection.toString().trim() : "";
    const box = page.current.getBoundingClientRect();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    setMenu({ open: true, anchor: { x: keyboard ? box.left + 48 : event.clientX, y: keyboard ? box.top + 48 : event.clientY }, text });
  };
  const selectCable = (cable) => {
    if (cable.kind === "record") onRecord?.(cable.refId);
    else if (cable.kind === "comment") openThread(cable.refId);
    else if (cable.kind === "check") (setInspector(true), setTab("assist"), setCheckView(true));
    else if (cable.kind === "suggestion") (setInspector(true), setTab("suggestions"));
    else if (cable.kind === "ai") (setInspector(true), setTab("assist"));
  };
  useEffect(() => {
    return hotkeys({
      "mod+b": (event) => {
        if (viewing) return;
        event.preventDefault();
        setMarks((now) => ({ ...now, bold: !now.bold }));
      },
      "mod+i": (event) => {
        if (viewing) return;
        event.preventDefault();
        setMarks((now) => ({ ...now, italic: !now.italic }));
      },
      "mod+u": (event) => {
        if (viewing) return;
        event.preventDefault();
        setMarks((now) => ({ ...now, underline: !now.underline }));
      },
      "mod+f": (event) => {
        event.preventDefault();
        setFind((now) => ({ ...now, open: !now.open }));
      },
      "mod+z": (event) => {
        if (past.length === 0) return;
        event.preventDefault();
        undo();
      },
      "mod+shift+z": (event) => {
        if (future.length === 0) return;
        event.preventDefault();
        redo();
      },
      "mod+.": (event) => {
        event.preventDefault();
        setInspector((open) => !open);
      },
      f: () => onFocus(!focus),
      m: () => (setInspector(true), setTab("comments")),
      a: () => (setInspector(true), setTab("assist")),
      s: () => setMode((now) => (now === "suggesting" ? "editing" : "suggesting")),
      h: () => (setInspector(true), setTab("history")),
      p: () =>
        setCanvasMotion((playing) => {
          toast(playing ? "Canvas dust motion paused" : "Canvas dust motion resumed");
          return !playing;
        }),
    });
  }, [viewing, past.length, future.length, focus, onFocus]);

  const allScenes = tree ? flattenTreeScenes(tree) : [];
  const sceneIndex = allScenes.findIndex((item) => item.id === scene.id);
  const prevScene = sceneIndex > 0 ? allScenes[sceneIndex - 1] : null;
  const nextScene = sceneIndex >= 0 && sceneIndex < allScenes.length - 1 ? allScenes[sceneIndex + 1] : null;

  const flipMark = (name) => (pressed) => setMarks((now) => ({ ...now, [name]: pressed }));
  const work = {
    fontSize,
    setFontSize,
    editorFont,
    setEditorFont,
    paperStock,
    setPaperStock,
    deskOrnament,
    setDeskOrnament,
    showCables,
    setShowCables,
    canvasMotion,
    setCanvasMotion,
    aiDraft,
    aiCommitted,
    runAi,
    keepAi,
    discardAi,
    colorMap,
    direction,
    setDirection,
    aiConnected,
    aiModelName,
    openSource: onOpenSource,
    sources,
    mode,
    setMode,
    tab,
    setTab,
    inspector,
    setInspector,
    threads: real ? [...threads, ...notes] : [],
    addNote: (text) => setNotes((now) => [...now, { id: `n-${now.length + 1}`, unanchored: true, quote: text, resolved: false, replies: [{ who: "You", when: "just now", text }] }]),
    activeThread,
    setActiveThread,
    onThread: openThread,
    resolve: (id) => change(id, (thread) => ({ ...thread, resolved: !thread.resolved })),
    reply: (id, text) => change(id, (thread) => ({ ...thread, replies: [...thread.replies, { who: "You", when: "just now", text }] })),
    opening: real ? null : (OPENINGS[scene.id] ?? ""),
    suggestion: real ? suggestion : { ...suggestion, state: "none" },
    decide,
    past,
    future,
    undo,
    redo,
    checks: real ? checks : [],
    checkView: checkView && real && checks.length > 0,
    setCheckView,
    dismissCheck: (id) => (setChecks((now) => now.filter((check) => check.id !== id)), setCheckView(false)),
    auto,
    setAuto,
    marks,
    setMarks,
    block,
    setBlock,
    align,
    setAlign,
    list,
    setList,
    find,
    setFind,
    focus,
    setFocus: onFocus,
    openAi: onOpenAi,
    onRecord,
    initialRebuild: new URLSearchParams(location.search).get("rebuild") === "1",
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-focus={focus ? "true" : undefined}>
      <DocumentHeader work={work} scene={scene} tree={tree} onSelectScene={onSelectScene} onUpdateCheck={onUpdateCheck} onOpenShortcuts={onOpenShortcuts} leading={leading} />
      <div className="relative flex min-h-0 flex-1">
        <div className="@container flex min-h-0 min-w-0 flex-1 flex-col">
          <FormattingToolbar work={work} viewing={viewing} />
          {find.open && <FindBar work={work} />}
          <div
            className={`relative flex min-h-0 flex-1 flex-col overflow-hidden bg-tone-2 ${canvasDragging ? "cursor-col-resize select-none" : ""}`}
            data-canvas-dragging={canvasDragging ? "" : undefined}
            data-motion-paused={!canvasMotion ? "true" : undefined}
          >
            {DESK_ORNAMENTS[deskOrnament]?.custom === "stream" && <KnowledgeStream scrollerRef={scroller} pageRef={page} paused={!canvasMotion} />}
            {DESK_ORNAMENTS[deskOrnament]?.custom === "contours" && <FlowingContours tile={920} grid={64} className="sd-contour-flow" maskClassName="sd-contour-mask-corners" />}
            <Manuscript
              measure={`${canvasWidth}px`}
              face={typeface.face}
              data-font={typeface.font}
              data-theme={PAPER_STOCKS[paperStock].theme}
              data-stock={paperStock}
              style={{ fontSize }}
              wrapClassName={`min-h-0 flex-1 relative ${DESK_ORNAMENTS[deskOrnament]?.custom ? "bg-transparent!" : ""}`}
              wrapRef={scroller}
              ref={page}
              tabIndex={0}
              aria-label={scene.title}
              className={`relative z-[1] text-pretty data-[align=center]:text-center data-[align=right]:text-right data-[align=justify]:text-justify [&>p]:indent-[1.6em] [&_h1+p]:indent-0 ${focus ? "[&_p:not([data-caret])]:text-fg-subtle" : ""}`}
              data-align={align}
              onContextMenu={openContext}
            >
              <p
                data-tone={toneOf(colorMap.chapter)}
                className={`m-0 text-center font-sans text-sm font-semibold indent-0! ${toneOf(colorMap.chapter) ? "text-(--tone)" : "text-fg-subtle"}`}
              >
                {scene.chapter.split(":")[0]}
              </p>
              <h1 className="text-center">{scene.title}</h1>
              {real ? (
                <>
                  <Prose work={work} />
                  <hr />
                  <ol className="text-sm text-fg-muted">
                    <li id="fn-1">{FOOTNOTE}</li>
                  </ol>
                </>
              ) : scene.id === AFTERWORD_ID ? (
                <AfterwordBody initialRefreshed={new URLSearchParams(location.search).get("figure") === "refreshed"} />
              ) : (
                <p>
                  <Found text={work.opening} query={find.query} at={{ n: 0 }} />
                </p>
              )}
              {["start", "end"].map((edge) => (
                <div
                  key={edge}
                  role="separator"
                  tabIndex={0}
                  aria-orientation="vertical"
                  aria-label="Resize canvas width"
                  aria-valuemin={CANVAS_MIN}
                  aria-valuemax={Math.max(canvasMax, canvasWidth)}
                  aria-valuenow={canvasWidth}
                  aria-valuetext={`${canvasWidth} pixels`}
                  data-canvas-edge={edge}
                  className={`sd-resize-handle m-0! max-md:hidden ${edge === "start" ? "start-[-12px]! end-auto! after:start-3 after:end-auto" : ""} ${canvasDragging ? "after:w-[3px] after:bg-accent" : ""}`}
                  onPointerDown={(event) => startCanvasDrag(event, edge)}
                  onPointerMove={moveCanvasDrag}
                  onPointerUp={endCanvasDrag}
                  onPointerCancel={endCanvasDrag}
                  onLostPointerCapture={endCanvasDrag}
                  onDoubleClick={resetCanvas}
                  onKeyDown={(event) => stepCanvas(event, edge)}
                />
              ))}
            </Manuscript>
            {canvasDragging && (
              <p className="pointer-events-none absolute start-1/2 top-3 z-10 m-0 -translate-x-1/2 bg-tone-3 px-3 py-1 text-sm shadow-md" role="status">
                {canvasWidth}px · double-click to reset
              </p>
            )}
          </div>
        </div>
        {inspector && !focus && (
          <>
            <div className="absolute inset-0 z-10 bg-canvas/60 min-[75rem]:hidden" aria-hidden="true" onClick={() => setInspector(false)} />
            <ResizablePanel
              edge="start"
              size={inspectorWidth}
              onSizeChange={setInspectorWidth}
              minSize={260}
              maxSize={560}
              label="Resize inspector"
              role="complementary"
              aria-label="Inspector"
              bodyProps={{ className: "flex min-h-0 flex-col overflow-hidden" }}
              className="min-h-0 bg-tone-0 shadow-(--sd-edge-left) max-[74.99rem]:absolute max-[74.99rem]:inset-y-0 max-[74.99rem]:right-0 max-[74.99rem]:z-20 max-[74.99rem]:w-[min(26rem,100%)]! max-[74.99rem]:shadow-lg"
            >
              <Inspector tab={tab} onTab={setTab} onCollapse={() => setInspector(false)} work={work} />
            </ResizablePanel>
          </>
        )}
      </div>
      <Menu open={menu.open} onOpenChange={(open) => setMenu((now) => ({ ...now, open }))}>
        <MenuContent label="Editor menu" anchor={menu.anchor}>
          {menu.text ? (
            <>
              <div className="sd-menu-tiles" role="group" aria-label="Quick actions">
                <MenuItem
                  aria-keyshortcuts="Control+C"
                  onSelect={() => {
                    navigator.clipboard?.writeText(menu.text).catch(() => {});
                    toast("Copied selection");
                  }}
                >
                  <Icon name="copy" />
                  Copy
                  <kbd>C</kbd>
                </MenuItem>
                <MenuItem aria-keyshortcuts="M" onSelect={() => addSelectionComment(menu.text)}>
                  <Icon name="comment" />
                  Comment
                  <kbd>M</kbd>
                </MenuItem>
                <MenuItem
                  aria-keyshortcuts="S"
                  onSelect={() => {
                    setMode("suggesting");
                    setInspector(true);
                    setTab("suggestions");
                  }}
                >
                  <Icon name="edit" />
                  Suggest
                  <kbd>S</kbd>
                </MenuItem>
                <MenuItem aria-keyshortcuts="A" onSelect={() => openAssist(`Rewrite: “${clip(menu.text, 120)}”`)}>
                  <Icon name="sparkle" />
                  Rewrite
                  <kbd>A</kbd>
                </MenuItem>
              </div>
              <MenuSeparator />
              <MenuLabel>“{clip(menu.text)}”</MenuLabel>
              <MenuItem
                disabled={viewing}
                aria-keyshortcuts="Control+X"
                onSelect={() => {
                  navigator.clipboard?.writeText(menu.text).catch(() => {});
                  toast("Cut selection");
                }}
              >
                <span>Cut</span>
                <kbd className="sd-kbd ms-auto">Ctrl X</kbd>
              </MenuItem>
              <MenuSeparator />
              {[
                ["bold", "Bold", "Ctrl B", "Control+B"],
                ["italic", "Italic", "Ctrl I", "Control+I"],
                ["underline", "Underline", "Ctrl U", "Control+U"],
                ["strike", "Strikethrough", null, undefined],
              ].map(([name, label, kbd, shortcut]) => (
                <MenuItemCheckbox
                  key={name}
                  checked={marks[name]}
                  hint={kbd ? <kbd className="sd-kbd">{kbd}</kbd> : undefined}
                  aria-keyshortcuts={shortcut}
                  onCheckedChange={flipMark(name)}
                  disabled={viewing}
                >
                  {label}
                </MenuItemCheckbox>
              ))}
              <MenuSeparator />
              <MenuItem hint={aiConnected ? aiModelName : "Not connected"} onSelect={() => openAssist(`Expand: “${clip(menu.text, 120)}”`)}>
                Ask AI to expand
              </MenuItem>
              {onSearchText && (
                <MenuItem aria-keyshortcuts="/" onSelect={() => onSearchText(menu.text)}>
                  <span>Search in book</span>
                  <kbd className="sd-kbd ms-auto">/</kbd>
                </MenuItem>
              )}
            </>
          ) : (
            <>
              <div className="sd-menu-tiles" role="group" aria-label="Quick actions">
                <MenuItem aria-keyshortcuts="Control+F" onSelect={() => setFind((now) => ({ ...now, open: true }))}>
                  <Icon name="search" />
                  Find
                  <kbd>^F</kbd>
                </MenuItem>
                <MenuItem aria-keyshortcuts="M" onSelect={() => addSelectionComment(scene.title)}>
                  <Icon name="comment" />
                  Comment
                  <kbd>M</kbd>
                </MenuItem>
                <MenuItem aria-keyshortcuts="A" onSelect={() => runAi("Continue")}>
                  <Icon name="sparkle" />
                  Continue
                  <kbd>A</kbd>
                </MenuItem>
                <MenuItem aria-keyshortcuts="F" onSelect={() => onFocus(!focus)}>
                  <Icon name="expand" />
                  Focus
                  <kbd>F</kbd>
                </MenuItem>
              </div>
              <MenuSeparator />
              <MenuItem disabled>
                <span>Paste</span>
                <kbd className="sd-kbd ms-auto">Ctrl V</kbd>
              </MenuItem>
              <MenuItem aria-keyshortcuts="S" onSelect={() => setMode((now) => (now === "suggesting" ? "editing" : "suggesting"))}>
                <span>{mode === "suggesting" ? "Return to editing" : "Suggest edit"}</span>
                <kbd className="sd-kbd ms-auto">S</kbd>
              </MenuItem>
              <MenuItem hint={aiConnected ? aiModelName : "Not connected"} onSelect={() => runAi("Continue")}>
                Ask AI: Continue writing
              </MenuItem>
              {onOpenSource && <MenuItem onSelect={() => onOpenSource(scene.id)}>Open sources</MenuItem>}
              <MenuSeparator />
              <MenuItemCheckbox checked={Boolean(focus)} hint={<kbd className="sd-kbd">F</kbd>} aria-keyshortcuts="F" onCheckedChange={onFocus}>
                Focus mode
              </MenuItemCheckbox>
              {canvasWidth !== CANVAS_DEFAULT && <MenuItem onSelect={() => setCanvasWidth(CANVAS_DEFAULT)}>Reset canvas width</MenuItem>}
            </>
          )}
        </MenuContent>
      </Menu>
      <CableOverlay
        enabled={showCables && !focus}
        activeRecord={activeRecord}
        activeThread={activeThread}
        sidebarTab={sidebarTab}
        inspectorOpen={inspector && !focus}
        inspectorTab={tab}
        checkView={checkView && real && checks.length > 0}
        hasAiDraft={Boolean(aiDraft) && real}
        suggestionPending={real && suggestion.state === "pending"}
        colorMap={colorMap}
        scrollerRef={scroller}
        pageRef={page}
        onSelectCable={selectCable}
      />
      {allScenes.length > 1 && (
        <>
          <StepBar label="Scene navigation" className="md:hidden">
            <StepButton label="Previous scene" disabled={!prevScene} onClick={() => prevScene && onSelectScene?.(prevScene.id)}>
              <Icon name="chevron-left" />
            </StepButton>
            <StepTrigger meta={`${sceneIndex + 1} of ${allScenes.length}`} onClick={() => setScenePickerOpen(true)}>
              {scene.title}
            </StepTrigger>
            <StepButton label="Next scene" disabled={!nextScene} onClick={() => nextScene && onSelectScene?.(nextScene.id)}>
              <Icon name="chevron-right" />
            </StepButton>
          </StepBar>
          <Sheet side="bottom" open={scenePickerOpen} onOpenChange={setScenePickerOpen}>
            <DialogHeader closeLabel="Close scene picker">Jump to scene</DialogHeader>
            <DialogBody>
              <PickerGrid label="Scenes">
                {allScenes.map((item, index) => (
                  <PickerCell
                    key={item.id}
                    current={item.id === scene.id}
                    aria-label={`${index + 1}: ${item.title}`}
                    onClick={() => {
                      onSelectScene?.(item.id);
                      setScenePickerOpen(false);
                    }}
                  >
                    {index + 1}
                  </PickerCell>
                ))}
              </PickerGrid>
            </DialogBody>
          </Sheet>
        </>
      )}
      <StatusBar work={work} scene={scene} tree={tree} words={words} manuscriptWords={manuscriptWords} goal={goal} onOpenAi={onOpenAi} />
    </div>
  );
}
