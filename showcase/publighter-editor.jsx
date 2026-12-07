import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Button,
  Icon,
  IconButton,
  Input,
  Manuscript,
  Menu,
  MenuContent,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuRadioGroup,
  MenuSeparator,
  MenuTrigger,
  StatusSegment,
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMore,
  ToolbarSeparator,
} from "../src/react/index.js";
import { COMMENTS, OPENINGS, SUGGESTIONS } from "./publighter-data.js";
import { Inspector } from "./publighter-inspector.jsx";
import { FOOTNOTE, Found, Prose, findCount, proseWords } from "./publighter-prose.jsx";

const MODES = { editing: ["Editing", "edit"], suggesting: ["Suggesting", "comment"], viewing: ["Viewing", "view"] };
const BLOCKS = { paragraph: "Paragraph", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", quote: "Quote" };
const ALIGNS = { left: ["Align left", "align-left"], center: ["Align center", "align-center"], right: ["Align right", "align-right"], justify: ["Justify", "align-justify"] };
const format = (n) => n.toLocaleString("en-US");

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

function FormattingToolbar({ work, viewing }) {
  const { marks, setMarks, block, setBlock, align, setAlign, find, setFind } = work;
  const flip = (name) => (pressed) => setMarks((now) => ({ ...now, [name]: pressed }));
  return (
    <Toolbar label="Formatting" className="shrink-0" data-landmark="formatting-toolbar">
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
      <ToolbarSeparator />
      <ToolbarGroup label="Text">
        {[
          ["bold", "Bold"],
          ["italic", "Italic"],
          ["underline", "Underline"],
          ["strike", "Strikethrough"],
        ].map(([name, label]) => (
          <ToolbarButton key={name} label={label} pressed={marks[name]} onPressedChange={flip(name)} disabled={viewing}>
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
      <ToolbarButton label="Comment on selection" className="@max-[42rem]:hidden" disabled={viewing} onClick={() => (work.setInspector(true), work.setTab("comments"))}>
        <Icon name="comment" />
      </ToolbarButton>
      <ToolbarButton disabled={viewing} onClick={() => (work.setInspector(true), work.setTab("assist"))}>
        <span className="sd-icon-text">
          <Icon name="sparkle" />
          <span className="@max-[42rem]:sr-only">Ask AI</span>
        </span>
      </ToolbarButton>
      <ToolbarGroup label="View" className="sd-toolbar-end @max-[42rem]:hidden">
        <ToolbarButton label="Find in document" data-find-toggle="" pressed={find.open} onPressedChange={(open) => setFind((now) => ({ ...now, open }))}>
          <Icon name="search" />
        </ToolbarButton>
        <ToolbarButton label="Focus mode" pressed={work.focus} onPressedChange={work.setFocus}>
          <Icon name="expand" />
        </ToolbarButton>
      </ToolbarGroup>
      <div className="sd-toolbar-end hidden @max-[42rem]:block">
        <ToolbarMore label="More tools">
          <MenuItemCheckbox checked={find.open} onCheckedChange={(open) => setFind((now) => ({ ...now, open }))}>
            Find in document
          </MenuItemCheckbox>
          <MenuItemCheckbox checked={work.focus} onCheckedChange={work.setFocus}>
            Focus mode
          </MenuItemCheckbox>
        </ToolbarMore>
      </div>
    </Toolbar>
  );
}

function DocumentHeader({ work, scene, onUpdateCheck, leading }) {
  const [modeName, modeIcon] = MODES[work.mode];
  const openComments = work.threads.filter((thread) => !thread.resolved).length;
  return (
    <header className="flex shrink-0 items-center gap-3 bg-tone-1 px-3 py-2 shadow-(--sd-edge-below)" data-landmark="document-app-bar">
      {leading}
      <div className="flex min-w-0 flex-1 flex-col min-[75rem]:w-[23.75rem] min-[75rem]:flex-none">
        <p className="m-0 hidden truncate text-sm text-fg-subtle md:block">My writing / {scene.chapter}</p>
        <div className="flex min-w-0 items-center gap-2">
          <p className="m-0 min-w-0 truncate">{scene.title}</p>
          <Badge className="max-md:hidden">Chapter</Badge>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-4 min-[75rem]:flex-1">
        <Menu>
          <MenuTrigger>
            <Button size="sm" aria-label={`Editing mode: ${modeName}`}>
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
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" aria-label={`Open comments ${openComments}`} aria-pressed={work.inspector && work.tab === "comments"} onClick={() => (work.inspector && work.tab === "comments" ? work.setInspector(false) : (work.setInspector(true), work.setTab("comments")))}>
          <Icon name="comment" />
          {openComments}
        </Button>
        <IconButton label="History" size="sm" variant="ghost" className="max-md:hidden" onClick={() => (work.setInspector(true), work.setTab("history"))}>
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
            <MenuItem className="md:hidden" onSelect={() => (work.setInspector(true), work.setTab("history"))}>
              History
            </MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={onUpdateCheck}>Check for updates</MenuItem>
          </MenuContent>
        </Menu>
        {!work.inspector && (
          <IconButton label="Open inspector" size="sm" variant="ghost" className="max-[74.99rem]:hidden" onClick={() => work.setInspector(true)}>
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

function StatusBar({ work, words, manuscriptWords, goal, onOpenAi }) {
  return (
    <footer className="sd-statusbar" aria-label="Editor status" data-landmark="status-bar">
      <StatusSegment>{format(words)} words</StatusSegment>
      <StatusSegment className="max-md:hidden">
        {format(manuscriptWords)} of {format(goal)}
      </StatusSegment>
      {work.mode === "suggesting" && <StatusSegment tone="warning">Mode: Suggesting</StatusSegment>}
      <StatusSegment end tone="success">
        Saved
      </StatusSegment>
      <StatusSegment tone="success" className="max-md:hidden">
        Index current
      </StatusSegment>
      <StatusSegment className="max-md:hidden" pressed={work.auto} onClick={() => work.setAuto(!work.auto)}>
        {work.auto ? "Auto on" : "Auto off"}
      </StatusSegment>
      <StatusSegment className="max-md:hidden" onClick={onOpenAi}>
        No AI connected
      </StatusSegment>
    </footer>
  );
}

/** One scene's page, with the toolbar above it, the inspector beside it and the status bar under it. */
export function Workspace({ scene, manuscriptWords, goal, focus, onFocus, onWords, onRecord, onOpenAi, onUpdateCheck, leading }) {
  const [mode, setMode] = useState("editing");
  const [tab, setTab] = useState("assist");
  const [inspector, setInspector] = useState(() => matchMedia("(min-width: 75rem)").matches);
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
  const scroller = useRef(null);
  const viewing = mode === "viewing";
  const real = scene.id === "sc-1-1";
  const words = real ? proseWords(suggestion) : scene.words;
  useEffect(() => {
    if (real) onWords(words);
  }, [real, words, onWords]);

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
  const work = {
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
    opening: real ? null : OPENINGS[scene.id],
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
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-focus={focus ? "true" : undefined}>
      <DocumentHeader work={work} scene={scene} onUpdateCheck={onUpdateCheck} leading={leading} />
      <div className="relative flex min-h-0 flex-1">
        <div className="@container flex min-h-0 min-w-0 flex-1 flex-col">
          <FormattingToolbar work={work} viewing={viewing} />
          {find.open && <FindBar work={work} />}
          <Manuscript
            measure="700px"
            face="reading"
            wrapClassName="min-h-0 flex-1"
            wrapRef={scroller}
            tabIndex={0}
            aria-label={scene.title}
            className={`text-pretty data-[align=center]:text-center data-[align=right]:text-right data-[align=justify]:text-justify [&>p]:indent-[1.6em] [&_h1+p]:indent-0 ${focus ? "[&_p:not([data-caret])]:text-fg-subtle" : ""}`}
            data-align={align}
          >
            <p className="m-0 text-center font-sans text-sm font-semibold text-fg-subtle indent-0!">{scene.chapter.split(":")[0]}</p>
            <h1 className="text-center">{scene.title}</h1>
            {real ? (
              <>
                <Prose work={work} />
                <hr />
                <ol className="text-sm text-fg-muted">
                  <li id="fn-1">{FOOTNOTE}</li>
                </ol>
              </>
            ) : (
              <p>
                <Found text={OPENINGS[scene.id]} query={find.query} at={{ n: 0 }} />
              </p>
            )}
          </Manuscript>
        </div>
        {inspector && !focus && (
          <>
            <div className="absolute inset-0 z-10 bg-canvas/60 min-[75rem]:hidden" aria-hidden="true" onClick={() => setInspector(false)} />
            <aside
              aria-label="Inspector"
              className="flex min-h-0 w-[26rem] shrink-0 flex-col bg-tone-1 shadow-(--sd-edge-left) max-[74.99rem]:absolute max-[74.99rem]:inset-y-0 max-[74.99rem]:right-0 max-[74.99rem]:z-20 max-[74.99rem]:w-[min(26rem,100%)] max-[74.99rem]:shadow-lg"
            >
              <Inspector tab={tab} onTab={setTab} onCollapse={() => setInspector(false)} work={work} />
            </aside>
          </>
        )}
      </div>
      <StatusBar work={work} words={words} manuscriptWords={manuscriptWords} goal={goal} onOpenAi={onOpenAi} />
    </div>
  );
}
