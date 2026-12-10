import { useState } from "react";
import { getTheme, setTheme } from "../src/js/index.js";
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  Field,
  Icon,
  IconButton,
  Input,
  Radio,
  RadioGroup,
  Segment,
  SegmentedControl,
  Select,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Textarea,
  WeightedBar,
} from "../src/react/index.js";
import { BOOK, COLOR_MAP_GROUPS, DEFAULT_COLOR_MAP, DESK_ORNAMENTS, FORMAT_TONE, PAPER_STOCKS, SCENE_STATUS, SIGNAL_TONES, SOURCE_TONE, flattenTreeScenes, hierarchyRoleOf, toneOf } from "./publighter-data.js";

const fmt = (n) => n.toLocaleString("en-US");
const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;
const STATUS_LABEL = { done: "Done", draft: "Draft", outline: "Outline" };
const BAR_STATE = { done: "current", draft: undefined, outline: "planned" };
const chapterOf = (scene) => scene.path.find((part) => part.startsWith("Chapter")) ?? scene.path.at(-1) ?? BOOK.title;

export const FORMATS = {
  epub: { label: "EPUB", short: "EPUB", description: "Reflowable ebook for Kindle, Apple Books and Kobo.", factor: 0.4 },
  pdf: { label: "Print PDF", short: "PDF", description: "Fixed pages at the chosen trim size, ready for a printer.", factor: 6 },
  docx: { label: "Word (.docx)", short: "DOCX", description: "Editable manuscript for an editor or an agent.", factor: 1.2 },
  md: { label: "Markdown", short: "MD", description: "Plain text with headings, one file per book.", factor: 0.5 },
};
const TRIMS = ["6 × 9 in", "5.5 × 8.5 in", "A5", "Reflowable"];
const TYPEFACES = ["Geist", "Literata", "Source Code Pro"];
const KINDS = ["Character", "Place", "Object"];
const SOURCE_KINDS = ["Book", "Archive", "Interview", "Article"];
const PROVIDERS = {
  ollama: { label: "Ollama (local)", endpoint: "http://127.0.0.1:11434" },
  llamacpp: { label: "llama.cpp server", endpoint: "http://127.0.0.1:8080" },
  lmstudio: { label: "LM Studio", endpoint: "http://127.0.0.1:1234" },
  openai: { label: "OpenAI-compatible", endpoint: "http://127.0.0.1:8000/v1" },
};
const MODELS = ["llama3.3:70b", "qwen3:32b", "mistral-small:24b", "gemma3:27b"];
const CONTEXTS = [8192, 16384, 32768, 65536];
const MANUSCRIPT_FONTS = [
  ["geist", "Geist"],
  ["literata", "Literata"],
  ["leon-sans", "Leon Sans"],
  ["system", "System UI"],
  ["mono", "Source Code Pro"],
];
const THEME_NAMES = [
  ["ink", "Ink"],
  ["graphite", "Graphite"],
  ["paper", "Paper"],
  ["auto", "Auto"],
];

export const FONT_SIZE_MIN = 14;
export const FONT_SIZE_MAX = 32;
export const FONT_SIZE_DEFAULT = 17;

export function ScreenFrame({ leading, title, summary, actions, wide, children }) {
  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-3 bg-tone-1 px-3 py-2 shadow-(--sd-edge-below)" data-landmark="document-app-bar">
        {leading}
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="m-0 truncate text-[1.1875rem] font-semibold tracking-(--tracking-tight)">{title}</h1>
          <p className="m-0 truncate text-sm text-fg-subtle">{summary}</p>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-6 max-md:p-4">
        <div className={`sd-regions w-full ${wide ? "" : "max-w-[64rem]"}`}>{children}</div>
      </div>
    </>
  );
}

