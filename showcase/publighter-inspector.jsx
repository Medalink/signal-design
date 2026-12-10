import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  Input,
  Mark,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Select,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Textarea,
} from "../src/react/index.js";
import { DEFAULT_COLOR_MAP, HISTORY, SOURCES, toneOf } from "./publighter-data.js";
import { PackPanel } from "./publighter-pack.jsx";

const CARD = "flex flex-col gap-2 p-3";

const Count = ({ value, tone }) =>
  value > 0 ? (
    <span className="sd-count" data-tone={tone}>
      {value}
    </span>
  ) : null;

function AssistPanel({ auto, onAuto, checkOpen, checks, onCheckView, onCheckDismiss, onOpenAi, direction, onDirection, connected, onRecord, onRunAi, colorMap = DEFAULT_COLOR_MAP }) {
  const [scope, setScope] = useState("sentence");
  const [part, setPart] = useState("checks");
  return (
    <div className="@container flex flex-col gap-4" data-landmark="assist-panel">
      <div className="flex flex-col gap-2" data-landmark="assist-actions" data-cable-source="ai:draft">
        <Input aria-label="Direction" placeholder="Direction" value={direction} onChange={(event) => onDirection(event.target.value)} />
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={!connected} onClick={() => onRunAi?.("Continue", scope)}>
            Continue
          </Button>
          <Button size="sm" disabled={!connected} onClick={() => onRunAi?.("Rewrite", scope)}>
            Rewrite
          </Button>
          <Menu>
            <MenuTrigger>
              <Button size="sm" variant="ghost" disabled={!connected}>
                More
                <Icon name="chevron-down" />
              </Button>
            </MenuTrigger>
            <MenuContent label="More writing actions">
              <MenuItem onSelect={() => onRunAi?.("Expand", scope)}>Expand</MenuItem>
              <MenuItem onSelect={() => onRunAi?.("Condense", scope)}>Condense</MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <div className="flex items-center gap-2">
          <div className="sd-input-group w-auto">
            <Select aria-label="Auto scope" className="sd-control-sm w-auto" value={scope} onChange={(event) => setScope(event.target.value)}>
              <option value="sentence">Sentence</option>
              <option value="paragraph">Paragraph</option>
              <option value="length">To length</option>
            </Select>
            <Button variant="primary" size="sm" disabled={!connected} onClick={() => onRunAi?.("Write on", scope)}>
              Write on
            </Button>
          </div>
          <Button size="sm" className="ms-auto" tone={auto ? toneOf(colorMap.ai) : undefined} aria-pressed={auto} onClick={() => onAuto(!auto)}>
            <Icon name="sparkle" />
            {auto ? "Auto on" : "Auto off"}
          </Button>
        </div>
      </div>
      {!connected && (
        <p className="m-0 text-sm text-fg-subtle" role="status">
          Connect a local model to use AI.{" "}
          <Button variant="link" size="sm" onClick={onOpenAi}>
            Open AI settings
          </Button>
        </p>
      )}
      <Tabs value={part} onValueChange={setPart} className="flex flex-col gap-3">
        <TabList label="Checks and review">
          <Tab value="checks">Checks</Tab>
          <Tab value="review">Review</Tab>
        </TabList>
        <TabPanel value="checks" className="flex flex-col gap-2">
          <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
            Writing checks <span className="sd-count">{checks.length}</span>
          </h2>
          {checks.length === 0 && <p className="m-0 text-sm text-fg-subtle">Nothing repeated or overused in this scene.</p>}
          {checks.map((check) => (
            <Card key={check.id} data-cable-source={`check:${check.id}`} tone={toneOf(colorMap.attention)} className={CARD}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{check.kind}</span>
                <span className="text-sm text-fg-subtle">{check.places} places</span>
              </div>
              <p className="m-0 text-sm">{check.message}</p>
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={!connected}>
                  Fix
                </Button>
                <Button size="sm" aria-pressed={checkOpen} onClick={onCheckView}>
                  View
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onCheckDismiss(check.id)}>
                  Dismiss
                </Button>
              </div>
            </Card>
          ))}
        </TabPanel>
        <TabPanel value="review" className="flex flex-col gap-2">
          <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
            Continuity <span className="sd-count">1</span>
          </h2>
          <Card tone={toneOf(colorMap.attention)} className={CARD}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">Years of service</span>
              <span className="text-sm text-fg-subtle">Tomas Veale</span>
            </div>
            <p className="m-0 text-sm">This scene says thirty years as an apprentice. Chapter 4 says twenty-six.</p>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => onRecord?.("r-tomas")}>
                Open record
              </Button>
              <Button size="sm" variant="ghost">
                Dismiss
              </Button>
            </div>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  );
}

