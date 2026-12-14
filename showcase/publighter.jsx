import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { mountReactBar } from "./viewport.js";
import { cycleTheme, hotkeys, initKeyboard, initScrollbars, toast } from "../src/js/index.js";
import {
  AppShell,
  Button,
  Dialog,
  DialogBody,
  DialogHeader,
  EmptyState,
  Icon,
  ShellContent,
  ShellMain,
  ShellToggle,
  ShellTopbar,
  Sidebar,
  SidebarHead,
  SidebarLink,
  SidebarTitle,
} from "../src/react/index.js";
import { Binder, Knowledge, SearchPanel } from "./publighter-binder.jsx";
import { Workspace } from "./publighter-editor.jsx";
import { ResearchScreen } from "./publighter-research.jsx";
import { AccountScreen, AiScreen, FONT_SIZE_DEFAULT, PublishScreen, SourcesScreen, StudioScreen } from "./publighter-screens.jsx";
import { BOOK, BOOK_TREE, COMMENTS, DEFAULT_COLOR_MAP, EXPORTS, RECORDS, SEARCH_INDEX, SOURCES, WORD_GOAL, addNode, filterTree, flattenTreeScenes, locateNode, moveNode, removeNode, stepNode, toneOf, updateNode } from "./publighter-data.js";

mountReactBar();
initScrollbars();
initKeyboard();
hotkeys({ "shift+t": cycleTheme });

const SCREENS = [
  { id: "write", label: "Write", icon: "write" },
  { id: "publish", label: "Publish", icon: "publish" },
  { id: "sources", label: "Sources", icon: "bookmark" },
  { id: "research", label: "Research", icon: "chart" },
  { id: "studio", label: "Studio", icon: "object" },
  { id: "ai", label: "AI", icon: "sparkle" },
  { id: "account", label: "Account", icon: "account" },
];

const PANEL = "min-h-0 flex-1 flex-col [&:not([hidden])]:flex";
const DEFAULT_SIDEBAR = 480;
const MIN_SIDEBAR = 216;
const MAX_SIDEBAR = 600;
const SIDEBAR_STEP = 16;
const initialSidebarWidth = () => {
  if (typeof matchMedia === "undefined") return DEFAULT_SIDEBAR;
  if (matchMedia("(min-width: 100rem)").matches) return 480;
  if (matchMedia("(min-width: 85rem)").matches) return 440;
  return 380;
};

const chapterOf = (scene) => scene.path.find((part) => part.startsWith("Chapter")) ?? scene.path.at(-1) ?? BOOK.title;
const withChapter = (scene) => ({ ...scene, chapter: chapterOf(scene) });
const clampSidebar = (width) => Math.min(MAX_SIDEBAR, Math.max(MIN_SIDEBAR, Math.round(width)));

const SIDEBAR_TABS = [
  { id: "binder", label: "Binder", shortcut: "G B" },
  { id: "knowledge", label: "Knowledge", shortcut: "G K" },
  { id: "search", label: "Search", shortcut: "G S" },
];

const SHORTCUT_GROUPS = [
  {
    group: "Navigation",
    items: [
      [["G", "B"], "Binder tab"],
      [["G", "K"], "Knowledge tab"],
      [["G", "S"], "Search tab"],
      [["/"], "Filter binder or search"],
      [["J"], "Next scene"],
      [["K"], "Previous scene"],
      [["Ctrl", "\\"], "Toggle sidebar"],
      [["Ctrl", "."], "Toggle inspector"],
    ],
  },
  {
    group: "Writing & formatting",
    items: [
      [["Ctrl", "B"], "Bold"],
      [["Ctrl", "I"], "Italic"],
      [["Ctrl", "U"], "Underline"],
      [["Ctrl", "F"], "Find in document"],
      [["Ctrl", "Z"], "Undo suggestion"],
      [["F"], "Toggle focus mode"],
      [["M"], "Comments"],
      [["S"], "Suggesting mode"],
      [["A"], "Ask AI"],
      [["H"], "Version history"],
    ],
  },
  {
    group: "Scene & workspace",
    items: [
      [["I"], "Toggle AI access on hovered or active scene"],
      [["P"], "Pause or resume canvas dust motion"],
      [["Shift", "T"], "Cycle theme"],
      [["?"], "Keyboard shortcuts"],
    ],
  },
];

function ShortcutsDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>Keyboard shortcuts</DialogHeader>
      <DialogBody>
        {SHORTCUT_GROUPS.map(({ group, items }) => (
          <div key={group} className="mb-4 last:mb-0">
            <p className="sd-shortcuts-group">{group}</p>
            <dl className="sd-shortcuts">
              {items.map(([keys, desc]) => (
                <div key={desc} className="contents">
                  <dt>
                    {keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </dt>
                  <dd>{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </DialogBody>
    </Dialog>
  );
}

const PinSidebar = () => (
  <ShellToggle target="sidebar" className="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" aria-keyshortcuts="Control+\\">
    <Icon name="chevrons-right" />
  </ShellToggle>
);

function MastheadOrnament({ tone = "extra" }) {
  const accent = toneOf(tone);
  return (
    <svg
      aria-hidden="true"
      data-tone={accent}
      viewBox="0 0 300 68"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      shapeRendering="geometricPrecision"
    >
      <circle cx="294" cy="64" r="22" stroke={accent ? "var(--tone)" : "var(--sd-fg)"} strokeOpacity="0.6" strokeWidth="1.3" />
      <circle cx="294" cy="64" r="38" stroke="var(--sd-fg)" strokeOpacity="0.22" strokeWidth="1" />
      <circle cx="294" cy="64" r="56" stroke="var(--sd-fg)" strokeOpacity="0.16" strokeWidth="1" />
      <circle cx="294" cy="64" r="76" stroke="var(--sd-fg)" strokeOpacity="0.11" strokeWidth="1" />
      <circle cx="294" cy="64" r="98" stroke="var(--sd-fg)" strokeOpacity="0.07" strokeWidth="1" />
      <circle cx="294" cy="64" r="122" stroke="var(--sd-fg)" strokeOpacity="0.045" strokeWidth="1" />
    </svg>
  );
}

function PublighterMark({ compact = false, sparkTone = "extra" }) {
  const tone = toneOf(sparkTone);
  return (
    <span
      data-tone={tone}
      className={`relative z-10 inline-flex shrink-0 items-center justify-center rounded-sm ${tone ? "bg-(--tone)" : "bg-fg"} ${compact ? "size-6" : "size-9"}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 28 28" className={compact ? "size-4" : "size-[22px]"} fill="none">
        <path
          fill="var(--sd-on-primary)"
          fillRule="evenodd"
          d="M7.5 5h8.2c4.5 0 7.3 2.5 7.3 6.5S20.2 18 15.7 18h-3.5v5H7.5V5Zm4.7 4v5h3.3c1.8 0 2.9-.9 2.9-2.5S17.3 9 15.5 9h-3.3Z"
        />
      </svg>
    </span>
  );
}

function UpdateBanner({ onCheck }) {
  const [busy, setBusy] = useState(false);
  const check = () => {
    setBusy(true);
    setTimeout(() => (setBusy(false), onCheck?.()), 700);
  };
  return (
    <div className="sd-banner shrink-0" role="status">
      <b>Update required</b>
      <span>This version of Publighter can no longer use sync and publishing; version 2.0.0 or newer can. No update is available yet. Everything else keeps working on this computer.</span>
      <div className="sd-banner-actions">
        <Button size="sm" busy={busy} onClick={check}>
          Check again
        </Button>
      </div>
    </div>
  );
}

function SidebarResizer({ width, onWidth, onResizing }) {
  const drag = useRef(null);
  const end = () => {
    drag.current = null;
    onResizing(false);
  };
  const onKeyDown = (event) => {
    if (event.key === "Escape" && drag.current) {
      onWidth(drag.current.width);
      end();
      return;
    }
    const sign = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const step = SIDEBAR_STEP * (event.shiftKey ? 4 : 1);
    let next;
    if (event.key === "ArrowRight") next = width + step * sign;
    else if (event.key === "ArrowLeft") next = width - step * sign;
    else if (event.key === "Home") next = MIN_SIDEBAR;
    else if (event.key === "End") next = MAX_SIDEBAR;
    if (next === undefined) return;
    event.preventDefault();
    onWidth(clampSidebar(next));
  };
  return (
    <div
      className="sd-sidebar-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-controls="app-sidebar"
      aria-valuemin={MIN_SIDEBAR}
      aria-valuemax={MAX_SIDEBAR}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointer: event.pointerId, from: event.clientX, width, sign: getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1 };
        onResizing(true);
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start || event.pointerId !== start.pointer) return;
        onWidth(clampSidebar(start.width + (event.clientX - start.from) * start.sign));
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={() => onWidth(DEFAULT_SIDEBAR)}
      onKeyDown={onKeyDown}
    />
  );
}

function App() {
  const urlParams = useMemo(() => new URLSearchParams(location.search), []);
  const [screen, setScreen] = useState(() => (SCREENS.some((item) => item.id === urlParams.get("screen")) ? urlParams.get("screen") : "write"));
  const [sidebarTab, setSidebarTab] = useState("binder");
  const [selected, setSelected] = useState(() => urlParams.get("scene") ?? "sc-1-1");
  const [trashedIds, setTrashedIds] = useState([]);
  const [tree, setTree] = useState(BOOK_TREE);
  const [record, setRecord] = useState(null);
  const [focus, setFocus] = useState(false);
  const [sidebar, setSidebar] = useState("pinned");
  const [sidebarWidth, setSidebarWidth] = useState(initialSidebarWidth);
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [openWords, setOpenWords] = useState(null);
  const [update, setUpdate] = useState(() => new URLSearchParams(location.search).get("state") === "update-required");
  const [noAi, setNoAi] = useState(["sc-4-3"]);
  const [searchQuery, setSearchQuery] = useState("bindery");
  const [wordGoal, setWordGoal] = useState(WORD_GOAL);
  const [fontSize, setFontSize] = useState(FONT_SIZE_DEFAULT);
  const [editorFont, setEditorFont] = useState("geist");
  const [paperStock, setPaperStock] = useState("charcoal");
  const [deskOrnament, setDeskOrnament] = useState("stream");
  const [colorMap, setColorMap] = useState(DEFAULT_COLOR_MAP);
  const changeColor = (key, tone) => setColorMap((now) => ({ ...now, [key]: tone }));
  const resetColors = () => setColorMap(DEFAULT_COLOR_MAP);
  const [sources, setSources] = useState(SOURCES);
  const [sourceId, setSourceId] = useState(SOURCES[0].id);
  const [records, setRecords] = useState(RECORDS);
  const [exportRows, setExportRows] = useState(EXPORTS);
  const [openComments, setOpenComments] = useState(COMMENTS.length);
  const [publish, setPublish] = useState({ format: "epub", title: BOOK.title, author: "Marguerite Hale", trim: "6 × 9 in", typeface: "Geist", footnotes: true, rightPages: true, alternates: false });
  const [aiConfig, setAiConfig] = useState({ connected: true, provider: "ollama", endpoint: "http://127.0.0.1:11434", model: "llama3.3:70b", context: 32768, respectNoAi: true, grounded: true, continuity: false, localOnly: true });
  const [profile, setProfile] = useState({ name: "Marguerite Hale", pen: "M. R. Hale", email: "marguerite@hale-books.example" });
  const [lastBackup, setLastBackup] = useState("Yesterday, 21:40");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const filterInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const tabRefs = useRef({});

  const allScenes = useMemo(() => flattenTreeScenes(tree).map(withChapter), [tree]);
  const liveTree = useMemo(() => filterTree(tree, trashedIds, openWords !== null ? { "sc-1-1": openWords } : {}), [tree, trashedIds, openWords]);
  const liveScenes = useMemo(() => flattenTreeScenes(liveTree).map(withChapter), [liveTree]);
  const trashed = trashedIds.map((id) => locateNode(tree, id)?.node).filter(Boolean);
  const total = liveScenes.filter((item) => !item.note).reduce((sum, item) => sum + item.words, 0);
  const scene = allScenes.find((item) => item.id === selected) ?? null;
  const first = allScenes.find((item) => !trashedIds.includes(item.id));

  const trash = (id) => {
    const gone = new Set(flattenTreeScenes(locateNode(liveTree, id)?.node ?? { kind: "folder", children: [] }).map((item) => item.id));
    if (locateNode(liveTree, id)?.node.kind === "scene") gone.add(id);
    setTrashedIds((now) => [...now, id]);
    if (gone.has(selected)) setSelected(liveScenes.find((item) => !gone.has(item.id))?.id ?? null);
  };
  const restore = (id) => {
    setTrashedIds((now) => now.filter((item) => item !== id));
    if (selected === null) setSelected(flattenTreeScenes(locateNode(tree, id)?.node ?? { kind: "folder", children: [] })[0]?.id ?? id);
  };
  const deleteForever = (id) => {
    setTrashedIds((now) => now.filter((item) => item !== id));
    setTree((now) => removeNode(now, id));
  };
  const renameNode = (id, title) => setTree((now) => updateNode(now, id, (node) => ({ ...node, title })));
  const setStatus = (id, status) => setTree((now) => updateNode(now, id, (node) => ({ ...node, statusSet: status })));
  const toggleNote = (id) => setTree((now) => updateNode(now, id, (node) => ({ ...node, note: !node.note })));
  const move = (id, place) => setTree((now) => moveNode(now, id, place));
  const step = (id, delta) => setTree((now) => stepNode(now, id, delta));
  const create = (kind, parentId) => {
    const id = `${kind === "scene" ? "sc" : "fo"}-new-${Date.now()}`;
    const node = kind === "scene" ? { kind: "scene", id, title: "Untitled", words: 0, excerpt: "" } : { kind: "folder", id, title: "Untitled folder", children: [] };
    setTree((now) => addNode(now, parentId, node));
    if (kind === "scene") setSelected(id);
    return id;
  };
  const toggleNoAi = (id) => setNoAi((now) => (now.includes(id) ? now.filter((item) => item !== id) : [...now, id]));
  const openRecord = (id) => {
    setRecord(id);
    setSidebarTab("knowledge");
    setSidebar("pinned");
    setFocus(false);
    if (matchMedia("(max-width: 47.99rem)").matches) setDrawer(true);
  };
  const goScreen = (id) => {
    setScreen(id);
    setFocus(false);
    setDrawer(false);
  };
  const openScene = (id) => {
    setSelected(id);
    goScreen("write");
  };
  const openSource = (id) => {
    if (typeof id === "string" && id.startsWith("src-")) setSourceId(id);
    goScreen("sources");
  };
  const searchBook = (query) => {
    setSearchQuery(query);
    setSidebarTab("search");
    setSidebar("pinned");
  };
  const aiChange = (patch) => setAiConfig((now) => ({ ...now, ...patch }));
  const recordChange = (id, patch) => setRecords((now) => now.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const removeSource = (id) => setSources((now) => now.filter((item) => item.id !== id));
  const reportComments = useCallback((count) => setOpenComments(count), []);

  useEffect(() => {
    const stepScene = (delta) => {
      if (liveScenes.length === 0) return;
      const index = liveScenes.findIndex((item) => item.id === selected);
      const next = liveScenes[(index + delta + liveScenes.length) % liveScenes.length];
      if (next) openScene(next.id);
    };
    const showSidebarTab = (tab) => {
      setSidebarTab(tab);
      setSidebar("pinned");
      setFocus(false);
    };
    return hotkeys({
      "mod+\\": () => setSidebar((now) => (now === "collapsed" ? "pinned" : "collapsed")),
      "g b": () => showSidebarTab("binder"),
      "g k": () => showSidebarTab("knowledge"),
      "g s": () => showSidebarTab("search"),
      "/": (event) => {
        event.preventDefault();
        setSidebar("pinned");
        setFocus(false);
        if (sidebarTab === "search") {
          requestAnimationFrame(() => searchInputRef.current?.focus());
        } else {
          setSidebarTab("binder");
          requestAnimationFrame(() => filterInputRef.current?.focus());
        }
      },
      j: () => stepScene(1),
      k: () => stepScene(-1),
      "?": () => setShortcutsOpen((open) => !open),
    });
  }, [liveScenes, selected, sidebarTab]);

  const onTabKeyDown = (event, index) => {
    const count = SIDEBAR_TABS.length;
    let next = null;
    if (event.key === "ArrowRight") next = (index + 1) % count;
    else if (event.key === "ArrowLeft") next = (index - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null) return;
    event.preventDefault();
    const tab = SIDEBAR_TABS[next].id;
    setSidebarTab(tab);
    tabRefs.current[tab]?.focus();
  };

  const label = SCREENS.find((item) => item.id === screen).label;
  const leading = sidebar === "collapsed" ? <PinSidebar /> : null;

  return (
    <AppShell
      sidebar={focus ? "collapsed" : sidebar}
      onSidebarChange={setSidebar}
      drawer={drawer}
      onDrawerChange={setDrawer}
      style={{ "--shell-rail": "0px", "--shell-sidebar": `${sidebarWidth}px` }}
      data-resizing={sidebarResizing ? "" : undefined}
    >
      <ShellTopbar>
        <ShellToggle target="drawer" className="sd-btn sd-btn-ghost sd-btn-icon" aria-label="Open navigation" aria-controls="app-sidebar">
          <Icon name="menu" />
        </ShellToggle>
        <span className="inline-flex items-center gap-2">
          <PublighterMark compact sparkTone={colorMap.book} />
          <span className="sd-wordmark">Publighter</span>
        </span>
        <span className="sd-shell-topbar-label">{label}</span>
      </ShellTopbar>

      <Sidebar id="app-sidebar" aria-label="App sidebar" data-landmark="app-sidebar" className="bg-tone-0!">
        <SidebarHead className="relative h-[4.75rem] items-stretch! gap-1! overflow-hidden bg-tone-0 p-1!">
          <div className="relative flex min-w-0 flex-1 items-center gap-3 overflow-hidden bg-tone-1 px-3.5">
            <MastheadOrnament tone={colorMap.book} />
            <PublighterMark sparkTone={colorMap.book} />
            <SidebarTitle className="@container relative z-10 flex flex-col leading-tight">
              <span className="sd-brand-spectrum w-fit text-[1.1875rem] font-semibold tracking-tight">
                Publighter
              </span>
              <span className="sd-slogan-fade w-fit truncate text-3xs font-medium tracking-normal @max-[10rem]:hidden">
                publishing made lighter
              </span>
            </SidebarTitle>
          </div>
          <div className="flex w-[3.25rem] shrink-0 items-center justify-center bg-tone-1">
            <ShellToggle target="sidebar" className="sd-btn sd-btn-ghost sd-btn-icon" aria-keyshortcuts="Control+\\">
              <Icon name="chevrons-left" />
            </ShellToggle>
          </div>
        </SidebarHead>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <nav aria-label="Screens" className="shrink-0 bg-tone-0 py-2">
            {SCREENS.map((item) => (
              <SidebarLink
                key={item.id}
                href="#"
                current={screen === item.id}
                onClick={(event) => {
                  event.preventDefault();
                  goScreen(item.id);
                }}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </SidebarLink>
            ))}
          </nav>
          <div className="flex min-h-[26rem] flex-1 flex-col bg-tone-1 shadow-(--sd-edge-above)">
            <div role="tablist" aria-label="Sidebar view" className="flex h-[3.125rem] shrink-0 items-stretch gap-1 overflow-x-auto bg-tone-0 p-1 pb-0.5">
              {SIDEBAR_TABS.map((tab, index) => {
                const active = sidebarTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(node) => {
                      tabRefs.current[tab.id] = node;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-keyshortcuts={tab.shortcut}
                    tabIndex={active ? 0 : -1}
                    className={`relative flex h-full min-w-max flex-auto items-center justify-center gap-1.5 px-2 text-sm transition-colors ${
                      active
                        ? "bg-raised font-semibold text-fg after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-fg after:content-['']"
                        : "bg-tone-1 font-medium text-fg-muted hover:bg-tone-2 hover:text-fg"
                    }`}
                    onClick={() => setSidebarTab(tab.id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {sidebarTab === "binder" && (
              <div className={PANEL}>
                <Binder
                  tree={liveTree}
                  goal={wordGoal}
                  trashed={trashed}
                  selected={selected}
                  noAi={noAi}
                  aiConnected={aiConfig.connected}
                  colorMap={colorMap}
                  filterRef={filterInputRef}
                  onToggleNoAi={toggleNoAi}
                  onSelect={(id) => (setSelected(id), goScreen("write"))}
                  onTrash={trash}
                  onRestore={restore}
                  onDeleteForever={deleteForever}
                  onRename={renameNode}
                  onStatus={setStatus}
                  onToggleNote={toggleNote}
                  onMove={move}
                  onStep={step}
                  onCreate={create}
                  onReadFolder={(id) => toast(`Reading “${locateNode(tree, id)?.node.title}” as one manuscript`)}
                  onShareFolder={(id) => toast(`Sharing “${locateNode(tree, id)?.node.title}” with other writers`)}
                />
              </div>
            )}
            {sidebarTab === "knowledge" && (
              <div className={PANEL}>
                <Knowledge records={records} current={record} colorMap={colorMap} onSelectRecord={setRecord} />
              </div>
            )}
            {sidebarTab === "search" && (
              <div className={PANEL}>
                <SearchPanel index={SEARCH_INDEX} query={searchQuery} onQueryChange={setSearchQuery} inputRef={searchInputRef} />
              </div>
            )}
          </div>
        </div>
        <SidebarResizer width={sidebarWidth} onWidth={setSidebarWidth} onResizing={setSidebarResizing} />
      </Sidebar>

      <ShellMain id="main" tabIndex={-1} data-joined="">
        {update && <UpdateBanner />}
        {screen === "write" && scene !== null && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <Workspace
              scene={scene}
              tree={liveTree}
              onSelectScene={openScene}
              manuscriptWords={total}
              goal={wordGoal}
              focus={focus}
              onFocus={setFocus}
              onWords={setOpenWords}
              onRecord={openRecord}
              onOpenAi={() => goScreen("ai")}
              onUpdateCheck={() => setUpdate(true)}
              fontSize={fontSize}
              onFontSizeChange={setFontSize}
              editorFont={editorFont}
              onEditorFontChange={setEditorFont}
              paperStock={paperStock}
              onPaperStockChange={setPaperStock}
              deskOrnament={deskOrnament}
              onDeskOrnamentChange={setDeskOrnament}
              sidebarTab={sidebarTab}
              activeRecord={record}
              colorMap={colorMap}
              aiConnected={aiConfig.connected}
              aiModelName={aiConfig.model}
              onSearchText={searchBook}
              onOpenSource={openSource}
              sources={sources}
              onOpenComments={reportComments}
              onOpenShortcuts={() => setShortcutsOpen(true)}
              leading={sidebar === "collapsed" && !focus ? <PinSidebar /> : null}
            />
          </ShellContent>
        )}
        {screen === "write" && scene === null && (
          <ShellContent>
            {sidebar === "collapsed" && <PinSidebar />}
            <EmptyState title="No documents yet." action={first ? <Button onClick={() => setSelected(first.id)}>Open {first.title}</Button> : null}>
              {first ? "Pick a document from the binder." : "Restore a document from the Trash."}
            </EmptyState>
          </ShellContent>
        )}
        {screen === "publish" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <PublishScreen
              leading={leading}
              settings={publish}
              onSettings={(patch) => setPublish((now) => ({ ...now, ...patch }))}
              exports={exportRows}
              onExport={(row) => setExportRows((now) => [row, ...now])}
              total={total}
              goal={wordGoal}
              sceneCount={liveScenes.length}
              noAiCount={noAi.length}
              openComments={openComments}
              onGo={goScreen}
            />
          </ShellContent>
        )}
        {screen === "sources" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <SourcesScreen
              leading={leading}
              sources={sources}
              onAdd={(source) => (setSources((now) => [...now, source]), setSourceId(source.id))}
              onRemove={removeSource}
              selectedId={sourceId}
              onSelect={setSourceId}
              scenes={allScenes}
              onOpenScene={openScene}
            />
          </ShellContent>
        )}
        {screen === "research" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <ResearchScreen leading={leading} params={urlParams} />
          </ShellContent>
        )}
        {screen === "studio" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <StudioScreen
              leading={leading}
              tree={liveTree}
              scenes={liveScenes}
              records={records}
              onAddRecord={(item) => setRecords((now) => [...now, item])}
              onChangeRecord={recordChange}
              noAi={noAi}
              goal={wordGoal}
              total={total}
              onOpenScene={openScene}
              onOpenWrite={() => goScreen("write")}
              colorMap={colorMap}
            />
          </ShellContent>
        )}
        {screen === "ai" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <AiScreen leading={leading} config={aiConfig} onConfig={aiChange} noAiCount={noAi.length} />
          </ShellContent>
        )}
        {screen === "account" && (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <AccountScreen
              leading={leading}
              profile={profile}
              onProfile={setProfile}
              vault={{ path: "~/Documents/Publighter/Brindle Cross", sync: update ? "Paused until you update" : "Up to date", lastBackup }}
              onBackup={() => setLastBackup("Just now")}
              fontSize={fontSize}
              onFontSize={setFontSize}
              editorFont={editorFont}
              onEditorFont={setEditorFont}
              paperStock={paperStock}
              onPaperStock={setPaperStock}
              deskOrnament={deskOrnament}
              onDeskOrnament={setDeskOrnament}
              colorMap={colorMap}
              onColorMap={changeColor}
              onResetColorMap={resetColors}
              wordGoal={wordGoal}
              onWordGoal={setWordGoal}
              onUpdateCheck={() => setUpdate(true)}
            />
          </ShellContent>
        )}
      </ShellMain>
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </AppShell>
  );
}

createRoot(document.getElementById("root")).render(<App />);
