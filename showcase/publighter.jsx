import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { mountBar } from "./viewport.js";
import { cycleTheme, hotkeys, initScrollbars } from "../src/js/index.js";
import {
  AppShell,
  Button,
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
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "../src/react/index.js";
import { Binder, Knowledge, SearchPanel } from "./publighter-binder.jsx";
import { Workspace } from "./publighter-editor.jsx";
import { CHAPTERS, RECORDS, SEARCH_INDEX, WORD_GOAL } from "./publighter-data.js";

mountBar();
initScrollbars();
hotkeys({ "shift+t": cycleTheme });

const SCREENS = [
  { id: "write", label: "Write", icon: "write" },
  { id: "publish", label: "Publish", icon: "publish" },
  { id: "sources", label: "Sources", icon: "bookmark" },
  { id: "studio", label: "Studio", icon: "object" },
  { id: "ai", label: "AI", icon: "sparkle" },
  { id: "account", label: "Account", icon: "account" },
];

const PANEL = "min-h-0 flex-1 flex-col [&:not([hidden])]:flex";

const SCENES = CHAPTERS.flatMap((chapter) => chapter.scenes.map((scene) => ({ ...scene, chapter: chapter.title })));

const PinSidebar = () => (
  <ShellToggle target="sidebar" className="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm">
    <Icon name="chevrons-right" />
  </ShellToggle>
);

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

function App() {
  const [screen, setScreen] = useState("write");
  const [sidebarTab, setSidebarTab] = useState("binder");
  const [selected, setSelected] = useState("sc-1-1");
  const [trashedIds, setTrashedIds] = useState([]);
  const [record, setRecord] = useState(null);
  const [focus, setFocus] = useState(false);
  const [sidebar, setSidebar] = useState("pinned");
  const [drawer, setDrawer] = useState(false);
  const [openWords, setOpenWords] = useState(null);
  const [update, setUpdate] = useState(() => new URLSearchParams(location.search).get("state") === "update-required");

  const live = useMemo(
    () =>
      CHAPTERS.map((chapter) => ({
        ...chapter,
        scenes: chapter.scenes.filter((scene) => !trashedIds.includes(scene.id)).map((scene) => (scene.id === "sc-1-1" && openWords !== null ? { ...scene, words: openWords } : scene)),
      })),
    [trashedIds, openWords],
  );
  const trashed = SCENES.filter((scene) => trashedIds.includes(scene.id));
  const total = live.flatMap((chapter) => chapter.scenes).reduce((sum, scene) => sum + scene.words, 0);
  const scene = SCENES.find((item) => item.id === selected) ?? null;
  const first = SCENES.find((item) => !trashedIds.includes(item.id));

  const trash = (id) => {
    setTrashedIds((now) => [...now, id]);
    if (id === selected) setSelected(SCENES.find((item) => item.id !== id && !trashedIds.includes(item.id))?.id ?? null);
  };
  const restore = (id) => {
    setTrashedIds((now) => now.filter((item) => item !== id));
    if (selected === null) setSelected(id);
  };
  const openRecord = (id) => {
    setRecord(id);
    setSidebarTab("knowledge");
    setSidebar("pinned");
    setFocus(false);
    if (matchMedia("(max-width: 47.99rem)").matches) setDrawer(true);
  };
  const goWrite = () => setScreen("write");

  return (
    <AppShell sidebar={focus ? "collapsed" : sidebar} onSidebarChange={setSidebar} drawer={drawer} onDrawerChange={setDrawer} style={{ "--shell-rail": "0px" }}>
      <ShellTopbar>
        <ShellToggle target="drawer" className="sd-btn sd-btn-ghost sd-btn-icon" aria-label="Open navigation" aria-controls="app-sidebar">
          <Icon name="menu" />
        </ShellToggle>
        <span className="sd-wordmark">Publighter</span>
        <span className="sd-shell-topbar-label">{SCREENS.find((item) => item.id === screen).label}</span>
      </ShellTopbar>

      <Sidebar id="app-sidebar" aria-label="App sidebar" data-landmark="app-sidebar">
        <SidebarHead>
          <SidebarTitle>Publighter</SidebarTitle>
          <ShellToggle target="sidebar" className="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm">
            <Icon name="chevrons-left" />
          </ShellToggle>
        </SidebarHead>
        <nav aria-label="Screens" className="shrink-0 py-2">
          {SCREENS.map((item) => (
            <SidebarLink
              key={item.id}
              href="#"
              current={screen === item.id}
              onClick={(event) => {
                event.preventDefault();
                setScreen(item.id);
              }}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </SidebarLink>
          ))}
        </nav>
        <Tabs value={sidebarTab} onValueChange={setSidebarTab} className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center px-3">
            <TabList label="Sidebar tabs" className="flex-1 gap-4">
              <Tab value="binder">Binder</Tab>
              <Tab value="knowledge">Knowledge</Tab>
              <Tab value="search">Search</Tab>
            </TabList>
          </div>
          <TabPanel value="binder" className={PANEL}>
            <Binder chapters={live} trashed={trashed} selected={selected} onSelect={(id) => (setSelected(id), goWrite(), setDrawer(false))} onTrash={trash} onRestore={restore} />
          </TabPanel>
          <TabPanel value="knowledge" className={PANEL}>
            <Knowledge records={RECORDS} current={record} onSelectRecord={setRecord} />
          </TabPanel>
          <TabPanel value="search" className={PANEL}>
            <SearchPanel index={SEARCH_INDEX} />
          </TabPanel>
        </Tabs>
      </Sidebar>

      <ShellMain id="main" tabIndex={-1}>
        {update && <UpdateBanner />}
        {screen === "write" && scene !== null ? (
          <ShellContent className="flex flex-col overflow-hidden p-0">
            <Workspace
              scene={scene}
              manuscriptWords={total}
              goal={WORD_GOAL}
              focus={focus}
              onFocus={setFocus}
              onWords={setOpenWords}
              onRecord={openRecord}
              onOpenAi={() => setScreen("ai")}
              onUpdateCheck={() => setUpdate(true)}
              leading={
                sidebar === "collapsed" && !focus ? <PinSidebar /> : null
              }
            />
          </ShellContent>
        ) : (
          <ShellContent>
            {sidebar === "collapsed" && <PinSidebar />}
            {screen === "write" ? (
              <EmptyState title="No documents yet." action={first ? <Button onClick={() => setSelected(first.id)}>Open {first.title}</Button> : null}>
                {first ? "Pick a document from the binder." : "Restore a document from the Trash."}
              </EmptyState>
            ) : (
              <>
                <h1 className="sd-sr-only">{SCREENS.find((item) => item.id === screen).label}</h1>
                <EmptyState title={SCREENS.find((item) => item.id === screen).label} action={<Button onClick={goWrite}>Back to Write</Button>}>
                  This example shows the editor. The {SCREENS.find((item) => item.id === screen).label} screen is not drawn here.
                </EmptyState>
              </>
            )}
          </ShellContent>
        )}
      </ShellMain>
    </AppShell>
  );
}

createRoot(document.getElementById("root")).render(<App />);
