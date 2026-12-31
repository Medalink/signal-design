/**
 * Checks for signal-design/react. Called from scripts/check.mjs:
 *   checkReactTypes()  a strict consumer compilation through the package export map
 *   checkReactSsr()    every export rendered to a string in plain Node, no DOM
 *   checkReact()       dialog, menu, tabs, toast, tooltip, fields and table in a real browser
 *   reactSuites        the editor, gaps, app and overlays suites, one page each
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Fragment, createElement as h } from "react";
import ts from "typescript";
import { ICON_NAMES } from "../src/js/icons.js";
import { checkReactEditor } from "./check-react-editor.mjs";
import { checkReactApp } from "./check-react-app.mjs";
import { checkReactGaps } from "./check-react-gaps.mjs";
import { checkReactLabels } from "./check-react-labels.mjs";
import { checkReactOverlays } from "./check-react-overlays.mjs";
import { hoverCentered } from "./hover-centered.mjs";

const rootPath = fileURLToPath(new URL("..", import.meta.url));

export function checkReactTypes() {
  const directory = mkdtempSync(join(rootPath, ".react-types-"));
  const fixture = join(directory, "consumer.tsx");
  writeFileSync(
    fixture,
    `import { useRef, useState, type ComponentProps } from "react";
import { AppShell, AvatarGrid, BottomNav, BottomNavItem, JsonView, Button, Dialog, DialogBody, Menu, MenuContent, DialogHeader, Field, Icon, IconButton, Input, MenuItem, HoverCard, Manuscript, Mark, PickerCell, PickerGrid, Spoiler, ContentWarning, StepBar, StepButton, StepTrigger, ThreadChip, EventCard, TaskList, AckBar, VoiceNote, HoverCardHost, type HoverCardHandle, GutterBlock, GutterMarker, WeightedBar, RailItem, StatusSegment, Tab, TabList, TabPanel, Tabs, TableHeader, Toolbar, ToolbarButton, ToolbarMore, Combobox, CommandPalette, MenuItemCheckbox, MenuItemRadio, MenuRadioGroup, Radio, RadioGroup, ResizablePanel, Segment, SegmentedControl, Tree, TreeItem, type ListItem, type TreeMove, useToast, buttonClass, type ButtonProps } from "signal-design/react";
import { initScrollbars } from "signal-design/js";
import { Checkbox, RelativeTime, Switch, Tooltip, type BareCheckboxProps, type BareSwitchProps, type CheckboxProps, type SwitchProps } from "signal-design/react";

initScrollbars();
initScrollbars("always");
// @ts-expect-error the mode is auto or always
initScrollbars("never");

// CheckboxProps stays an interface a consumer extends, and Omit of it, of SwitchProps or of the component's own props stays spreadable into the component.
interface DenseCheckboxProps extends CheckboxProps {
  dense?: boolean;
}
export function DenseCheckbox({ dense, ...rest }: DenseCheckboxProps) {
  return <Checkbox {...rest} className={dense ? "dense" : undefined} />;
}
export function WrappedCheckbox(props: Omit<CheckboxProps, "className"> & { dense?: boolean }) {
  const { dense, ...rest } = props;
  return <Checkbox {...rest} className={dense ? "dense" : undefined} />;
}
export function WrappedCheckboxProps(props: Omit<ComponentProps<typeof Checkbox>, "className">) {
  return <Checkbox {...props} className="wrapped" />;
}
export function WrappedSwitch(props: SwitchProps) {
  return <Switch {...props} />;
}
export function WrappedSwitchOmit(props: Omit<SwitchProps, "className">) {
  return <Switch {...props} className="wrapped" />;
}
export function WrappedSwitchProps(props: Omit<ComponentProps<typeof Switch>, "className">) {
  return <Switch {...props} className="wrapped" />;
}
export function WrappedBare(props: BareCheckboxProps) {
  return <Checkbox {...props} />;
}
export function WrappedBareSwitch({ dense, ...rest }: BareSwitchProps & { dense?: boolean }) {
  return <Switch {...rest} className={dense ? "dense" : undefined} />;
}
const dense: DenseCheckboxProps = { label: "Dense", dense: true };
const bare: BareCheckboxProps = { "aria-label": "Select row" };
const bareSwitch: BareSwitchProps = { "aria-labelledby": "mute" };
// @ts-expect-error a bare checkbox keeps its accessible name as a required prop
const unnamed: BareCheckboxProps = { label: undefined };
// @ts-expect-error a switch props type still needs a label
const unnamedSwitch: SwitchProps = { checked: true };
// @ts-expect-error a bare switch keeps its accessible name as a required prop
const unnamedBareSwitch: BareSwitchProps = { checked: true };
export function OmitOfBare(props: Omit<BareCheckboxProps, "className">) {
  // @ts-expect-error Omit of the bare union makes both names optional again, so it no longer spreads into Checkbox
  return <Checkbox {...props} />;
}
console.log(dense, bare, bareSwitch, unnamed, unnamedSwitch, unnamedBareSwitch);

export function Consumer() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const hostRef = useRef<HoverCardHandle>(null);
  hostRef.current?.show({ left: 1, top: 2, right: 3, bottom: 4 }, "Card", { side: "top", label: undefined });
  hostRef.current?.show(() => document.body.getBoundingClientRect(), <p>Card</p>);
  hostRef.current?.hide({ immediate: true });
  const props: ButtonProps = { variant: "primary", tone: "danger", busy: true, onClick: (event) => event.currentTarget.blur() };
  toast("Saved", { tone: "success", action: { label: "Undo", onClick: () => {} } });
  const dismiss: () => void = toast("Quick", { timeout: 300 });
  dismiss();
  return (
    <AppShell defaultSection="projects" onSidebarChange={(sidebar) => console.log(sidebar === "collapsed")}>
      <Button {...props} ref={(node: HTMLButtonElement | null) => node?.focus()}>Go</Button>
      <Button tone={undefined} size={undefined} busy={undefined} onClick={undefined}>Undefined props</Button>
      <Manuscript measure={undefined} face={undefined} wrapClassName={undefined} wrapRef={undefined} />
      <WeightedBar label="3 of 6" goal={6} segments={[{ weight: 2, state: "drafted", label: undefined }]} />
      <RelativeTime date={new Date()} locale="en" formatStyle="short" live={false} className="x" style={{ color: "var(--sd-fg)" }} />
      <RelativeTime date="2026-12-06T17:30:00Z" locale={undefined} formatStyle={undefined} live={undefined} />
      <Tree label="Undefined props" selected={undefined} defaultExpanded={undefined} onMove={undefined} />
      <a className={buttonClass({ variant: "ghost", size: "sm" })} href="/">Link</a>
      <IconButton label="Settings" size="sm"><Icon name="edit" label={undefined} /></IconButton>
      {/* @ts-expect-error an icon is one of the set */}
      <Icon name="nope" />
      <HoverCardHost ref={hostRef} closeDelay={undefined} onOpenChange={(open: boolean) => console.log(open)} />
      <ResizablePanel edge="top" size={undefined} minSize={undefined} bodyProps={{ tabIndex: 0 }} onSizeChange={(size: number) => console.log(size)}>Dock</ResizablePanel>
      {/* @ts-expect-error an edge is start, end, top or bottom */}
      <ResizablePanel edge="left" />
      <Field label="Name" error="Required"><Input value="" onChange={(event) => console.log(event.target.value)} /></Field>
      <Menu open={open} onOpenChange={setOpen}>
        <MenuContent anchor={{ x: 10, y: 20 }} label="At a point"><MenuItem>Reply</MenuItem></MenuContent>
        <MenuContent anchor={document.body} side="right" align="end"><MenuItem>Rect</MenuItem></MenuContent>
        <MenuContent anchor={{ left: 1, top: 2, right: 3, bottom: 4 }} />
        <MenuContent anchor={{ left: 1, top: 2 }} />
        <MenuContent anchor={{ left: 1, top: 2, width: 3, height: 4 }} />
        <MenuContent anchor={new DOMRect(1, 2, 3, 4)} />
        <MenuContent anchor={undefined} />
        {/* @ts-expect-error a pointer event is not an anchor: it has clientX, not x */}
        <MenuContent anchor={{ clientX: 1, clientY: 2 }} />
        {/* @ts-expect-error a rect needs its left and top, a width alone places nothing */}
        <MenuContent anchor={{ width: 3, height: 4 }} />
      </Menu>
      <Switch aria-label="Mute" />
      <Checkbox aria-labelledby="name" defaultChecked />
      <Checkbox label="Label" aria-label="Override" description="d" />
      <Switch label={undefined} aria-label="Mute" description={undefined} />
      {/* @ts-expect-error a bare checkbox needs an accessible name */}
      <Checkbox />
      {/* @ts-expect-error a bare switch needs an accessible name */}
      <Switch checked onChange={() => {}} />
      {/* @ts-expect-error a description needs a label beside it */}
      <Checkbox description="d" aria-label="Name" />
      <Tooltip content="Tip" side="bottom" delay={300} className="wide" onOpenChange={(shown: boolean) => console.log(shown)}><Button>Tip</Button></Tooltip>
      <Tooltip content="Tip" delay={undefined} className={undefined} onOpenChange={undefined}><Button>Tip</Button></Tooltip>
      <Tooltip content="Tip" delay={600} closeDelay={400}><Button>Tip</Button></Tooltip>
      <Tooltip content="Tip" closeDelay={undefined}><Button>Tip</Button></Tooltip>
      {/* @ts-expect-error the delay is a number of milliseconds */}
      <Tooltip content="Tip" delay="300"><Button>Tip</Button></Tooltip>
      {/* @ts-expect-error the closeDelay is a number of milliseconds */}
      <Tooltip content="Tip" closeDelay="400"><Button>Tip</Button></Tooltip>
      <Dialog open={open} onOpenChange={setOpen} aria-label="Quick note" unmountOnClose mobileFull><DialogBody>Body</DialogBody></Dialog>
      <BottomNav label="App"><BottomNavItem current href="#home">Home</BottomNavItem><BottomNavItem onClick={() => setOpen(true)}>Open</BottomNavItem></BottomNav>
      <StepBar label="Chapters" position="bottom"><StepButton label="Previous">‹</StepButton><StepTrigger meta="1 of 4">Chapter 1</StepTrigger><StepButton label="Next">›</StepButton></StepBar>
      <PickerGrid label="Chapters"><PickerCell current>1</PickerCell><PickerCell href="#2">2</PickerCell></PickerGrid>
      <Dialog aria-labelledby="name" unmountOnClose={undefined} />
      <Dialog aria-label="Keep" static closeOnEscape closeOnBackdrop={undefined} />
      {/* @ts-expect-error unmountOnClose is a boolean */}
      <Dialog unmountOnClose="yes" />
      {/* @ts-expect-error closeOnEscape is a boolean */}
      <Dialog closeOnEscape="no" />
      {/* @ts-expect-error a command palette cannot be made undismissable */}
      <CommandPalette items={[]} closeOnEscape={false} />
      <Dialog open={open} onOpenChange={setOpen} size="sm" ref={(node: HTMLDialogElement | null) => node?.close()}>
        <DialogHeader closeButton={false}>Title</DialogHeader>
        <DialogHeader as="h3" closeLabel="Close inspector">Inspector</DialogHeader>
        <DialogHeader as={undefined}>Default level</DialogHeader>
        {/* @ts-expect-error the title is a heading, a paragraph or a plain element, not a link */}
        <DialogHeader as="a">Link</DialogHeader>
      </Dialog>
      <Tabs defaultValue="a"><TabList label="Tabs"><Tab value="a">A</Tab></TabList><TabPanel value="a">A</TabPanel></Tabs>
      <Tabs value="a" onValueChange={(value) => console.log(value.length)}><TabList label="Tabs" /></Tabs>
      <TableHeader sort="ascending" onSort={(event) => event.currentTarget.focus()}>Team</TableHeader>
      <MenuItem tone="danger" onSelect={(event) => event.preventDefault()}>Delete</MenuItem>
      <RailItem section="projects" href="#" unread>Projects</RailItem>
      <Toolbar label="Formatting"><ToolbarButton label="Bold" pressed={open} onPressedChange={setOpen} /><ToolbarMore><MenuItem>Clear</MenuItem></ToolbarMore></Toolbar>
      <Manuscript measure="30rem" face="mono" ref={(node: HTMLElement | null) => node?.focus()} />
      <HoverCard content="Preview" openDelay={0}><Mark kind="entity" tabIndex={0} who="var(--sd-success)" /></HoverCard>
      <Tree label="Outline" selected="a" onSelectedChange={(id) => id.length} defaultExpanded={["a"]} onMove={(move: TreeMove) => move.position.length}><TreeItem id="a" label="A" meta={1}><TreeItem id="b" label="B" disabled /></TreeItem></Tree>
      <RadioGroup label="Cycle" value="m" onValueChange={(value) => value.length}><Radio value="m" label="Monthly" description="Billed monthly" /></RadioGroup>
      <SegmentedControl label="View" defaultValue="a" inline wrap size="sm"><Segment value="a">A</Segment></SegmentedControl>
      <MenuRadioGroup label="Spacing" defaultValue="a"><MenuItemRadio value="a" onSelect={(event) => event.preventDefault()}>A</MenuItemRadio></MenuRadioGroup>
      <MenuItemCheckbox checked onCheckedChange={(checked) => console.log(checked)}>Words</MenuItemCheckbox>
      <Combobox items={[{ value: "a", label: "A", group: "G", hint: "h" } satisfies ListItem]} value="a" onValueChange={(value) => value.length} filter={(item, query) => item.label.startsWith(query)} name="who" placeholder="Pick" />
      <CommandPalette items={[{ value: "go", label: "Go", href: "/go", leading: <Icon name="search" /> }]} icon={<Icon name="search" />} kbd="Ctrl K" open={open} onOpenChange={setOpen} onSelect={(item, event) => { event.preventDefault(); console.log(item.value); }} onQueryChange={(query) => query.length} />
      <Mark kind="comment" active onClick={(event) => event.currentTarget.focus()}>Comment</Mark>
      <Spoiler defaultOpen onOpenChange={(next) => next} label="Hidden">text</Spoiler>
      <ContentWarning label="CW · spiders" defaultOpen onOpenChange={(next) => next} showLabel="Show" hideLabel="Hide"><button className="sd-shot" type="button" /></ContentWarning>
      <AvatarGrid members={[{ name: "Maya Lee", tone: "extra" }, { name: "Kai" }]} label="Maya, Kai" size="sm" />
      <JsonView data={{ a: 1, b: [true, null] }} expandDepth={1} label="Payload" onCopied={(copied) => copied} />
      <ThreadChip participants={[{ name: "Maya Lee", tone: "extra" }]} label="4 replies" time="12:41 PM" dateTime="12:41" open controls="thread" onClick={(event) => event.currentTarget.blur()} />
      <VoiceNote peaks={[0.2, 0.8, 0.5]} duration={23} position={8} playing speed={1.5} onPlayingChange={(next) => next} onSeek={(seconds) => seconds.toFixed()} onSpeedChange={(next) => next.toFixed(1)} label="Voice message from Maya" />
      {/* @ts-expect-error speed must be one of the three the chip cycles */}
      <VoiceNote peaks={[]} duration={1} speed={3} />
      <EventCard label="Event" title="Brunch" when="Sat, Nov 1" where="Kin Khao" going={[{ name: "Maya Lee", tone: "extra" }]} count="5 going" answers={[{ value: "going", label: "Going" }]} answer="going" onAnswerChange={(value) => value.length} answerLabel="Your answer" calendarLabel="Add to calendar" calendarHref="/e.ics" />
      <TaskList label="Checklist" title="Packing" progressLabel="Done" items={[{ id: "a", label: "Firewood", checked: true, by: { name: "Leo", who: "var(--sd-warning)" } }, { id: "b", label: "Speaker" }]} onCheckedChange={(id, checked) => id.length + Number(checked)} addLabel="Add item" onAdd={(event) => event.currentTarget.blur()} />
      <AckBar label="Got it" doneLabel="Got it" summaryLabel="Acknowledged" members={[{ id: "a", acknowledged: true }, { id: "b" }]} acknowledged onAcknowledge={(event) => event.currentTarget.blur()} waiting={[{ name: "Leo", who: "var(--sd-warning)" }]} waitingLabel="Waiting on" />
      <AckBar showAction={false} label="Got it" summaryLabel="Acknowledged" members={[{ id: "a", acknowledged: true }, { id: "b" }]} waiting={[{ name: "Leo" }]} waitingLabel="Waiting on" />
      <StatusSegment tone="success" pressed onClick={(event) => event.currentTarget.blur()}>Saved</StatusSegment>
      {/* @ts-expect-error variant must be one of the button variants */}
      <Button variant="huge" />
      {/* @ts-expect-error an icon button needs its accessible name */}
      <IconButton />
      {/* @ts-expect-error a radio group needs its accessible name */}
      <RadioGroup />
      {/* @ts-expect-error a checkbox item needs its state */}
      <MenuItemCheckbox>Words</MenuItemCheckbox>
      {/* @ts-expect-error a combobox needs items */}
      <Combobox />
      {/* @ts-expect-error a list item needs a label */}
      <Combobox items={[{ value: "a" }]} />
      {/* @ts-expect-error a tree needs its accessible name */}
      <Tree />
      {/* @ts-expect-error a tree item needs an id */}
      <TreeItem label="A" />
      <GutterBlock as="p" side="start" marker={{ label: "3 comments", count: 3, kind: "suggestion", resolved: undefined }}>Gutter</GutterBlock>
      {/* @ts-expect-error a gutter marker needs its accessible name */}
      <GutterMarker count={1} />
      {/* @ts-expect-error a mark needs a kind */}
      <Mark />
      {/* @ts-expect-error the kind must be one of the mark kinds */}
      <Mark kind="highlight" />
      {/* @ts-expect-error a toolbar needs its accessible name */}
      <Toolbar />
      {/* @ts-expect-error a pressed toolbar button needs onPressedChange */}
      <ToolbarButton label="Bold" pressed />
      {/* @ts-expect-error a controlled Tabs needs onValueChange */}
      <Tabs value="a"><TabList label="Tabs" /></Tabs>
      {/* @ts-expect-error a Tabs with neither value nor defaultValue has no selected tab */}
      <Tabs><TabList label="Tabs" /></Tabs>
    </AppShell>
  );
}
// @ts-expect-error the tone is not a Signal role
useToast()("Saved", { tone: "loud" });
`,
  );
  try {
    const program = ts.createProgram([fixture], {
      strict: true,
      exactOptionalPropertyTypes: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      jsx: ts.JsxEmit.ReactJSX,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => directory,
      getNewLine: () => "\n",
    }));
    assertOptionalsAcceptUndefined();
    assertIconNamesMatch();
    return 1;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** Under exactOptionalPropertyTypes a `prop?: T` rejects `undefined`, so every optional property in the types says `| undefined`. */
function assertOptionalsAcceptUndefined() {
  const file = join(rootPath, "src/react/index.d.ts");
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const accepts = (node) => node.kind === ts.SyntaxKind.UndefinedKeyword || (ts.isUnionTypeNode(node) && node.types.some(accepts)) || (ts.isParenthesizedTypeNode(node) && accepts(node.type));
  const strict = [];
  const visit = (node) => {
    if (ts.isPropertySignature(node) && node.questionToken && node.type && !accepts(node.type)) strict.push(`${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${node.name.getText(source)}`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.deepEqual(strict, [], `optional props in src/react/index.d.ts need \`| undefined\` (line: name)`);
}