export function Region({ title, meta, children, className = "" }) {
  return (
    <section className={`sd-region ${className}`} aria-label={title}>
      <div className="sd-region-head">
        <h2 className="sd-region-title">{title}</h2>
        {meta && <span className="sd-region-meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

function StatusDot({ status }) {
  return <span className="sd-status shrink-0" data-tone={SCENE_STATUS[status]} role="img" aria-label={STATUS_LABEL[status]} />;
}

export function PublishScreen({ leading, settings, onSettings, exports, onExport, total, goal, sceneCount, noAiCount, openComments, onGo }) {
  const format = FORMATS[settings.format];
  const exportBook = () => {
    const when = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const kb = Math.max(1, Math.round(total * 0.012 * format.factor));
    onExport({ id: `ex-${Date.now()}`, name: `${settings.title}, ${format.label}`, format: format.short, scope: "All scenes", when, size: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB` });
  };
  const checks = [
    { id: "words", ok: total >= goal, label: `${fmt(total)} of ${fmt(goal)} words`, detail: total >= goal ? "Goal reached." : `${fmt(goal - total)} words to the goal.`, action: "Open Write", target: "write" },
    { id: "noai", ok: true, label: plural(noAiCount, "scene") + " excluded from AI", detail: "These scenes stay out of every model prompt.", action: "Review in Studio", target: "studio" },
    { id: "comments", ok: openComments === 0, label: plural(openComments, "open comment"), detail: openComments === 0 ? "Every thread is resolved." : "Resolve threads before sending to readers.", action: "Open Write", target: "write" },
    { id: "continuity", ok: false, label: "Tomas Veale: 30 vs 26 years", detail: "Continuity warning between chapter 1 and chapter 4.", action: "Open Studio", target: "studio" },
  ];
  return (
    <ScreenFrame
      leading={leading}
      title="Publish"
      summary={`${settings.title} · ${fmt(total)} words · ${plural(sceneCount, "scene")}`}
      actions={
        <Button variant="primary" size="sm" onClick={exportBook}>
          <Icon name="download" />
          Export book
        </Button>
      }
    >
      <Region title="Format">
        <RadioGroup label="Export format" value={settings.format} onValueChange={(next) => onSettings({ format: next })}>
          {Object.entries(FORMATS).map(([id, item]) => (
            <Radio key={id} value={id} label={item.label} description={item.description} />
          ))}
        </RadioGroup>
      </Region>

      <Region title="Preflight" meta={`${checks.filter((check) => !check.ok).length} to review`}>
        <WeightedBar label={`${fmt(total)} of ${fmt(goal)} words written`} goal={goal} segments={[{ key: "written", weight: total, state: "current" }]} />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {checks.map((check) => (
            <li key={check.id} className="flex flex-wrap items-center gap-3">
              <Badge tone={check.ok ? "success" : "warning"}>{check.ok ? "Ready" : "Review"}</Badge>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{check.label}</span>
                <span className="text-sm text-fg-subtle">{check.detail}</span>
              </div>
              <Button size="sm" onClick={() => onGo(check.target)}>
                {check.action}
              </Button>
            </li>
          ))}
        </ul>
      </Region>

      <Region title="Edition and layout">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Book title">
            <Input value={settings.title} onChange={(event) => onSettings({ title: event.target.value })} />
          </Field>
          <Field label="Author name">
            <Input value={settings.author} onChange={(event) => onSettings({ author: event.target.value })} />
          </Field>
          <Field label="Trim size">
            <Select value={settings.trim} onChange={(event) => onSettings({ trim: event.target.value })}>
              {TRIMS.map((trim) => (
                <option key={trim}>{trim}</option>
              ))}
            </Select>
          </Field>
          <Field label="Export typeface">
            <Select value={settings.typeface} onChange={(event) => onSettings({ typeface: event.target.value })}>
              {TYPEFACES.map((face) => (
                <option key={face}>{face}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex flex-col gap-3">
          <Switch label="Include footnotes" checked={settings.footnotes} onChange={(event) => onSettings({ footnotes: event.target.checked })} />
          <Switch label="Start chapters on right-hand page" checked={settings.rightPages} onChange={(event) => onSettings({ rightPages: event.target.checked })} />
          <Switch label="Include draft alternates" checked={settings.alternates} onChange={(event) => onSettings({ alternates: event.target.checked })} />
        </div>
      </Region>

      <Region title="Recent exports" meta={plural(exports.length, "export")}>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Name</TableHeader>
              <TableHeader>Format</TableHeader>
              <TableHeader>Scope</TableHeader>
              <TableHeader>When</TableHeader>
              <TableHeader numeric>Size</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {exports.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.name}</TableCell>
                <TableCell>
                  <Badge tone={FORMAT_TONE[row.format]}>{row.format}</Badge>
                </TableCell>
                <TableCell>{row.scope}</TableCell>
                <TableCell>{row.when}</TableCell>
                <TableCell numeric>{row.size}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Region>
    </ScreenFrame>
  );
}

const EMPTY_SOURCE = { title: "", kind: "Book", year: "", detail: "", excerpt: "", fit: "" };

function AddSourceDialog({ open, onOpenChange, onAdd }) {
  const [draft, setDraft] = useState(EMPTY_SOURCE);
  const set = (key) => (event) => setDraft((now) => ({ ...now, [key]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    onAdd({ ...draft, title: draft.title.trim(), year: Number(draft.year) || new Date().getFullYear(), id: `src-${Date.now()}`, scenes: [] });
    setDraft(EMPTY_SOURCE);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} unmountOnClose>
      <form onSubmit={submit}>
        <DialogHeader>Add source</DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <Field label="Title">
            <Input required autoFocus value={draft.title} onChange={set("title")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kind">
              <Select value={draft.kind} onChange={set("kind")}>
                {SOURCE_KINDS.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </Select>
            </Field>
            <Field label="Year">
              <Input type="number" value={draft.year} onChange={set("year")} />
            </Field>
          </div>
          <Field label="Detail">
            <Input value={draft.detail} onChange={set("detail")} />
          </Field>
          <Field label="Excerpt">
            <Textarea rows={3} value={draft.excerpt} onChange={set("excerpt")} />
          </Field>
          <Field label="Fit note">
            <Input value={draft.fit} onChange={set("fit")} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!draft.title.trim()}>
            Add source
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

export function SourcesScreen({ leading, sources, onAdd, onRemove, selectedId, onSelect, scenes, onOpenScene }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [adding, setAdding] = useState(false);
  const needle = query.trim().toLowerCase();
  const shown = sources.filter((source) => (kind === "all" || source.kind.toLowerCase() === kind) && (!needle || `${source.title} ${source.detail} ${source.excerpt}`.toLowerCase().includes(needle)));
  const current = shown.find((source) => source.id === selectedId) ?? shown[0];
  const titleOf = (id) => scenes.find((scene) => scene.id === id)?.title;
  return (
    <ScreenFrame
      leading={leading}
      title="Sources"
      summary={plural(sources.length, "source")}
      actions={
        <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Add source
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <Input aria-label="Filter sources" placeholder="Filter sources" className="min-w-0 flex-1 basis-56" value={query} onChange={(event) => setQuery(event.target.value)} />
        <SegmentedControl label="Kind" wrap value={kind} onValueChange={setKind}>
          <Segment value="all">All</Segment>
          {SOURCE_KINDS.map((item) => (
            <Segment key={item} value={item.toLowerCase()}>
              {item}
            </Segment>
          ))}
        </SegmentedControl>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <ul className="m-0 flex min-w-0 list-none flex-col p-0" aria-label="Sources">
          {shown.length === 0 && <li className="text-sm text-fg-subtle">No sources match.</li>}
          {shown.map((source) => (
            <li key={source.id}>
              <button type="button" className="sd-item w-full flex-col items-stretch gap-1 py-2 text-start" aria-current={current?.id === source.id ? "true" : undefined} onClick={() => onSelect(source.id)}>
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-words text-base font-medium">{source.title}</span>
                  <Badge tone={SOURCE_TONE[source.kind]}>{source.kind}</Badge>
                </span>
                <span className="text-sm text-fg-subtle">
                  {source.year} · {plural(source.scenes.length, "linked scene")}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {current && (
          <article className="flex min-w-0 flex-col gap-4" aria-label={current.title}>
            <div className="flex flex-col gap-1">
              <h2 className="m-0 break-words text-[1.125rem] font-semibold tracking-(--tracking-tight)">{current.title}</h2>
              <p className="m-0 text-sm text-fg-subtle">
                {current.kind} · {current.year}
                {current.detail ? ` · ${current.detail}` : ""}
              </p>
            </div>
            {current.excerpt && <blockquote className="m-0 bg-tone-1 p-4 break-words">{current.excerpt}</blockquote>}
            {current.fit && (
              <div className="flex flex-col gap-1">
                <h3 className="m-0 text-base font-medium">How it fits</h3>
                <p className="m-0">{current.fit}</p>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <h3 className="m-0 text-base font-medium">Linked scenes</h3>
              {current.scenes.length === 0 && <p className="m-0 text-sm text-fg-subtle">Not linked to a scene yet.</p>}
              <div className="flex flex-wrap gap-2">
                {current.scenes.map((id) => (
                  <Button key={id} size="sm" onClick={() => onOpenScene(id)}>
                    {titleOf(id) ?? id}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Button size="sm" variant="ghost" tone="danger" onClick={() => onRemove(current.id)}>
                <Icon name="delete" />
                Remove source
              </Button>
            </div>
          </article>
        )}
      </div>
      <AddSourceDialog open={adding} onOpenChange={setAdding} onAdd={onAdd} />
    </ScreenFrame>
  );
}

function OutlineFolder({ node, depth, ctx }) {
  const scenes = flattenTreeScenes(node);
  const words = scenes.reduce((sum, scene) => sum + scene.words, 0);
  const indent = { paddingInlineStart: `${Math.min(depth, 3) * 16}px` };
  const role = hierarchyRoleOf(node.title, depth);
  const folderTone = toneOf(ctx.colorMap[role]);
  const sceneTone = toneOf(ctx.colorMap.scene);
  return (
    <li className="flex flex-col gap-2">
      <div className="flex flex-col gap-1" style={indent}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 min-w-0 break-words text-base font-medium">
            <span data-tone={folderTone} className={folderTone ? "text-(--tone)" : undefined}>
              {node.title}
            </span>
          </h3>
          <span className="text-sm text-fg-subtle">
            {plural(scenes.length, "scene")} · {plural(words, "word")}
          </span>
        </div>
        <WeightedBar label={`${node.title}: ${fmt(words)} words`} segments={scenes.map((scene) => ({ key: scene.id, weight: scene.words, label: scene.title, state: BAR_STATE[scene.status] }))} />
      </div>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {node.children.map((child) =>
          child.kind === "scene" ? (
            <li key={child.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1" style={{ paddingInlineStart: `${Math.min(depth + 1, 4) * 16}px` }}>
              <StatusDot status={child.status} />
              <span data-tone={sceneTone} className={`min-w-0 flex-1 basis-40 break-words ${sceneTone ? "text-(--tone)" : ""}`}>
                {child.title}
              </span>
              <span className="text-sm text-fg-subtle">{plural(child.words, "word")}</span>
              {ctx.noAi.includes(child.id) && <Badge tone={toneOf(ctx.colorMap.attention)} aria-label="Excluded from AI">No AI</Badge>}
              <Button size="sm" variant="ghost" onClick={() => ctx.onOpenScene(child.id)}>
                Open in Write
              </Button>
            </li>
          ) : (
            <OutlineFolder key={child.id} node={child} depth={depth + 1} ctx={ctx} />
          ),
        )}
      </ul>
    </li>
  );
}

function Outline({ tree, noAi, onOpenScene, colorMap = DEFAULT_COLOR_MAP }) {
  const ctx = { noAi, onOpenScene, colorMap };
  return (
    <ul className="m-0 flex list-none flex-col gap-6 p-0">
      {tree.children.map((node) =>
        node.kind === "scene" ? null : <OutlineFolder key={node.id} node={node} depth={0} ctx={ctx} />,
      )}
    </ul>
  );
}

function StoryBible({ records, onAddRecord, onChangeRecord, colorMap = DEFAULT_COLOR_MAP }) {
  const [kind, setKind] = useState("all");
  const [selected, setSelected] = useState(records[0]?.id);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", kind: "Character", note: "" });
  const shown = records.filter((record) => kind === "all" || record.kind.toLowerCase() === kind);
  const current = records.find((record) => record.id === selected) ?? shown[0];
  const save = (event) => {
    event.preventDefault();
    const id = `r-${Date.now()}`;
    onAddRecord({ id, name: draft.name.trim(), kind: draft.kind, note: draft.note.trim(), mentions: 0 });
    setSelected(id);
    setDraft({ name: "", kind: "Character", note: "" });
    setAdding(false);
  };
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl label="Record kind" wrap value={kind} onValueChange={setKind}>
          <Segment value="all">All</Segment>
          {KINDS.map((item) => (
            <Segment key={item} value={item.toLowerCase()}>
              {item}
            </Segment>
          ))}
        </SegmentedControl>
        <Button variant="primary" size="sm" className="ms-auto" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          <Icon name="plus" />
          Add record
        </Button>
      </div>
      {adding && (
        <form className="flex flex-col gap-4" onSubmit={save} aria-label="New record">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">
              <Input required autoFocus value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label="Kind">
              <Select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })}>
                {KINDS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Note">
            <Textarea rows={2} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={!draft.name.trim()}>
              Save record
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <ul className="m-0 flex min-w-0 list-none flex-col p-0" aria-label="Records">
          {shown.length === 0 && <li className="text-sm text-fg-subtle">No records of this kind.</li>}
          {shown.map((record) => (
            <li key={record.id}>
              <button type="button" className="sd-item w-full flex-col items-stretch gap-1 py-2 text-start" aria-current={current?.id === record.id ? "true" : undefined} onClick={() => setSelected(record.id)}>
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-words text-base font-medium">{record.name}</span>
                  <Badge tone={toneOf(colorMap[record.kind.toLowerCase()])}>{record.kind}</Badge>
                </span>
                <span className="text-sm text-fg-subtle">Named {record.mentions} times</span>
              </button>
            </li>
          ))}
        </ul>
        {current && (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name">
                <Input value={current.name} onChange={(event) => onChangeRecord(current.id, { name: event.target.value })} />
              </Field>
              <Field label="Kind">
                <Select value={current.kind} onChange={(event) => onChangeRecord(current.id, { kind: event.target.value })}>
                  {KINDS.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Note" hint={`Named ${current.mentions} times across the book.`}>
              <Textarea rows={4} value={current.note} onChange={(event) => onChangeRecord(current.id, { note: event.target.value })} />
            </Field>
          </div>
        )}
      </div>
    </div>
  );
}

function Pacing({ scenes, total, goal }) {
  const chapters = [...new Set(scenes.map(chapterOf))].map((title) => {
    const own = scenes.filter((scene) => chapterOf(scene) === title);
    const count = (status) => own.filter((scene) => scene.status === status).length;
    return { title, own, words: own.reduce((sum, scene) => sum + scene.words, 0), done: count("done"), draft: count("draft"), outline: count("outline") };
  });
  const average = scenes.length ? Math.round(total / scenes.length) : 0;
  const stats = [
    ["Total words", fmt(total), "across the manuscript"],
    ["Goal completion", `${Math.min(100, Math.round((total / goal) * 100))}%`, `of ${fmt(goal)} words`],
    ["Scenes", fmt(scenes.length), `${chapters.length} chapters`],
    ["Average scene length", fmt(average), "words per scene"],
  ];
  return (
    <div className="flex flex-col gap-6">
      <div className="sd-grid" style={{ "--min": "12rem" }}>
        {stats.map(([label, value, sub]) => (
          <div key={label} className="sd-stat-box">
            <span className="sd-stat-label">{label}</span>
            <span className="sd-stat-value">{value}</span>
            <span className="sd-stat-sub">{sub}</span>
          </div>
        ))}
      </div>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeader>Chapter</TableHeader>
            <TableHeader numeric>Words</TableHeader>
            <TableHeader>Progress</TableHeader>
            <TableHeader numeric>Done</TableHeader>
            <TableHeader numeric>Draft</TableHeader>
            <TableHeader numeric>Outline</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {chapters.map((chapter) => (
            <TableRow key={chapter.title}>
              <TableCell>{chapter.title}</TableCell>
              <TableCell numeric>{fmt(chapter.words)}</TableCell>
              <TableCell className="min-w-32">
                <WeightedBar label={`${chapter.title}: ${fmt(chapter.words)} words`} segments={chapter.own.map((scene) => ({ key: scene.id, weight: scene.words, label: scene.title, state: BAR_STATE[scene.status] }))} />
              </TableCell>
              <TableCell numeric>{chapter.done}</TableCell>
              <TableCell numeric>{chapter.draft}</TableCell>
              <TableCell numeric>{chapter.outline}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function StudioScreen({ leading, tree, scenes, records, onAddRecord, onChangeRecord, noAi, goal, total, onOpenScene, onOpenWrite, colorMap = DEFAULT_COLOR_MAP }) {
  const [tab, setTab] = useState("outline");
  return (
    <ScreenFrame
      leading={leading}
      title="Studio"
      summary={`${BOOK.title} · ${plural(scenes.length, "scene")} · ${plural(records.length, "record")}`}
      actions={
        <Button size="sm" onClick={onOpenWrite}>
          <Icon name="write" />
          Open editor
        </Button>
      }
    >
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-6">
        <TabList label="Studio views">
          <Tab value="outline">Outline</Tab>
          <Tab value="bible">Story bible</Tab>
          <Tab value="pacing">Pacing</Tab>
        </TabList>
        <TabPanel value="outline">
          <Outline tree={tree} noAi={noAi} onOpenScene={onOpenScene} colorMap={colorMap} />
        </TabPanel>
        <TabPanel value="bible">
          <StoryBible records={records} onAddRecord={onAddRecord} onChangeRecord={onChangeRecord} colorMap={colorMap} />
        </TabPanel>
        <TabPanel value="pacing">
          <Pacing scenes={scenes} total={total} goal={goal} />
        </TabPanel>
      </Tabs>
    </ScreenFrame>
  );
}

export function AiScreen({ leading, config, onConfig, noAiCount }) {
  const [test, setTest] = useState({ state: "idle" });
  const runTest = () => {
    setTest({ state: "testing" });
    setTimeout(() => {
      setTest({ state: "ok", latency: 42 });
      onConfig({ connected: true });
    }, 700);
  };
  const changeProvider = (id) => {
    onConfig({ provider: id, endpoint: PROVIDERS[id].endpoint });
    setTest({ state: "idle" });
  };
  const guard = (key) => ({ checked: config[key], onChange: (event) => onConfig({ [key]: event.target.checked }) });
  return (
    <ScreenFrame
      leading={leading}
      title="AI"
      summary={config.connected ? `${config.model} via ${PROVIDERS[config.provider].label}` : "No model connected"}
      actions={
        <>
          <Badge tone={config.connected ? "success" : undefined}>{config.connected ? "Connected" : "Not connected"}</Badge>
          <Button variant="primary" size="sm" onClick={() => onConfig({ connected: !config.connected })}>
            {config.connected ? "Disconnect" : "Connect model"}
          </Button>
        </>
      }
    >
      <Region title="Provider and model">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Provider">
            <Select value={config.provider} onChange={(event) => changeProvider(event.target.value)}>
              {Object.entries(PROVIDERS).map(([id, item]) => (
                <option key={id} value={id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Endpoint URL">
            <Input value={config.endpoint} onChange={(event) => onConfig({ endpoint: event.target.value })} />
          </Field>
          <Field label="Model">
            <Select value={config.model} onChange={(event) => onConfig({ model: event.target.value })}>
              {MODELS.map((model) => (
                <option key={model}>{model}</option>
              ))}
            </Select>
          </Field>
          <Field label="Context window">
            <Select value={config.context} onChange={(event) => onConfig({ context: Number(event.target.value) })}>
              {CONTEXTS.map((size) => (
                <option key={size} value={size}>
                  {fmt(size)} tokens
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button busy={test.state === "testing"} onClick={runTest}>
            Test connection
          </Button>
          <span className="text-sm text-fg-subtle" role="status">
            {test.state === "ok" ? `Connected, ${test.latency} ms round trip.` : test.state === "testing" ? "Testing…" : ""}
          </span>
        </div>
      </Region>
      <Region title="Manuscript guardrails">
        <div className="flex flex-col gap-3">
          <Switch label="Respect No AI scene exclusions" description={plural(noAiCount, "scene") + " excluded"} {...guard("respectNoAi")} />
          <Switch label="Ground answers only in this book and Sources" {...guard("grounded")} />
          <Switch label="Run continuity checks automatically" {...guard("continuity")} />
          <Switch label="Local network only (block external endpoints)" {...guard("localOnly")} />
        </div>
      </Region>
    </ScreenFrame>
  );
}

export function AccountScreen({
  leading,
  profile,
  onProfile,
  vault,
  onBackup,
  fontSize,
  onFontSize,
  editorFont,
  onEditorFont,
  paperStock = "charcoal",
  onPaperStock,
  deskOrnament = "stream",
  onDeskOrnament,
  colorMap = DEFAULT_COLOR_MAP,
  onColorMap,
  onResetColorMap,
  wordGoal,
  onWordGoal,
  onUpdateCheck,
}) {
  const [draft, setDraft] = useState(profile);
  const [saved, setSaved] = useState(false);
  const [theme, setThemeName] = useState(getTheme);
  const [backingUp, setBackingUp] = useState(false);
  const set = (key) => (event) => (setDraft((now) => ({ ...now, [key]: event.target.value })), setSaved(false));
  const backup = () => {
    setBackingUp(true);
    setTimeout(() => (setBackingUp(false), onBackup()), 700);
  };
  return (
    <ScreenFrame
      leading={leading}
      title="Account"
      summary={`${profile.name} writing as ${profile.pen}`}
      actions={
        <Button size="sm" onClick={onUpdateCheck}>
          Check for updates
        </Button>
      }
    >
      <Region title="Profile">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onProfile(draft);
            setSaved(true);
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Full name">
              <Input value={draft.name} onChange={set("name")} />
            </Field>
            <Field label="Pen name">
              <Input value={draft.pen} onChange={set("pen")} />
            </Field>
            <Field label="Email">
              <Input type="email" value={draft.email} onChange={set("email")} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit">Save profile</Button>
            <span className="text-sm text-fg-subtle" role="status">
              {saved ? "Profile saved." : ""}
            </span>
          </div>
        </form>
      </Region>

      <Region title="Appearance and editor">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Theme">
            <SegmentedControl label="Theme" wrap value={theme} onValueChange={(next) => (setTheme(next), setThemeName(next))}>
              {THEME_NAMES.map(([id, label]) => (
                <Segment key={id} value={id}>
                  {label}
                </Segment>
              ))}
            </SegmentedControl>
          </Field>
          <Field label="Default manuscript font">
            <Select value={editorFont} onChange={(event) => onEditorFont(event.target.value)}>
              {MANUSCRIPT_FONTS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Editor font size">
            <div className="flex flex-wrap items-center gap-2">
              <IconButton label="Decrease font size" disabled={fontSize <= FONT_SIZE_MIN} onClick={() => onFontSize(fontSize - 1)}>
                <Icon name="minus" />
              </IconButton>
              <span className="min-w-12 text-center tabular-nums" role="status" aria-label="Editor font size">
                {fontSize}px
              </span>
              <IconButton label="Increase font size" disabled={fontSize >= FONT_SIZE_MAX} onClick={() => onFontSize(fontSize + 1)}>
                <Icon name="plus" />
              </IconButton>
              <Button variant="ghost" size="sm" disabled={fontSize === FONT_SIZE_DEFAULT} onClick={() => onFontSize(FONT_SIZE_DEFAULT)}>
                Reset to {FONT_SIZE_DEFAULT}px
              </Button>
            </div>
          </Field>
          <Field label="Manuscript word goal">
            <Input type="number" min={1000} step={1000} value={wordGoal} onChange={(event) => onWordGoal(Math.max(1, Number(event.target.value) || 0))} />
          </Field>
          {onPaperStock && (
            <Field label="Paper stock">
              <Select value={paperStock} onChange={(event) => onPaperStock(event.target.value)}>
                {Object.entries(PAPER_STOCKS).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.name} — {item.hint}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {onDeskOrnament && (
            <Field label="Margin ornament">
              <Select value={deskOrnament} onChange={(event) => onDeskOrnament(event.target.value)}>
                {Object.entries(DESK_ORNAMENTS).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.name} — {item.hint}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </Region>

      {onColorMap && (
        <Region
          title="Colors and hierarchy"
          action={
            <Button
              size="sm"
              variant="ghost"
              disabled={JSON.stringify(colorMap) === JSON.stringify(DEFAULT_COLOR_MAP)}
              onClick={onResetColorMap}
            >
              Reset defaults
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-2 bg-tone-1 px-3 py-2.5 text-sm">
            <span className="sd-badge font-data tabular-nums text-3xs" data-tone={toneOf(colorMap.chapter)}>
              C1
            </span>
            <span data-tone={toneOf(colorMap.book)} className={toneOf(colorMap.book) ? "font-medium text-(--tone)" : "font-medium text-fg"}>
              {BOOK.title}
            </span>
            <span aria-hidden="true" className="text-fg-faint">/</span>
            <span data-tone={toneOf(colorMap.part)} className={toneOf(colorMap.part) ? "font-medium text-(--tone)" : "text-fg-subtle"}>
              Part I
            </span>
            <span aria-hidden="true" className="text-fg-faint">/</span>
            <span data-tone={toneOf(colorMap.chapter)} className={toneOf(colorMap.chapter) ? "font-medium text-(--tone)" : "text-fg-subtle"}>
              Ch. 1
            </span>
            <span aria-hidden="true" className="text-fg-faint">/</span>
            <span data-tone={toneOf(colorMap.folder)} className={toneOf(colorMap.folder) ? "font-medium text-(--tone)" : "text-fg-subtle"}>
              Draft alternates
            </span>
            <span aria-hidden="true" className="text-fg-faint">/</span>
            <span data-tone={toneOf(colorMap.scene)} className={toneOf(colorMap.scene) ? "font-semibold text-(--tone)" : "font-semibold text-fg"}>
              The nine o&apos;clock train
            </span>
          </div>
          <div className="flex flex-col gap-6">
            {COLOR_MAP_GROUPS.map((group) => (
              <div key={group.title} className="flex flex-col gap-3">
                <h3 className="m-0 text-base font-semibold text-fg">{group.title}</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {group.items.map((item) => {
                    const activeTone = toneOf(colorMap[item.id]);
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-3 bg-tone-1 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="sd-dot shrink-0" data-tone={activeTone} aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="m-0 text-sm font-medium text-fg">{item.label}</p>
                            <p className="m-0 truncate text-2xs text-fg-subtle">{item.where}</p>
                          </div>
                        </div>
                        <Select
                          aria-label={`${item.label} color`}
                          className="sd-control-sm w-auto shrink-0"
                          value={colorMap[item.id] ?? "neutral"}
                          onChange={(event) => onColorMap(item.id, event.target.value)}
                        >
                          {SIGNAL_TONES.map((tone) => (
                            <option key={tone.id} value={tone.id}>
                              {tone.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Region>
      )}

      <Region title="Vault and backup">
        <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_minmax(0,1fr)]">
          <dt className="text-fg-subtle">Local vault</dt>
          <dd className="m-0 font-mono break-all">{vault.path}</dd>
          <dt className="text-fg-subtle">Sync</dt>
          <dd className="m-0">{vault.sync}</dd>
          <dt className="text-fg-subtle">Last backup</dt>
          <dd className="m-0">{vault.lastBackup}</dd>
        </dl>
        <div>
          <Button busy={backingUp} onClick={backup}>
            Back up now
          </Button>
        </div>
      </Region>
    </ScreenFrame>
  );
}