function CommentsPanel({ threads, active, onActive, onResolve, onReply, onNote }) {
  const [filter, setFilter] = useState("open");
  const [drafts, setDrafts] = useState({});
  const [note, setNote] = useState("");
  const anchored = threads.filter((thread) => !thread.unanchored);
  const loose = threads.filter((thread) => thread.unanchored && !thread.resolved);
  const open = anchored.filter((thread) => !thread.resolved);
  const resolved = threads.filter((thread) => thread.resolved);
  const lists = { open, resolved, unanchored: loose, mine: threads.filter((thread) => thread.replies.some((reply) => reply.who === "You")) };
  const list = lists[filter];
  const send = (id) => {
    const text = (drafts[id] ?? "").trim();
    if (!text) return;
    onReply(id, text);
    setDrafts((now) => ({ ...now, [id]: "" }));
  };
  const post = () => {
    if (!note.trim()) return;
    onNote(note.trim());
    setNote("");
    setFilter("unanchored");
  };
  return (
    <div className="flex flex-col gap-3" data-landmark="comments-panel">
      <Tabs value={filter} onValueChange={setFilter} className="flex flex-col gap-3">
        <TabList label="Comment filters" className="flex-wrap">
          <Tab value="open" className="gap-1">
            Open <Count value={open.length} />
          </Tab>
          <Tab value="resolved" className="gap-1">
            Resolved <Count value={resolved.length} />
          </Tab>
          <Tab value="unanchored" className="gap-1">
            Unanchored <span className="sd-count">{loose.length}</span>
          </Tab>
          <Tab value="mine">Mine</Tab>
        </TabList>
        {Object.keys(lists).map((value) => (
          <TabPanel key={value} value={value} className="flex flex-col gap-3">
            {filter === value && (
              <>
                <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
                  Threads <span className="sd-count">{list.length}</span>
                </h2>
                {list.length === 0 && <p className="m-0 text-sm text-fg-subtle">No threads here.</p>}
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {list.map((thread) => (
                    <li key={thread.id}>
                      <Card data-cable-source={`comment:${thread.id}`} tone={thread.resolved ? undefined : "warning"} className={CARD} aria-current={active === thread.id ? "true" : undefined}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="m-0 min-w-0 text-sm font-medium">{thread.unanchored ? thread.quote : `“${thread.quote}”`}</p>
                          <Badge tone={thread.resolved ? "success" : "warning"}>{thread.resolved ? "Resolved" : "Open"}</Badge>
                        </div>
                        {thread.replies.map((reply, index) => (
                          <div key={index} className="flex gap-2">
                            <Avatar name={reply.who} size="sm" />
                            <div className="flex min-w-0 flex-col">
                              <span className="text-sm">
                                <b className="font-medium">{reply.who}</b> <span className="text-fg-subtle">{reply.when}</span>
                              </span>
                              <span className="text-sm">{reply.text}</span>
                            </div>
                          </div>
                        ))}
                        {!thread.resolved && (
                          <Input
                            aria-label={`Reply to ${thread.unanchored ? "this note" : `“${thread.quote}”`}`}
                            placeholder="Reply — @ mentions people and records"
                            value={drafts[thread.id] ?? ""}
                            onChange={(event) => setDrafts((now) => ({ ...now, [thread.id]: event.target.value }))}
                            onKeyDown={(event) => event.key === "Enter" && send(thread.id)}
                          />
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <Button size="sm" onClick={() => onResolve(thread.id)}>
                            {thread.resolved ? "Reopen" : "Resolve"}
                          </Button>
                          {!thread.unanchored && (
                            <Button size="sm" variant="ghost" aria-pressed={active === thread.id} onClick={() => onActive(thread.id)}>
                              Show in text
                            </Button>
                          )}
                          <Button size="sm" variant="ghost">
                            Copy link
                          </Button>
                          {!thread.resolved && <kbd className="ms-auto">Enter</kbd>}
                        </div>
                      </Card>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </TabPanel>
        ))}
      </Tabs>
      <Textarea aria-label="Add a comment" placeholder="Add a comment…" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
      <div>
        <Button size="sm" disabled={!note.trim()} onClick={post}>
          Comment
        </Button>
      </div>
    </div>
  );
}

function SuggestionsPanel({ suggestion, onDecide, mode }) {
  return (
    <div className="flex flex-col gap-3" data-landmark="suggestions-panel">
      <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
        Suggestions <Count value={suggestion.state === "pending" ? 1 : 0} />
      </h2>
      {mode === "suggesting" && <p className="m-0 text-sm text-fg-subtle">Your edits are saved as suggestions until someone accepts them.</p>}
      {suggestion.state === "none" ? (
        <p className="m-0 text-sm text-fg-subtle">No suggestions on this document.</p>
      ) : suggestion.state !== "pending" ? (
        <EmptyState title={suggestion.state === "accepted" ? "Suggestion accepted." : "Suggestion rejected."}>
          <Button size="sm" onClick={() => onDecide("pending")}>
            Reopen
          </Button>
        </EmptyState>
      ) : (
        <Card data-cable-source={`suggestion:${suggestion.id}`} className={CARD}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-medium">Replace</span>
            <span className="text-sm text-fg-subtle">by You</span>
          </div>
          <p className="m-0 text-sm">
            <Mark kind="delete">{suggestion.from}</Mark> <Mark kind="insert">{suggestion.to}</Mark>
          </p>
          <p className="m-0 text-sm text-fg-subtle">{suggestion.note}</p>
          <div className="flex items-center gap-2">
            <Button size="sm" tone="success" onClick={() => onDecide("accepted")}>
              Accept
            </Button>
            <Button size="sm" tone="danger" onClick={() => onDecide("rejected")}>
              Reject
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function AskPanel({ onOpenAi, connected, model }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState(null);
  const ask = () => {
    const text = question.trim();
    if (text) setAsked(text);
  };
  return (
    <div className="flex flex-col gap-3" data-landmark="ask-panel">
      <Input aria-label="Ask about this book" placeholder="Ask about this book" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === "Enter" && connected && ask()} />
      <p className="m-0 text-sm text-fg-subtle">Answers come from your own documents and cite the scene they read.</p>
      {connected ? (
        <>
          <div>
            <Button size="sm" disabled={!question.trim()} onClick={ask}>
              Ask {model}
            </Button>
          </div>
          {asked && (
            <Card className={CARD} aria-live="polite">
              <span className="text-sm text-fg-subtle">You asked: {asked}</span>
              <p className="m-0 text-sm">Tomas keeps the second key, and the scene in his kitchen is where Ines first notices it is missing from the ring.</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-fg-subtle">
                <Badge>Tomas's kitchen</Badge>
                <Badge>Who has the other key</Badge>
              </div>
            </Card>
          )}
        </>
      ) : (
        <p className="m-0 text-sm text-fg-subtle" role="status">
          Connect a local model to use AI.{" "}
          <Button variant="link" size="sm" onClick={onOpenAi}>
            Open AI settings
          </Button>
        </p>
      )}
    </div>
  );
}

function ResearchPanel({ sources = SOURCES, onOpenSource }) {
  const [cited, setCited] = useState([]);
  return (
    <div className="flex flex-col gap-3" data-landmark="research-panel">
      <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
        Sources for this scene <span className="sd-count">{sources.length}</span>
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {sources.map((source) => (
          <li key={source.id}>
            <Card className={CARD}>
              <span className="font-medium">{source.title}</span>
              <span className="text-sm text-fg-subtle">{source.detail}</span>
              <p className="m-0 text-sm">{source.fit}</p>
              <div className="flex items-center gap-2">
                <Button size="sm" aria-pressed={cited.includes(source.id)} onClick={() => setCited((now) => (now.includes(source.id) ? now.filter((id) => id !== source.id) : [...now, source.id]))}>
                  {cited.includes(source.id) ? "Cited" : "Cite"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onOpenSource?.(source.id)}>
                  Open in Sources
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HistoryPanel() {
  return (
    <div className="flex flex-col gap-3" data-landmark="history-panel">
      <h2 className="m-0 flex items-baseline gap-2 text-sm font-medium">
        Versions <span className="sd-count">{HISTORY.length}</span>
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {HISTORY.map((version) => (
          <li key={version.id}>
            <Card className={CARD}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{version.title}</span>
                <span className="text-sm text-fg-subtle">{version.words} words</span>
              </div>
              <span className="text-sm text-fg-subtle">{version.when}</span>
              <div className="flex items-center gap-2">
                <Button size="sm">Compare</Button>
                <Button size="sm" variant="ghost">
                  Restore
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TAB_TONE = { comments: "warning", suggestions: "pending" };
const TABS = [
  ["assist", "Assist"],
  ["comments", "Comments"],
  ["suggestions", "Suggestions"],
  ["ask", "Ask"],
  ["research", "Research"],
  ["pack", "Source pack"],
  ["history", "History"],
];

function fitTabs(widths, room, at) {
  const more = 40;
  for (let count = widths.length; count > 0; count -= 1) {
    const ids = new Set([...widths.keys()].slice(0, count));
    if (at >= 0) ids.add(at);
    const used = [...ids].reduce((sum, index) => sum + widths[index], 0);
    if (used + (ids.size < widths.length ? more : 0) <= room) return [...ids].sort((a, b) => a - b);
  }
  return [Math.max(at, 0)];
}

/** The right panel: six tabs, the ones that do not fit in the menu, and the panel each one shows. */
export function Inspector({ tab, onTab, onCollapse, work }) {
  const list = useRef(null);
  const twin = useRef(null);
  const [shown, setShown] = useState([0, 1, 2]);
  const open = work.threads.filter((thread) => !thread.resolved && !thread.unanchored).length;
  const counts = { comments: open, suggestions: work.suggestion.state === "pending" ? 1 : 0 };
  const current = useRef(-1);
  current.current = TABS.findIndex(([id]) => id === tab);
  const fit = useCallback(() => {
    const widths = [...twin.current.children].map((child) => child.offsetWidth);
    const next = fitTabs(widths, list.current.clientWidth, current.current);
    setShown((now) => (now.join() === next.join() ? now : next));
  }, []);
  useLayoutEffect(fit);
  useEffect(() => {
    const observer = new ResizeObserver(fit);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [fit]);
  const colorMap = work.colorMap ?? DEFAULT_COLOR_MAP;
  const tabTone = { comments: toneOf(colorMap.attention), suggestions: toneOf(colorMap.draft) };
  const strip = TABS.filter((_, index) => shown.includes(index));
  const folded = TABS.filter((_, index) => !shown.includes(index));
  return (
    <Tabs value={tab} onValueChange={onTab} className="flex min-h-0 min-w-0 flex-1 flex-col" data-landmark="inspector">
      <div className="flex min-h-10 shrink-0 items-center gap-1 bg-tone-1 pe-2 shadow-(--sd-edge-below)">
        <TabList label="Inspector tabs" className="min-w-0 flex-1 ps-1 [&>button]:text-base" data-rail-tabs="" ref={list}>
          {strip.map(([id, label]) => (
            <Tab key={id} value={id} className="gap-1">
              {label}
              <Count value={counts[id] ?? 0} tone={tabTone[id]} />
            </Tab>
          ))}
        </TabList>
        {folded.length > 0 && (
          <Menu>
            <MenuTrigger>
              <IconButton label="More inspector tabs" size="sm" variant="ghost">
                <Icon name="more" />
              </IconButton>
            </MenuTrigger>
            <MenuContent label="More inspector tabs" align="end">
              {folded.map(([id, label]) => (
                <MenuItem key={id} onSelect={() => onTab(id)}>
                  {label}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        )}
        <IconButton label="Collapse inspector" size="sm" variant="ghost" onClick={onCollapse}>
          <Icon name="chevrons-right" />
        </IconButton>
        <div aria-hidden="true" className="sd-tabs invisible absolute [&>button]:text-base" ref={twin}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" tabIndex={-1} className="gap-1 font-semibold">
              {label}
              <Count value={counts[id] ?? 0} tone={tabTone[id]} />
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <TabPanel value="assist">
          <AssistPanel auto={work.auto} onAuto={work.setAuto} checkOpen={work.checkView} checks={work.checks} onCheckView={() => work.setCheckView(!work.checkView)} onCheckDismiss={work.dismissCheck} onOpenAi={work.openAi} direction={work.direction} onDirection={work.setDirection} connected={work.aiConnected} onRecord={work.onRecord} onRunAi={work.runAi} colorMap={colorMap} />
        </TabPanel>
        <TabPanel value="comments">
          <CommentsPanel threads={work.threads} active={work.activeThread} onActive={work.onThread} onResolve={work.resolve} onReply={work.reply} onNote={work.addNote} />
        </TabPanel>
        <TabPanel value="suggestions">
          <SuggestionsPanel suggestion={work.suggestion} onDecide={work.decide} mode={work.mode} />
        </TabPanel>
        <TabPanel value="ask">
          <AskPanel onOpenAi={work.openAi} connected={work.aiConnected} model={work.aiModelName} />
        </TabPanel>
        <TabPanel value="research">
          <ResearchPanel sources={work.sources} onOpenSource={work.openSource} />
        </TabPanel>
        <TabPanel value="pack">
          <PackPanel initialRebuild={work.initialRebuild} />
        </TabPanel>
        <TabPanel value="history">
          <HistoryPanel />
        </TabPanel>
      </div>
    </Tabs>
  );
}