/** `IconName` in src/js/icons.d.ts lists exactly the icons in src/js/icons.js. */
function assertIconNamesMatch() {
  const file = join(rootPath, "src/js/icons.d.ts");
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const alias = source.statements.find((node) => ts.isTypeAliasDeclaration(node) && node.name.text === "IconName");
  const listed = alias.type.types.map((node) => node.literal.text);
  assert.deepEqual(listed, ICON_NAMES, "IconName in src/js/icons.d.ts lists the keys of ICONS in src/js/icons.js, in order");
}

export async function checkReactSsr() {
  assert.equal(typeof document, "undefined", "the SSR check must run without a DOM");
  // The package entry itself, as a client entry that is also evaluated on the server imports it.
  const { initScrollbars } = await import("../src/js/index.js");
  assert.doesNotThrow(() => (initScrollbars(), initScrollbars("always")), "initScrollbars throws on the server instead of doing nothing");
  const { renderToString } = await import("react-dom/server");
  const all = await import("../src/react/index.js");
  const used = new Set();
  const sd = new Proxy(all, { get: (target, name) => (used.add(name), target[name]) });
  const loop = { a: 1, list: [1] };
  loop.self = loop;
  const tree = h(sd.ToastProvider, null,
    h(sd.AppShell, { defaultSection: "a" },
      h(sd.Titlebar, { desktopOnly: true },
        h(sd.TitlebarStart, null, h(sd.TitlebarBrand, null, "App"), h(sd.TitlebarNav, null, "View")),
        h(sd.TitlebarEnd, null, h(sd.TitlebarMetric, null, "Open"), h(sd.TitlebarTelemetry), h(sd.WindowControls))),
      h(sd.ShellTopbar, null, "top"),
      h(sd.Rail, null, h(sd.RailHome, { href: "/" }, "home"), h(sd.RailList, null,
        h(sd.RailItem, { section: "a" }, "A"),
        h(sd.RailSeparator),
        h(sd.RailTile, { href: "/x", unread: true }, "X", h(sd.CountBadge, { value: 120, corner: true, label: "unread" }))),
      h(sd.RailTools, null, h(sd.ShellToggle, { target: "drawer", "aria-label": "Menu" }, "m"))),
      h(sd.Sidebar, null, h(sd.SidebarPanel, { section: "a" },
        h(sd.SidebarHead, null, h(sd.SidebarTitle, null, "T"), h(sd.ShellToggle, { target: "sidebar" }, "«")),
        h(sd.SidebarBody, null, h(sd.SidebarGroup, { title: "G" }, h(sd.SidebarLink, { href: "/", current: true }, "L"))))),
      h(sd.ShellMain, null,
        h(sd.ShellHeader, null, "h"), h(sd.ShellBar, null, "b"),
        h(sd.ShellContent, null,
          h(sd.DeviceSpread, null, h(sd.DeviceBrowser, { address: "atlas.example" }), h(sd.DeviceTablet), h(sd.DevicePhone)),
          h(sd.DeviceLaptop, null, "Route"),
          h(sd.Button, { variant: "primary" }, "Go"),
          h(sd.IconButton, { label: "x" }, "x"),
          h(sd.Field, { label: "Name", hint: "hint", error: "bad" }, h(sd.Input)),
          h(sd.Field, { label: "Bio" }, h(sd.Textarea)),
          h(sd.Field, { label: "Pick" }, h(sd.Select, null, h("option", null, "a"))),
          h(sd.ConfirmInput, { expected: "prod-cluster", id: "confirm-x" }),
          h(sd.Checkbox, { label: "c", description: "d" }),
          h(sd.Checkbox, { label: 0, description: 0 }),
          h(sd.Switch, { label: "s" }),
          h(sd.Switch, { "aria-label": "Mute" }),
          h(sd.Switch, { label: [null, ""], description: h(Fragment), "aria-label": "Nothing drawn" }),
          h(sd.Badge, { tone: "success" }, "ok"),
          h(sd.Snippet, { text: "pnpm add signal-design", prompt: "$", tone: "success" }),
          h(sd.Snippet, { text: "7984441", inline: true }),
          h(sd.Avatar, { name: "Ada Lovelace" }),
          h(sd.Art, { name: "ghost", artId: "project:42", avatarSize: "xl", label: "Garden project" }),
          h(sd.ArtEditor, { name: "ghost", artId: "project:42" }),
          h(sd.Icon, { name: "undo" }),
          h(sd.Art, { name: "router", label: "Router", tone: "success" }),
          h(sd.Art, { name: "signal" }),
          h(sd.ArtEditor, { name: "router" }),
          h(sd.Arcs, { state: "progress", value: 64, size: "sm", tone: "success" }),
          h(sd.Arcs, { state: "bogus" }),
          h(sd.Atlas, { spec: { title: "Book", sections: [{ id: "opening", title: "Opening", unitCount: 10 }] } }),
          h(sd.Arcs, { state: "think", line: "taper", colors: ["var(--sd-accent)", "var(--sd-extra)"], sweep: ["var(--sd-accent)", "var(--sd-danger)"], sweepMode: "spin" }),
          h("a", { className: "sd-sidebar-link", href: "#decor", "aria-current": "page" }, "Ships", h(sd.Decor, { kind: "snow", color: "spectrum", direction: "rtl", tempo: 2, density: 1.5, className: "extra", style: { "--sd-decor-color": "var(--sd-extra)" } })),
          h("a", { className: "sd-sidebar-link", href: "#decor" }, "Plain", h(sd.Decor, { text: "front" })),
          h(sd.HoverCardHost, { closeDelay: 100 }),
          h(sd.ResizablePanel, { edge: "start", size: 300, minSize: 200, label: "Resize inspector" }, "panel"),
          h(sd.Icon, { name: "warning", label: "Not saved", className: "extra" }),
          h(sd.GutterBlock, { as: "p", marker: { label: "2 comments", count: 2, active: true } }, "b"),
          h(sd.GutterMarker, { label: "1 suggestion", kind: "suggestion", resolved: true }, "s"),
          h(sd.WeightedBar, { label: "3 of 6 words", goal: 6, segments: [{ weight: 2, state: "drafted", label: "One" }, { weight: 1, state: "current" }] }),
          h(sd.RelativeTime, { date: "2026-12-06T17:30:00Z", locale: "en", formatStyle: "short", live: false, className: "extra" }),
          h(sd.RelativeTime, { date: "not a date" }),
          h(sd.AvatarStack, null, h(sd.Avatar, { name: "B C", src: "/a.png" })),
          h(sd.AvatarGrid, { members: [{ name: "Maya Lee", tone: "extra" }, { name: "Kai", src: "/k.png" }], size: "sm" }),
          h(sd.JsonView, { data: loop, expandDepth: 1, label: "Payload" }),
          h(sd.ThreadChip, { participants: [{ name: "Maya Lee", tone: "extra" }], label: "4 replies", time: "12:41 PM", dateTime: "12:41", open: true, controls: "thread" }),
          h(sd.VoiceNote, { peaks: [0.2, 0.8, 0.5], duration: 23, position: 8, playing: true, speed: 1.5 }),
          h(sd.EventCard, { label: "Event", title: "Brunch", when: "Sat", where: "Kin Khao", going: [{ name: "Maya Lee", tone: "extra" }], count: "5 going", answers: [{ value: "going", label: "Going" }, { value: "no", label: "Can't" }], answer: "going", answerLabel: "Your answer", calendarLabel: "Add to calendar" }),
          h(sd.TaskList, { label: "Checklist", title: "Packing", progressLabel: "Done", items: [{ id: "a", label: "Firewood", checked: true, by: { name: "Leo", who: "var(--sd-warning)" } }, { id: "b", label: "Speaker" }], addLabel: "Add item" }),
          h(sd.AckBar, { label: "Got it", summaryLabel: "Acknowledged", members: [{ id: "a", acknowledged: true }, { id: "b" }], waiting: [{ name: "Leo", who: "var(--sd-warning)" }], waitingLabel: "Waiting on" }),
          h(sd.AckBar, { showAction: false, label: "Got it", summaryLabel: "Acknowledged", members: [{ id: "a", acknowledged: true }, { id: "b" }], waiting: [{ name: "Leo" }], waitingLabel: "Waiting on" }),
          h(sd.Card, { tone: "danger" }, h(sd.CardHeader, null, "h"), h(sd.CardBody, null, "b"), h(sd.CardFooter, null, "f")),
          h(sd.Panel, { width: "wide" }, h(sd.PanelTitle, null, "t"), h(sd.PanelDescription, null, "d")),
          h(sd.EmptyState, { title: "None", action: h(sd.Button, null, "Add") }, "Nothing"),
          h(sd.Table, { hover: true },
            h(sd.TableCaption, null, "c"),
            h(sd.TableHead, null, h(sd.TableRow, null, h(sd.TableHeader, { sort: "ascending", onSort() {} }, "A"))),
            h(sd.TableBody, null, h(sd.TableRow, { selected: true }, h(sd.TableCell, { numeric: true }, "1"))),
            h(sd.TableFoot, null, h(sd.TableRow, null, h(sd.TableCell, null, "f")))),
          h(sd.Dialog, { open: false, onOpenChange() {}, trigger: h(sd.Button, null, "open") },
            h(sd.DialogHeader, null, "T"), h(sd.DialogBody, null, "b"),
            h(sd.DialogFooter, null, h(sd.DialogClose, null, h(sd.Button, null, "x")))),
          h(sd.Dialog, { mobileFull: true, "aria-label": "Mobile full" }),
          h(sd.BottomNav, { label: "App" },
            h(sd.BottomNavItem, { current: true, href: "#home" }, "Home"),
            h(sd.BottomNavItem, { pressed: false }, "Write")),
          h(sd.StepBar, { label: "Chapters", position: "bottom" },
            h(sd.StepButton, { label: "Previous" }, "‹"),
            h(sd.StepTrigger, { meta: "1 of 4" }, "Chapter 1"),
            h(sd.StepButton, { label: "Next" }, "›")),
          h(sd.PickerGrid, { label: "Chapters" },
            h(sd.PickerCell, { current: true }, "1"),
            h(sd.PickerCell, { href: "#2" }, "2")),
          h(sd.Sheet, { defaultOpen: false }, h(sd.DialogHeader, null, "S")),
          h(sd.Dialog, { defaultOpen: true }, h(sd.DialogHeader, null, "Named header")),
          h(sd.Dialog, { defaultOpen: true }, h(Fragment, null, [h(sd.DialogHeader, { key: "h" }, "Fragment header")])),
          h(sd.Dialog, { defaultOpen: true }, h(sd.DialogHeader, { as: "h3" }, "Level three")),
          h(sd.Dialog, { defaultOpen: true }, h(sd.DialogHeader, { as: "span" }, "Plain title")),
          h(sd.Dialog, { defaultOpen: true, "aria-label": "Label wins" }, h(sd.DialogHeader, null, "Beaten header")),
          h(sd.Dialog, { unmountOnClose: true }, h(sd.DialogHeader, null, "Unmounted header")),
          h(sd.Dialog, { id: "own", "aria-label": "Own id", unmountOnClose: true }),
          h(sd.Dialog, { static: true, "aria-label": "Static" }),
          h(sd.Dialog, { static: true, closeOnEscape: true, "aria-label": "Escape kept" }),
          h(sd.Dialog, { closeOnEscape: false, closeOnBackdrop: false, "aria-label": "Both off" }),
          h(sd.Dialog, { closeOnEscape: false, "aria-label": "Escape off" }),
          h(sd.Dialog, { closeOnBackdrop: false, "aria-label": "Backdrop off" }),
          h(sd.Dialog, { id: undefined, "aria-label": "Undefined id" }),
          h(sd.Dialog, { defaultOpen: true, "aria-label": "Quick note", unmountOnClose: true }, h(sd.DialogBody, null, "bare")),
          h(sd.Dialog, { "aria-label": "Quick note", unmountOnClose: true }, h(sd.DialogBody, null, "unmounted while closed")),
          h(sd.Popover, null, h(sd.PopoverTrigger, null, h(sd.Button, null, "p")), h(sd.PopoverContent, { pad: true }, "pop")),
          h(sd.Menu, null,
            h(sd.MenuTrigger, null, h(sd.Button, null, "m")),
            h(sd.MenuContent, { label: "M" }, h(sd.MenuLabel, null, "L"), h(sd.MenuItem, { hint: "o" }, "Open"), h(sd.MenuSeparator), h(sd.MenuItem, { tone: "danger", disabled: true }, "Del"))),
          h(sd.Tooltip, { content: "tip", delay: 300, className: "wide", onOpenChange() {} }, h(sd.Button, null, "t")),
          h(sd.Tabs, { defaultValue: "one" },
            h(sd.TabList, { label: "L" }, h(sd.Tab, { value: "one" }, "1"), h(sd.Tab, { value: "two" }, "2")),
            h(sd.TabPanel, { value: "one" }, "p1"), h(sd.TabPanel, { value: "two" }, "p2")),
          h(sd.Toolbar, { label: "Formatting" },
            h(sd.ToolbarGroup, { label: "Text" }, h(sd.ToolbarButton, { label: "Bold", pressed: true, onPressedChange() {} }, "B")),
            h(sd.ToolbarSeparator),
            h(sd.ToolbarButton, null, "Heading"),
            h(sd.ToolbarMore, null, h(sd.MenuItem, null, "Clear"))),
          h(sd.Manuscript, { measure: "30rem", face: "mono" }, h("p", null, "Text", h(sd.Mark, { kind: "comment", active: true, onClick() {} }, "c"), h(sd.Mark, { kind: "insert" }, "i"), h(sd.Mark, { kind: "find", active: true }, "f"), h(sd.Spoiler, { label: "Hidden" }, "s"), h(sd.HoverCard, { content: "card", defaultOpen: true }, h(sd.Mark, { kind: "entity", tabIndex: 0 }, "e")))),
          h(sd.ContentWarning, { label: "CW · spiders", defaultOpen: true }, h("div", { className: "sd-file" }, "f")),
          h(sd.RadioGroup, { label: "Cycle", defaultValue: "m", name: "cycle" }, h(sd.Radio, { value: "m", label: "Monthly", description: "d" }), h(sd.Radio, { value: "y", label: "Yearly", disabled: true }), h(sd.Radio, { value: "z", label: "Zero", description: 0 }), h(sd.Radio, { value: "e", label: "Empty", description: [false, ""] }), h(sd.Radio, { value: "f", label: "Fragment", description: h(Fragment, null, [null, false]) })),
          h(sd.SegmentedControl, { label: "View", defaultValue: "a", inline: true }, h(sd.Segment, { value: "a" }, "A"), h(sd.Segment, { value: "b" }, "B")),
          h(sd.Menu, null, h(sd.MenuTrigger, null, h(sd.Button, null, "v")),
            h(sd.MenuContent, { label: "View" }, h(sd.MenuItemCheckbox, { checked: true }, "Words"),
              h(sd.MenuRadioGroup, { label: "Spacing", defaultValue: "a" }, h(sd.MenuItemRadio, { value: "a" }, "A"), h(sd.MenuItemRadio, { value: "b" }, "B")))),
          h(sd.Field, { label: "Who" }, h(sd.Combobox, { items: [{ value: "a", label: "Ada", group: "G" }, { value: "b", label: "Bo", disabled: true }], defaultValue: "a", name: "who", placeholder: "Pick" })),
          h(sd.CommandPalette, { items: [{ value: "go", label: "Go", hint: "g", leading: h("span", { className: "sd-avatar sd-avatar-sm" }, "G") }], icon: h(sd.Icon, { name: "search" }), kbd: "Ctrl K", foot: "Esc" }),
          h(sd.Tree, { label: "Outline", defaultSelected: "b", defaultExpanded: ["a"], onMove() {} },
            h(sd.TreeItem, { id: "a", label: "A", meta: 2 }, h(sd.TreeItem, { id: "b", label: "B" }), h(sd.TreeItem, { id: "c", label: "C", disabled: true }))))),
      h(sd.ShellDock, null, "dock"),
      h(sd.ShellAside, null, "aside"),
      h(sd.ShellUser, { folded: true, role: "region", "aria-label": "Account" }, h(sd.ShellUserName, { onClick() {} }, "Dana"), h(sd.ShellUserActions, null, h(sd.IconButton, { label: "Settings" }, "s"))),
      h(sd.Statusbar, null, h(sd.StatusbarRail, null, h(sd.StatusSegment, null, "Rail")), h(sd.StatusbarStart, null, h(sd.StatusSegment, null, "1 word"), h(sd.StatusSegment, { pressed: false, onClick() {} }, "Focus")), h(sd.StatusbarEnd, null, h(sd.StatusSegment, { tone: "success" }, "Saved ", h(sd.StatusbarValue, null, "now"))))));
  const html = renderToString(tree);
  for (const [needle, what] of [
    ['class="sd-shell"', "the shell"],
    ['class="sd-toaster" popover="manual" role="status" aria-live="polite"', "the toaster as a manual popover and polite live region"],
    ['role="tree"', "the tree"],
    ['<details class="sd-json-node" open="">', "the open JSON root"],
    ['<span class="sd-json-val" data-type="special">[Circular]</span>', "a circular JSON reference as text"],
    ['role="combobox"', "the combobox"],
    ['role="radiogroup"', "the radio group"],
    ['role="menuitemcheckbox" aria-checked="true"', "the checked menu checkbox"],
    ['role="menuitemradio" aria-checked="true"', "the checked menu radio"],
    ['name="who" value="a"', "the combobox's hidden value"],
    ['aria-level="2"', "a nested tree item"],
    ['aria-current="true"', "the current rail section"],
    ['aria-selected="true"', "the selected tab or row"],
    ['aria-invalid="true"', "the invalid control"],
    ['role="switch"', "the switch"],
    ['<span class="sd-check-text">0<span class="sd-check-desc">0</span></span>', "a checkbox whose label and description are 0"],
    ['<dialog id="own" aria-label="Own id" class="sd-dialog"></dialog>', "a dialog that keeps the id it was given"],
    ['<label class="sd-check sd-check-bare"><input type="checkbox" role="switch" aria-label="Mute"/></label>', "a switch with no text, marked bare"],
    ['<label class="sd-check sd-check-bare"><input type="checkbox" role="switch" aria-label="Nothing drawn"/></label>', "a switch whose label is an empty array and description an empty fragment, marked bare"],
    ['Zero<span class="sd-check-desc">0</span>', "a radio whose description is 0"],
    ["99+", "the capped count"],
    ['<code class="sd-snippet-text" tabindex="0">pnpm add signal-design</code>', "a snippet's text"],
    ['<span class="sd-snippet-prompt" aria-hidden="true">$</span>', "a snippet's prompt"],
    ['<span class="sd-snippet sd-snippet-inline"', "an inline snippet"],
    ['data-icon="undo"', "an icon"],
    ['style="--size:300px"', "a resizable panel"],
    ['role="separator"', "its handle"],
    ['aria-valuenow="300"', "the handle's value"],
    ['role="img" aria-label="Not saved"', "a labeled icon"],
    ['<span class="sd-art" data-tone="success" role="img" aria-label="Router"', "a labeled Art"],
    ['class="sd-arcs sd-arcs-sm"', "a small Arcs"],
    ['role="progressbar" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100" aria-label="Progress"', "a measured Arcs progress bar"],
    ['data-state="bogus" role="status" aria-label="Loading"', "an unknown Arcs state named as wait"],
    ['--sd-arcs-colors:var(--sd-accent), var(--sd-extra);--sd-arcs-sweep:var(--sd-accent), var(--sd-danger)', "the Arcs color lists as custom properties"],
    ['data-line="taper"', "the Arcs line style"],
    ['data-sweep="spin"', "the Arcs sweep mode"],
    ['<canvas class="sd-decor extra" style="--sd-decor-color:var(--sd-extra)" aria-hidden="true" data-text="around">', "a Decor canvas with its kind's own text mode, a class and a custom color"],
    ['<canvas class="sd-decor" aria-hidden="true" data-text="front">', "a Decor canvas set in front of the text"],
    ['<span class="sd-art" aria-hidden="true"', "a decorative Art hidden from the tree"],
    ['<img alt="" src="data:image/svg+xml;charset=utf-8,%3Csvg', "an Art SVG available before hydration"],
    ['class="sd-dialog sd-dialog-mobile-full"', "a mobile-full dialog"],
    ['class="sd-bottom-nav"', "a bottom navigation bar"],
    ['href="#home" aria-current="page" class="sd-bottom-nav-item"', "the current bottom nav item"],
    ['class="sd-stepper sd-stepper-bottom"', "a bottom stepper bar"],
    ['class="sd-stepper-meta">1 of 4</span>', "the stepper trigger metadata"],
    ['class="sd-picker-grid"', "a picker grid"],
    ['aria-current="true" class="sd-picker-cell"', "the current picker cell"],
  ]) assert.ok(html.includes(needle), `server output is missing ${what}`);
  // The id is whatever useId made, so the header's span has to carry the same one.
  for (const [title, what] of [["T", "a closed dialog"], ["S", "a closed sheet"], ["Named header", "an open dialog"], ["Fragment header", "a header inside a fragment"]]) {
    assert.match(html, new RegExp(`<dialog id="[^"]+" aria-labelledby="([^"]+)" class="sd-dialog[^"]*">(?:<header class="sd-dialog-head"><h2 id="\\1" class="sd-dialog-title">${title}</h2>)`), `server output lacks aria-labelledby on ${what} whose header says ${title}, so it has no accessible name until hydration`);
  }
  assert.match(html, /<h3 id="[^"]+" class="sd-dialog-title">Level three<\/h3>/, "a DialogHeader with as=\"h3\" did not render an h3 title on the server");
  assert.match(html, /<span id="[^"]+" class="sd-dialog-title">Plain title<\/span>/, "a DialogHeader with as=\"span\" did not render a span title on the server");
  // Every dialog carries an id, which is how the dialog is found as it mounts.
  const dialogs = html.match(/<dialog [^>]*>/g) ?? [];
  assert.ok(dialogs.length > 0 && dialogs.every((tag) => /^<dialog id="[^"]+"/.test(tag)), "a dialog rendered on the server without an id");
  const plain = html.replace(/<dialog id="(?!own")[^"]*"/g, "<dialog");
  assert.ok(plain.includes('<dialog aria-label="Quick note" class="sd-dialog"><div class="sd-dialog-body">bare</div></dialog>'), "a dialog named by aria-label has an aria-labelledby on the server");
  assert.ok(plain.includes('<dialog aria-label="Quick note" class="sd-dialog"></dialog>'), "a closed dialog that unmounts on close is not empty");
  assert.ok(plain.includes('<dialog aria-label="Label wins" class="sd-dialog"><header'), "an aria-label wins over the header's aria-labelledby on the server");
  assert.ok(plain.includes('<dialog class="sd-dialog"></dialog>'), "a closed dialog that unmounts its header still has an aria-labelledby or children");
  assert.ok(plain.includes('<dialog aria-label="Static" class="sd-dialog" data-sd-static=""'), "a static dialog lost data-sd-static");
  assert.ok(plain.includes('<dialog aria-label="Both off" class="sd-dialog" data-sd-static=""'), "a dialog with Escape and the backdrop both off lacks data-sd-static");
  assert.ok(plain.includes('<dialog aria-label="Escape kept" class="sd-dialog" data-sd-static="backdrop"'), "a static dialog that keeps Escape is not marked as switching off the backdrop only");
  assert.ok(plain.includes('<dialog aria-label="Escape off" class="sd-dialog" data-sd-static="escape"'), "a dialog with only Escape off is not marked data-sd-static=\"escape\"");
  assert.ok(plain.includes('<dialog aria-label="Backdrop off" class="sd-dialog" data-sd-static="backdrop"'), "a dialog with only the backdrop off is not marked data-sd-static=\"backdrop\"");
  assert.ok(plain.includes('<dialog aria-label="Undefined id" class="sd-dialog"></dialog>'), "an explicit id={undefined} did not fall back to the generated id");
  assert.ok(!/closeonescape|closeonbackdrop/i.test(html), "closeOnEscape or closeOnBackdrop reached the DOM");
  assert.ok(!html.includes("Unmounted header"), "a closed dialog that unmounts on close rendered its header");
  assert.ok(!html.includes('<span class="sd-check-desc"></span>'), "a description that draws nothing (an empty array or fragment) rendered an empty description span");
  assert.ok(html.includes('<code class="sd-confirm-phrase">prod-cluster</code>') && !html.includes("data-sd-confirm"), "ConfirmInput lost its phrase or rendered a data-sd-confirm attribute");
  assert.ok(!html.includes("sd-tooltip"), "a closed tooltip rendered on the server");
  assert.ok(!html.includes("sd-hovercard"), "an open hover card rendered on the server");
  const names = Object.keys(all).filter((name) => /^[A-Z]/.test(name));
  const missed = names.filter((name) => !used.has(name));
  assert.deepEqual(missed, [], `Add ${missed.map((name) => `h(sd.${name}, …)`).join(", ")} to the checkReactSsr tree in scripts/check-react.mjs`);
  checkReactLabels();
  return names.length;
}

export async function checkReact(page, base) {
  const errors = [];
  let passed = 0;
  const expect = (ok, message) => (ok ? passed++ : errors.push(message));
  const browserErrors = [];
  page.on("console", (m) => m.type() === "error" && browserErrors.push(m.text()));
  page.on("pageerror", (e) => browserErrors.push(e.message));
  const until = (fn, arg, timeout = 2000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  const active = () => page.evaluate(() => document.activeElement?.textContent ?? "");
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}react.html`);
  await page.waitForSelector("#react-buttons");
  expect(await page.evaluate(() => !document.documentElement.hasAttribute("data-sd-scrollbars")), "the page ran init(), so the bindings were not tested alone");

  /* ---- Fields ---- */
  const name = page.locator("#react-forms input").first();
  const err = () => page.locator("#react-forms .sd-field-error");
  expect(await err().count() === 1 && await name.getAttribute("aria-invalid") === "true", "an empty required name shows its error and aria-invalid");
  expect(await name.evaluate((el) => document.getElementById(el.getAttribute("aria-describedby"))?.className) === "sd-field-error", "aria-describedby points at the error");
  await page.locator("#react-forms label.sd-field-label", { hasText: /^Name/ }).click();
  expect(await name.evaluate((el) => document.activeElement === el), "clicking the label focuses the control");
  await name.fill("Jane");
  expect(await err().count() === 0 && await name.getAttribute("aria-invalid") === null, "typing a name clears the error and aria-invalid");
  expect(await name.evaluate((el) => document.getElementById(el.getAttribute("aria-describedby"))?.className) === "sd-field-hint", "aria-describedby falls back to the hint");
  const sw = page.locator('#react-forms input[role="switch"]').first();
  await sw.check();
  expect(await page.locator("#react-forms .sd-check-desc", { hasText: /^On$/ }).count() === 1, "the switch's state reached React");

  /* ---- Table ---- */
  const firstTeam = () => page.locator("#react-table tbody tr:first-child td:first-child").textContent();
  const items = page.locator("#react-table th", { hasText: "Items" });
  expect(await page.locator("#react-table th", { hasText: "Team" }).getAttribute("aria-sort") === "ascending" && await firstTeam() === "Design", "the table starts sorted by team");
  await items.click();
  expect(await items.getAttribute("aria-sort") === "ascending" && await firstTeam() === "Sales", "a header click sorts ascending");
  await items.focus();
  await page.keyboard.press("Enter");
  expect(await items.getAttribute("aria-sort") === "descending" && await firstTeam() === "Design", "Enter on a header sorts descending");
  await page.locator("#react-table tbody tr", { hasText: "Platform" }).click();
  expect(await page.locator("#react-table tr[aria-selected='true']").textContent().then((t) => t.includes("Platform")), "a row click selects the row");

  /* ---- Dialog ---- */
  const dialogOf = (text) => page.locator("dialog", { hasText: text });
  const isOpen = (locator) => locator.evaluate((d) => d.open);
  const closed = (locator) => locator.evaluate((d) => new Promise((resolve) => { const t = setInterval(() => { if (!d.open) { clearInterval(t); resolve(true); } }, 20); setTimeout(() => { clearInterval(t); resolve(false); }, 2000); }));
  const opener = (label) => page.locator("#react-dialog").getByRole("button", { name: label, exact: true });
  const main = dialogOf("Request changes on ACME-421?");
  // Opened from the keyboard: WebKit does not focus a button on click, so only a focused opener can get focus back.
  await opener("Dialog").focus();
  await page.keyboard.press("Enter");
  expect(await until(() => document.querySelector("dialog[open]"), null), "the Dialog button opens the dialog");
  expect(await main.evaluate((d) => d.contains(document.activeElement)), "focus moves into the dialog");
  expect(await main.evaluate((d) => d.matches(":modal")), "the dialog is modal");
  let escaped = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    escaped.push(await main.evaluate((d) => (document.activeElement === document.body || d.contains(document.activeElement) ? "" : document.activeElement.outerHTML.slice(0, 60))));
  }
  expect(escaped.every((where) => !where), `Tab left the dialog: ${escaped.filter(Boolean).join(" | ")}`);
  await page.keyboard.press("Escape");
  expect(await closed(main), "Escape closes the dialog");
  expect(await until(() => document.activeElement?.textContent === "Dialog", null), "closing returns focus to the button that opened it");
  await opener("Dialog").click();
  expect(await until(() => document.querySelector("dialog[open]"), null), "the dialog reopens after Escape, so React saw it close");
  await page.mouse.click(4, 4);
  expect(await closed(main), "a click on the backdrop closes the dialog");
  await opener("Dialog").click();
  await until(() => document.querySelector("dialog[open]"), null);
  await main.getByRole("button", { name: "Request changes" }).click();
  expect(await closed(main) && await page.locator("[data-result]").textContent() === "result: sent", "a button in the dialog closes it through React state");
  await opener("Uncontrolled dialog").click();
  const loose = dialogOf("Discard draft?");
  expect(await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.textContent.includes("Discard")), null), "a trigger opens an uncontrolled dialog");
  await loose.getByRole("button", { name: "Keep" }).click();
  expect(await closed(loose), "DialogClose closes an uncontrolled dialog");
  await opener("Uncontrolled dialog").click();
  expect(await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.textContent.includes("Discard")), null), "an uncontrolled dialog opens again");
  await page.keyboard.press("Escape");
  await closed(loose);
  const fixed = dialogOf("Escape and the backdrop leave it open.");
  await opener("Static dialog").click();
  await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.textContent.includes("Static")), null);
  await page.keyboard.press("Escape");
  await pause(200);
  await page.mouse.click(4, 4);
  await pause(200);
  expect(await isOpen(fixed), "a static dialog ignores Escape and the backdrop");
  await fixed.getByRole("button", { name: "Done" }).click();
  expect(await closed(fixed), "a static dialog still closes from its own button");
  const guarded = dialogOf("Closing is refused until you discard them.");
  await opener("Guarded dialog").click();
  await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.textContent.includes("refused")), null);
  await page.keyboard.press("Escape");
  expect(await until(() => document.querySelector("[data-blocked]").textContent === "blocked: 1", null), "the parent hears Escape on a guarded dialog");
  expect(await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.textContent.includes("refused")), null), "a parent that refuses a close gets the dialog reopened");
  await page.keyboard.press("Escape");
  expect(await until(() => document.querySelector("[data-blocked]").textContent === "blocked: 2", null) && await isOpen(guarded), "the dialog stays reopenable after a refused close");
  await guarded.getByRole("button", { name: "Discard changes" }).click();
  expect(await closed(guarded), "the parent can still close it");
  const sheet = dialogOf("These settings apply to this item only.");
  await opener("Sheet").click();
  await until(() => [...document.querySelectorAll("dialog")].some((d) => d.open && d.classList.contains("sd-sheet")), null);
  const pinned = await until(() => { const r = document.querySelector("dialog.sd-sheet[open]")?.getBoundingClientRect(); return r && Math.abs(r.right - innerWidth) <= 1 && r.height >= innerHeight - 1; }, null);
  expect(pinned, `the sheet is pinned to the right edge, got ${JSON.stringify(await sheet.boundingBox())}`);
  await page.keyboard.press("Escape");
  expect(await closed(sheet), "Escape closes the sheet");

  /* ---- Menu and popover ---- */
  const trigger = page.locator("#react-menu").getByRole("button", { name: "Save for later" });
  const menu = page.locator("#react-menu [role=menu]");
  const menuOpen = () => page.evaluate(() => document.querySelector("#react-menu [role=menu]").parentElement.matches(":popover-open"));
  const shown = (on) => until((on) => [...document.querySelectorAll("#react-menu button")].find((b) => b.getAttribute("aria-haspopup") === "menu")?.getAttribute("aria-expanded") === String(on) && document.querySelector("#react-menu [role=menu]").parentElement.matches(":popover-open") === on, on);
  const gone = () => shown(false);
  await trigger.click();
  expect(await shown(true), "the trigger opens the menu");
  expect(await trigger.getAttribute("aria-expanded") === "true" && await trigger.getAttribute("aria-haspopup") === "menu", "the trigger reports the open menu");
  expect((await active()).startsWith("Later today"), `the first item has focus on open, got ${await active()}`);
  const place = await page.evaluate(() => {
    const pop = document.querySelector("#react-menu [role=menu]").parentElement.getBoundingClientRect();
    const trig = [...document.querySelectorAll("#react-menu button")].find((b) => b.textContent === "Save for later").getBoundingClientRect();
    return { below: Math.round(pop.top - trig.bottom), above: Math.round(trig.top - pop.bottom), dx: Math.round(pop.left - trig.left) };
  });
  // The trigger may sit near the bottom of the viewport, where the menu flips above it.
  expect((place.below >= 0 && place.below <= 12 || place.above >= 0 && place.above <= 12) && Math.abs(place.dx) <= 2, `the menu sits next to its trigger, got ${JSON.stringify(place)}`);
  const key = async (name, want, why) => {
    await page.keyboard.press(name);
    const got = await active();
    expect(got.startsWith(want), `${why}: wanted ${want}, got ${got}`);
  };
  await key("ArrowDown", "Tomorrow", "ArrowDown moves one item");
  await key("ArrowDown", "Monday", "ArrowDown moves one item again");
  await key("ArrowDown", "Delete", "ArrowDown skips the disabled item");
  await key("ArrowDown", "Later today", "ArrowDown wraps to the first item");
  await key("ArrowUp", "Delete", "ArrowUp wraps to the last item");
  await key("Home", "Later today", "Home jumps to the first item");
  await key("End", "Delete", "End jumps to the last item");
  await key("m", "Monday", "typing jumps to an item by its first letter");
  await pause(700);
  await key("t", "Tomorrow", "typing again after a pause starts over");
  await page.keyboard.press("Enter");
  expect(await gone(), "Enter on an item closes the menu");
  expect(await page.locator("[data-picked]").textContent() === "picked: tomorrow", "the chosen item reached onSelect");
  expect(await trigger.evaluate((b) => document.activeElement === b) && await trigger.getAttribute("aria-expanded") === "false", "choosing an item returns focus to the trigger");
  await trigger.click();
  await shown(true);
  await page.keyboard.press("Escape");
  expect(await gone() && await trigger.getAttribute("aria-expanded") === "false", "Escape closes the menu and the trigger follows");
  await trigger.click();
  await shown(true);
  await trigger.click();
  await gone();
  await pause(250);
  expect(!(await menuOpen()), "a click on the open trigger closes the menu and it stays closed");
  await trigger.click();
  await shown(true);
  await page.locator("#react-menu h2").click();
  expect(await gone() && await trigger.getAttribute("aria-expanded") === "false", "a click outside closes the menu");
  await trigger.click();
  await shown(true);
  await menu.getByRole("menuitem", { name: /Custom/ }).click({ force: true });
  expect(await menuOpen(), "a disabled item does not close the menu");
  await page.keyboard.press("Escape");
  await gone();
  const why = page.locator("#react-menu").getByRole("button", { name: "Why flagged" });
  await why.click();
  expect(await until(() => document.querySelector("#react-menu").textContent.includes("popover: open"), null), "React sees a popover open");
  await page.keyboard.press("Escape");
  expect(await until(() => document.querySelector("#react-menu").textContent.includes("popover: closed"), null), "React sees Escape close the popover");

  /* ---- Tabs ---- */
  const tab = (label) => page.locator("#react-tabs").getByRole("tab", { name: label });
  const selectedTab = () => page.locator("#react-tabs [data-tab]").textContent();
  const visiblePanels = () => page.locator("#react-tabs [role=tabpanel]:not([hidden])").count();
  expect(await tab("Overview").getAttribute("aria-selected") === "true" && await visiblePanels() === 1, "the first tab starts selected with one panel shown");
  await tab("Checks").click();
  expect(await selectedTab() === "selected: checks" && await tab("Checks").getAttribute("tabindex") === "0" && await tab("Overview").getAttribute("tabindex") === "-1", "a click selects a tab and moves the tab stop");
  await tab("Overview").click();
  await tab("Overview").focus();
  const arrow = async (name, want) => {
    await page.keyboard.press(name);
    const state = await page.evaluate(() => ({ focused: document.activeElement.textContent, picked: document.querySelector("#react-tabs [data-tab]").textContent, panel: document.querySelector("#react-tabs [role=tabpanel]:not([hidden])")?.getAttribute("aria-labelledby") === document.activeElement.id }));
    expect(state.focused === want && state.picked === `selected: ${want.toLowerCase()}` && state.panel, `${name} should focus and select ${want}, got ${JSON.stringify(state)}`);
  };
  await arrow("ArrowRight", "Checks");
  await arrow("ArrowRight", "Activity");
  await arrow("ArrowRight", "Overview");
  await arrow("ArrowLeft", "Activity");
  await arrow("Home", "Overview");
  await arrow("End", "Activity");
  expect(await tab("Archived").isDisabled() && await visiblePanels() === 1, "a disabled tab is skipped and one panel stays shown");

  /* ---- Tooltip ---- */
  const tipTarget = page.locator("#react-tooltip").getByRole("button", { name: "Hover or focus me" });
  const tip = page.locator("body > [role=tooltip]");
  await hoverCentered(tipTarget);
  expect(await until(() => document.querySelector("body > [role=tooltip]")?.textContent === "Approve (a)", null), "hover shows the tooltip");
  const tipState = await page.evaluate(() => {
    const t = document.querySelector("body > [role=tooltip]");
    const b = [...document.querySelectorAll("#react-tooltip button")].find((el) => el.textContent === "Hover or focus me");
    return { described: b.getAttribute("aria-describedby") === t.id, above: t.getBoundingClientRect().bottom <= b.getBoundingClientRect().top };
  });
  expect(tipState.described && tipState.above, `the tooltip describes its target and sits above it, got ${JSON.stringify(tipState)}`);
  await page.mouse.move(2, 2);
  expect(await until(() => !document.querySelector("body > [role=tooltip]"), null), "leaving hides the tooltip");
  await tipTarget.focus();
  expect(await tip.count() === 1, "keyboard focus shows the tooltip");
  await page.keyboard.press("Escape");
  expect(await until(() => !document.querySelector("body > [role=tooltip]"), null), "Escape hides the tooltip");

  /* ---- Toast ---- */
  const toastButton = (label) => page.locator("#react-toast").getByRole("button", { name: label, exact: true });
  const toasts = (text) => page.locator(".sd-toaster[role=status] .sd-toast", { hasText: text });
  await toastButton("Toast: success").click();
  expect(await toasts("Approved ACME-421").count() === 1 && await toasts("Approved").getAttribute("data-tone") === "success", "a toast appears in the live region with its tone");
  await page.evaluate(() => {
    window.__leaving = [];
    new MutationObserver((records) => records.forEach((r) => r.target.dataset.leaving !== undefined && window.__leaving.push(r.target.textContent))).observe(document.querySelector(".sd-toaster"), { subtree: true, attributes: true, attributeFilter: ["data-leaving"] });
  });
  await toastButton("Quick toast").click();
  // A busy runner can spend the toast's 300 ms between the click and the
  // hover landing; the toast is already leaving then, never sits still, and
  // the hover times out (seen once in a WebKit sweep). The pair re-runs when
  // the hover fails: the pointer goes away so the leftover toast can leave,
  // and a fresh click races a fresh 300 ms. A toast that hover can never
  // reach still fails the hold check below.
  let held = false;
  for (let attempt = 0; attempt < 3 && !held; attempt++) {
    try {
      await toastButton("Quick toast").click();
      await toasts("Quick").hover({ timeout: 5000 });
      held = true;
    } catch {
      await page.mouse.move(2, 2);
      await until(() => ![...document.querySelectorAll(".sd-toast")].some((t) => t.textContent === "Quick"), null, 3000);
    }
  }
  await pause(1600);
  expect(await toasts("Quick").count() === 1, "hovering a toast holds it past its timeout");
  await page.mouse.move(2, 2);
  expect(await until(() => ![...document.querySelectorAll(".sd-toast")].some((t) => t.textContent === "Quick"), null, 3000), "a toast leaves after its timeout once the pointer is gone");
  expect(await page.evaluate(() => window.__leaving.includes("Quick")), "a toast fades with data-leaving before it is removed");
  await toastButton("Toast with undo").click();
  await pause(600);
  expect(await toasts("Archived").count() === 1, "a toast with timeout 0 stays");
  await toasts("Archived").getByRole("button", { name: "Undo" }).click();
  await page.mouse.move(2, 2);
  expect(await until(() => ![...document.querySelectorAll(".sd-toast")].some((t) => t.textContent.startsWith("Archived")), null) && await toasts("Restored").count() === 1, "a toast action runs and dismisses its toast");
  expect(await until(() => !document.querySelector(".sd-toast"), null, 6000), "every toast is removed in the end");

  /* ---- App shell ---- */
  await page.goto(base + "react-shell.html");
  await page.waitForSelector("#shell");
  expect(await page.evaluate(() => !document.documentElement.hasAttribute("data-sd-scrollbars")), "the shell page ran init()");
  const shell = () => page.evaluate(() => ({
    ...document.getElementById("shell").dataset,
    inert: document.getElementById("main").inert,
    section: document.querySelector("#shell-rail [aria-current='true']")?.textContent,
    panels: [...document.querySelectorAll(".sd-sidebar-panel")].filter((p) => !p.hidden).map((p) => p.dataset.section).join(),
  }));
  const rail = (label) => page.locator("#shell-rail").getByText(label, { exact: true });
  const isState = async (want, why) => {
    const got = await shell();
    expect(Object.entries(want).every(([k, v]) => got[k] === v), `${why}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
  };
  await isState({ sidebar: undefined, aside: undefined, section: "Projects", panels: "projects" }, "the shell starts pinned on Projects");
  await rail("History").click();
  await isState({ section: "History", panels: "history", peek: undefined }, "a rail item shows its sidebar panel");
  await rail("Projects").click();
  const collapse = page.locator("#shell-sidebar [data-section=projects] button[aria-expanded]");
  await collapse.click();
  await isState({ sidebar: "collapsed" }, "the collapse button collapses the sidebar");
  expect(await page.locator("#shell button.sd-shell-pin").getAttribute("aria-label") === "Pin sidebar open" && await page.locator("#shell button.sd-shell-pin").getAttribute("aria-expanded") === "false", "the pin button says the sidebar is collapsed");
  await rail("Settings").click();
  await isState({ sidebar: "collapsed", peek: "", panels: "settings" }, "a rail item peeks the collapsed sidebar over the page");
  await page.keyboard.press("Escape");
  await isState({ sidebar: "collapsed", peek: undefined }, "Escape closes the peek");
  await rail("Settings").click();
  await page.locator("#shell-sidebar [data-section=settings]").getByText("General", { exact: true }).click();
  await isState({ peek: undefined, sidebar: "collapsed" }, "choosing a link closes the peek");
  await page.locator("#shell button.sd-shell-pin").click();
  await isState({ sidebar: undefined, peek: undefined }, "the pin button pins the sidebar again");
  expect(await page.locator("#shell-sidebar [data-section=settings] a[aria-current=page]").textContent() === "General", "the chosen link is the current page");
  const group = page.locator("#shell-sidebar [data-section=settings] details").first();
  await group.locator("summary").click();
  expect(await group.evaluate((d) => !d.open), "a sidebar group closes from its summary");
  await group.locator("summary").click();
  expect(await group.evaluate((d) => d.open), "a sidebar group opens again");
  await rail("History").click();
  const locked = page.locator("#shell-sidebar details[data-pinned]");
  await locked.locator("summary").click();
  expect(await until(() => document.querySelector("details[data-pinned]").open, null) && await locked.evaluate((d) => d.open), "a controlled sidebar group whose parent refuses the toggle stays open");
  await rail("Settings").click();

  const details = page.locator("#shell").getByRole("button", { name: "Details", exact: true });
  await details.click();
  await isState({ aside: "open" }, "the Details button opens the right panel");
  expect(await details.getAttribute("aria-expanded") === "true", "the Details button reports it open");
  await page.keyboard.press("Escape");
  await isState({ aside: "open" }, "Escape leaves a docked right panel open");
  await page.locator("#detail-panel").getByRole("button", { name: "Close details" }).click();
  await isState({ aside: undefined }, "the close button closes the right panel");

  await page.setViewportSize({ width: 1024, height: 800 });
  await details.click();
  await isState({ aside: "open" }, "the right panel opens at 1024px");
  await page.keyboard.press("Escape");
  await isState({ aside: undefined }, "Escape closes a right panel that floats over the page");

  await page.setViewportSize({ width: 375, height: 800 });
  const burger = page.locator("#shell").getByRole("button", { name: "Open navigation" });
  await burger.click();
  await isState({ drawer: "", inert: true }, "the menu button opens the drawer and makes the page inert");
  expect(await until(() => document.activeElement?.closest(".sd-rail-item") !== null, null), "focus moves to the current rail item in the drawer");
  await page.keyboard.press("Escape");
  await isState({ drawer: undefined, inert: false }, "Escape closes the drawer and the page is live again");
  await burger.click();
  await page.locator("#shell-sidebar [data-section=settings]").getByText("Members", { exact: true }).click();
  await isState({ drawer: undefined, inert: false }, "choosing a link closes the drawer");
  await burger.click();
  await page.locator(".sd-shell-scrim").click({ position: { x: 360, y: 400 } });
  await isState({ drawer: undefined }, "a click on the scrim closes the drawer");
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.locator("#shell").getByRole("button", { name: "Account" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  expect(await page.locator(".sd-toaster .sd-toast", { hasText: "Signed out" }).count() === 1, "a menu item in the header runs its action");

  expect(browserErrors.length === 0, `console errors: ${browserErrors.join(" | ")}`);
  return { errors, passed };
}

/** The other React suites, each on a page of its own: check.mjs runs them side by side. */
export const reactSuites = { editor: checkReactEditor, gaps: checkReactGaps, app: checkReactApp, overlays: checkReactOverlays };
