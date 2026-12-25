/**
 * The showcase page registry. Plain ESM with no DOM, so the browser, the vite
 * config and the Node scripts all read the same list. Every page list in the
 * repo derives from this file.
 *
 * Library pages hold the demo blocks, one component type per page. Example
 * pages are mock apps built only from library parts. Both are filed the way
 * the rail and sidebar show them: section, then group, then page.
 */

import { atlasLabels } from "../src/js/atlas-labels.js";
import { MOVED } from "./moved.js";

/** The overview: the hero and a card for every other page. */
export const HOME = { file: "index.html", title: "Library", summary: "Every page of the library and every example app." };

const group = (title, pages) => ({ title, pages });

/**
 * The library's rail sections, in order. Each section's sidebar files its
 * pages under text groups. `label` is the short rail name and `icon` the
 * `#i-<icon>` symbol in layout-plugin.js. A page's file is `lib-<id>.html`;
 * it loads `pages/<id>.js` when that file exists. `find` adds words a reader
 * would type for the page that no title, block or class on it spells (the
 * Ctrl K palette searches them). A page's doc sections (When to use, API
 * reference, and the rest) live in page-docs/<id>.js, which only the build
 * reads.
 */
const library = [
  {
    id: "foundations", title: "Foundations", label: "Basics", icon: "tokens",
    groups: [
      group("Design", [
        { id: "rules", title: "Rules", summary: "The hard rules and the principles every component follows." },
        { id: "color", title: "Color", summary: "Semantic roles, signals, greys, and themes, read live from the current theme." },
        { id: "type", title: "Type", summary: "The type scale, tracking, weights, fonts, and text styles." },
        { id: "layout", title: "Layout", summary: "Compare motion timings and entrance animations. Choose spacing, page widths and responsive layouts." },
        { id: "regions", title: "Regions", summary: "Titled sections that set content apart with space instead of boxes.", find: "section group space whitespace" },
        { id: "icons", title: "Icons", summary: "Square-stroke icons sized to the text beside them, and the icon set." },
      ]),
      group("Plain HTML", [
        { id: "elements", title: "Elements", summary: "Plain HTML with no classes: headings, text, lists, tables, and form controls." },
      ]),
    ],
  },
  {
    id: "components", title: "Components", label: "Components", icon: "inputs",
    groups: [
      group("Forms", [
        { id: "buttons", title: "Buttons", summary: "Primary, ghost, and link buttons in every size, with icons and states." },
        { id: "fields", title: "Fields", summary: "Labels, hints, inputs, selects, switches, and a dropzone." },
        { id: "input-hint", title: "Input hints", summary: "A notice under a field when a paste carried spaces, tabs or hidden characters, with a Clean button.", find: "whitespace paste trim zero-width" },
        { id: "choices", title: "Choices", summary: "Option cards and segmented controls, wrapped in narrow containers." },
        { id: "pickers", title: "Combobox and tags", summary: "Combobox, tags, number input, and steps." },
      ]),
      group("Navigation", [
        { id: "nav-bars", title: "Bars and tabs", summary: "Top bar, side navigation, tabs, pagination and the bottom status bar in cells.", find: "bottom statusbar status bar cells footer queue activity control plane" },
        { id: "menus", title: "Menus", summary: "Dropdown lists and popovers anchored to their trigger, with keyboard focus." },
        { id: "overlays", title: "Overlays", summary: "Dialogs, sheets, and drawers opened with an attribute.", find: "tooltip" },
        { id: "confirm", title: "Typed confirmation", summary: "A dialog that keeps its action disabled until the person types a phrase.", find: "delete destructive type to confirm" },
        { id: "hovercard", title: "Hover card", summary: "A small card with a person's profile that opens beside what it describes.", find: "profile popover preview" },
        { id: "command", title: "Command palette", summary: "A command palette and keyboard shortcuts." },
        { id: "tree", title: "Tree", summary: "Nested items with one tab stop, a chevron per branch, row actions, and drop targets.", find: "outline binder file tree folders nested hierarchy" },
      ]),
      group("Status", [
        { id: "badges", title: "Badges", summary: "Markers, badges, chips, and pills, each taking a tone." },
        { id: "avatars", title: "Avatars", summary: "Square pictures and initials in every size, with presence, status, and counts." },
        { id: "feedback", title: "Feedback", summary: "Callouts, notes, progress, skeletons, checks, empty states, and toasts." },
        { id: "level", title: "Level meter", summary: "A live level from one custom property." },
        { id: "arcs", title: "Arc rings", summary: "Concentric rings that show what running work is doing and morph between states." },
        { id: "decor", title: "Row decorators", summary: "Animated particles that mark the selected row, passing behind its text, around it or in front of it.", find: "selected current row snow rain embers confetti sparkles particles animation" },
        { id: "decor-voice", title: "Voice waveforms", summary: "A level history that scrolls across a row, in ten versions, with one active talker across a group of rows.", find: "voice call microphone audio level waveform speaking talker meter" },
      ]),
      group("Data", [
        { id: "stats", title: "Stats and tables", summary: "Stats, numbers, tables, and key-value lists." },
        { id: "snippet", title: "Snippet", summary: "One copyable line for a command, SHA, URL or token.", find: "copy command code line" },
        { id: "json", title: "JSON viewer", summary: "A collapsible tree of any JSON value, with long strings wrapped.", find: "tree payload object" },
        { id: "rows", title: "Rows", summary: "Lists of work that show an outcome and expand for detail." },
        { id: "living-tables", title: "Living tables", summary: "Tables whose rows arrive, change, and leave while you read them." },
        { id: "charts", title: "Charts", summary: "Live time series, chart types, square CSS charts, sparklines, and diffs." },
        { id: "weighted", title: "Weighted bar", summary: "A bar whose segments are sized by their weight, such as words drafted against a goal.", find: "progress proportion segments" },
        { id: "token-strip", title: "Token strip", summary: "A line of text cut into the tokens a language model reads, with each token's number and the one not written yet.", find: "llm tokenizer tokens prompt completion pieces" },
        { id: "timeline", title: "Timeline", summary: "Ranges over one time axis." },
        { id: "reltime", title: "Relative time", summary: "A time that reads as how long ago it was and keeps itself current.", find: "ago date format" },
        { id: "schedule", title: "Schedule", summary: "An hour roster of status blocks in mono or spectrum." },
        { id: "flow", title: "Flow", summary: "A pipeline of stages and jobs on a dot grid, in mono or spectrum." },
        { id: "heatgrid", title: "Heat grid", summary: "One square per item, by rows and columns or as lanes of slots that show load against a limit.", find: "lanes slots capacity agents crowd" },
        { id: "hosts", title: "Hosts and breakouts", summary: "Machine tiles with live state, the breakout that opens under one, meter rows, a change log, a rule matrix, a status bar in cells, and a preview card.", find: "fleet machine tile status bar preview decision log" },
        { id: "checklist", title: "Checklist", summary: "A list of steps with a state each, in mono or spectrum.", find: "steps todo progress" },
        { id: "machine", title: "Machine", summary: "A live state machine from one JSON spec: stations, wires, and tokens that travel, wait, fold, and land." },
        { id: "net", title: "Network of weights", summary: "Layers of units joined by a line for every weight, with a pass that lights the layers in turn.", find: "neural network model weights parameters layers nodes edges diagram" },
        { id: "pinmap", title: "Pin map", summary: "Select, move and resize points and regions on a responsive image.", find: "hotspots annotations diagram floorplan hardware" },
        { id: "globe", title: "Globe", summary: "A globe of points and routes you can turn, zoom, and select from." },
        { id: "atlas", title: "Atlas", summary: "Explore an ordered text, search its passages and follow weighted links.", find: "corpus bible graph explorer text map relationships cross references sweep" },
      ]),
      group("Atlas views", Object.entries(atlasLabels).map(([id, label]) => ({
        id: "atlas-" + id, title: label, atlasView: id, script: "pages/atlas-specimen.js",
        summary: "Brindle Cross in the " + label.toLowerCase() + " view.",
      }))),
    ],
  },
  {
    id: "patterns", title: "Patterns", label: "Patterns", icon: "shell",
    groups: [
      group("Conversation", [
        { id: "messages", title: "Messages", summary: "Author names, role edges, replies, selection, and narrow columns." },
        { id: "spoilers", title: "Spoilers", summary: "Message text hidden until the reader chooses to show it.", find: "hide reveal" },
        { id: "threads", title: "Threads", summary: "A reply chip under a message and the panel that opens beside it.", find: "replies chip panel" },
        { id: "feed", title: "Feed", summary: "A message feed with day breaks and a jump back to the present." },
        { id: "catchup", title: "Catch-up card", summary: "A summary of what happened while the reader was away.", find: "unread digest summary" },
        { id: "composer", title: "Composer", summary: "The composer, its add menu, slash commands, and voice recording." },
        { id: "emoji-picker", title: "Emoji picker", summary: "A grid of emoji to insert into a message, and a group's own emoji.", find: "reactions custom emoji" },
        { id: "people", title: "People", summary: "Conversation items, presence, counts, and the roster." },
        { id: "activity", title: "Activity inbox", summary: "A list of things that need you, with row actions and saved reminders.", find: "inbox notifications mentions saved" },
        { id: "attachments", title: "Banners and files", summary: "Banners, file previews, and image attachments inside a conversation." },
        { id: "voice", title: "Voice notes", summary: "A recorded message with a waveform and playback controls.", find: "audio waveform recording" },
        { id: "content-warning", title: "Content warnings", summary: "A message hidden behind a short label until it is opened.", find: "cw sensitive spoiler" },
        { id: "polls", title: "Polls and decisions", summary: "A question with options, votes and a result.", find: "vote poll decision" },
        { id: "event-card", title: "Event card", summary: "A date, place and attendance for something planned in a conversation.", find: "calendar rsvp invite" },
        { id: "tasklist", title: "Task list", summary: "Tasks inside a message that people can tick off.", find: "todo checklist" },
        { id: "ack", title: "Acknowledge bar", summary: "A \"Got it\" row under an announcement that shows who has read it.", find: "read receipt announce" },
        { id: "link-cards", title: "Link cards", summary: "A preview of a linked page with its title, text and image.", find: "unfurl preview url" },
      ]),
      group("App shell", [
        { id: "window", title: "Window and bars", summary: "The full shell, the desktop title bar, and the header bar." },
        { id: "rail", title: "Rail", summary: "A compact rail of places with tiles, unread marks, and counts." },
        { id: "welcome", title: "Group welcome", summary: "The first screen of a group: its name, member count and what to do next.", find: "onboarding invite group" },
        { id: "sidebar", title: "Sidebar", summary: "Section heads and a panel beside the content that you can resize." },
        { id: "studio", title: "Studio workspace", summary: "A full-bleed canvas studio with phase tabs, a side preview pane, a contextual control dock, and color swatches.", find: "canvas workbench dock swatch color picker preview stage" },
      ]),
      group("Editor", [
        { id: "toolbar", title: "Toolbar", summary: "A row of toggle and action buttons for a document surface, with one tab stop.", find: "formatting bold italic ribbon" },
        { id: "manuscript", title: "Manuscript", summary: "The writing surface: one page at a reading measure, in the interface, reading or mono face.", find: "document page prose reading literata status bar" },
        { id: "marks", title: "Marks and gutters", summary: "Inline marks for comments, suggestions, mentions and matches, and markers in the margin.", find: "comment suggestion track changes highlight mention spellcheck" },
      ]),
      group("Presenting", [
        { id: "devices", title: "Device frames", summary: "Show an app on a phone, tablet, laptop or browser, separately or together.", find: "outline screenshot mockup preview spread mobile video portrait landscape" },
        { id: "deck", title: "Slide deck", summary: "Slides that fill the deck one at a time, moved by the keys, a swipe, a button or a link.", find: "slideshow presentation slides carousel keynote talk" },
      ]),
      group("Effects", [
        { id: "rain", title: "Rain", summary: "The digital rain backdrop, and a job that speeds it up." },
        { id: "space", title: "Space", summary: "A black SVG sky with catalog stars, dust and distant galaxies.", find: "background star map sky parallax stars astronomy" },
        { id: "ornaments", title: "Ornaments", summary: "Corner ornaments, border glow, art ornaments, and edge dust." },
        { id: "glow", title: "Edge glow", summary: "A part's edge lit in a signal color or your own, with the light following the pointer, keys, loading and progress.", find: "border glow neon light halo outline highlight" },
        { id: "particles", title: "Particle lines", summary: "Light up a button edge, arc, SVG, word or silhouette on hover and during loading.", find: "trail scatter wave animated sparks focus busy progress line glow halo particle playground text silhouette" },
        { id: "cutout", title: "Cutout", summary: "A part's corner cut away around its check, count, status or avatar, with a gap that follows the mark.", find: "notch cut corner clip-path badge presence check inverted radius" },
        { id: "surfaces", title: "Hover and scrollbars", summary: "Compare hover and keyboard focus, adjust a progress label and try auto-hiding scrollbars." },
        { id: "art", title: "Art", summary: "Edit ghosts, characters and custom artwork by ID. Try reactions and build scenes.", find: "living ghost editor customize deterministic identicon avatar emoji robot mascot face feet persona color motion" },
        { id: "ascii", title: "ASCII", summary: "Animated art drawn in greys, still until the work behind it is running." },
        { id: "broadcast", title: "Stream overlays", summary: "Scenes, alerts, latest-event labels, a webcam frame, a goal and credits for OBS browser sources.", find: "twitch obs broadcast scene live alert webcam" },
      ]),
    ],
  },
  {
    id: "game", title: "Game", label: "Game", icon: "game",
    groups: [
      group("Rules", [
        { id: "game-rules", title: "Game rules", summary: "The rule changes for living HUDs, each shown live beside the Signal rule it adapts.", find: "hud rules plate text edge motion scale glow kinds" },
      ]),
      group("Living HUD", [
        { id: "game-ground", title: "Health on the ground", summary: "A living pool that shows health, damage, shield and charges.", find: "living ground health pool fluid webgl2 floor texture shader shield charges" },
        { id: "game-abilities", title: "Abilities", summary: "Drops that burst when you use them and fill again until they are ready.", find: "ability cooldown hotbar skill drop liquid ready ultimate living" },
        { id: "game-enemy", title: "Enemy health", summary: "A burning rock that loses a piece with every hit and goes out when the enemy dies.", find: "enemy boss health fire rock target damage hit living" },
        { id: "game-attacks", title: "Enemy attacks", summary: "A shape that fills with red until the attack lands, with the safe ground left dark.", find: "telegraph aoe boss attack warning dodge cone ring line safe living" },
        { id: "game-allies", title: "Your group", summary: "A pool with its own heartbeat for each friend, and a green thread when you heal one.", find: "party group raid healer friend ally heal health pool living" },
        { id: "game-casting", title: "Casting", summary: "A star that draws itself while you cast, fires when it closes and falls apart when it is broken.", find: "cast castbar spell channel interrupt star sigil living" },
        { id: "game-effects", title: "Good and bad effects", summary: "Good effects circle you with a tail that runs out, and bad ones are thorns that shrink.", find: "buff debuff aura dot hot duration orbit thorn living" },
        { id: "game-living-map", title: "Map", summary: "Living contour lines and water with the way to your goal in gold, enemies in red and friends in blue.", find: "map minimap goal route contour terrain enemy friend heading living" },
        { id: "game-crystals", title: "Items", summary: "Crystals that gain sides and light with rarity and fly to your bag when you take them.", find: "loot item rarity crystal gem drop pickup legendary epic living" },
        { id: "game-quick-menu", title: "Quick menu", summary: "A round menu where your pool reaches out to the choice you point at.", find: "radial wheel menu quick select choice bag map skills living" },
        { id: "game-experience", title: "Experience", summary: "Every level adds a ring, like a tree, and the gold ring is the one you are growing.", find: "experience xp level up progress ring tree living" },
      ]),
      group("HUD", [
        { id: "game-bars", title: "Bars", summary: "Health, resources, absorb, incoming heal, damage trails, segments, experience and threat bars.", find: "health bar mana energy rage focus aether shield trail boss segments xp threat" },
        { id: "game-actions", title: "Action bars", summary: "Ability slots with cooldown wipes, global cooldown, charges, procs, tooltips, stance and pet bars, and procedural icons.", find: "hotbar keybind cooldown gcd proc ability spell icon generator" },
        { id: "game-frames", title: "Unit frames", summary: "Player, target, target of target, focus, centre cluster, party, raid grid, boss frame and nameplates.", find: "player target party raid boss nameplate cluster" },
        { id: "game-groups", title: "Group and boss frames", summary: "Party column, 20 and 40 unit raid grid, segmented boss frame with enrage countdown, and pooled world nameplates.", find: "party raid grid boss frame enrage nameplate adds threat dispel" },
        { id: "game-auras", title: "Auras and casts", summary: "Buffs, debuffs, stacks, durations, dispel kinds, cast bars, channels and interrupts.", find: "buff debuff dot hot dispel castbar channel interrupt" },
        { id: "game-combat", title: "Combat feedback", summary: "Floating combat text, crits, alerts, damage vignette, combo points, hit markers, death recap and level up.", find: "fct damage numbers crit alert vignette combo hitmarker death" },
        { id: "game-map", title: "Map and tracking", summary: "Minimap, compass, world map, pings, objective markers and quest tracker.", find: "minimap compass radar ping objective quest tracker" },
        { id: "game-logs", title: "Chat, logs and meters", summary: "Chat channels, combat log, loot and kill feeds, and damage, healing and threat meters.", find: "chat combat log feed dps hps threat meter" },
      ]),
      group("Menus", [
        { id: "game-items", title: "Items and inventory", summary: "Item slots by rarity, bags, equipment, comparison tooltips, loot rolls, vendor and currency.", find: "inventory bag loot gear equipment rarity tooltip vendor gold" },
        { id: "game-character", title: "Character and talents", summary: "Character sheet, stats, talent tree, spellbook, achievements and reputation.", find: "stats attributes talent tree spellbook achievements reputation" },
        { id: "game-menus", title: "Menus and settings", summary: "Main and pause menus, settings, social and group finder, quest log, NPC dialogue, toasts and loading screen.", find: "pause settings keybinds social party finder quest dialogue loading" },
      ]),
    ],
  },
  {
    id: "scripting", title: "Scripting", label: "JS", icon: "code",
    groups: [
      group("Setup", [
        { id: "setup", title: "Setup", summary: "init(), the data-sd attributes it wires, and copy feedback." },
        { id: "owned", title: "Framework state", summary: "Leaving state to React, Vue, or Svelte: one writer per state." },
        { id: "predict", title: "Prediction", summary: "Where the mouse is heading, so a route or a file loads before the click." },
      ]),
      group("Mounts", [
        { id: "countdown", title: "Countdown", summary: "A countdown you can pause and resume." },
        { id: "live-feed", title: "Live feed", summary: "Keyboard navigation through a live feed." },
        { id: "dev-inspector", title: "Design inspector", summary: "A development panel that switches theme and font and outlines what breaks Signal's rules.", find: "debug dev tools lint" },
      ]),
    ],
  },
];

/** Every library page in sidebar order. Each also learns its section, group and file, so a group lists the same objects. */
export const LIBRARY = library.flatMap((section) =>
  section.groups.flatMap((g) => g.pages.map((page) => Object.assign(page, { section, group: g, file: `lib-${page.id}.html` }))),
);

export function catalogGroup(page) {
  if (page.section.id === "components" || ["Conversation", "Effects"].includes(page.group.title)) return page.group.title;
  return page.section.title;
}

/** The example apps: whole pages built only from library parts, with no library chrome. */
const examples = {
  id: "examples", title: "Examples", label: "Examples", icon: "pages",
  groups: [
    group("HTML apps", [
      { file: "game.html", title: "Raid encounter", summary: "A live boss fight simulator and procedural 3D arena running on the autopilot." },
      { file: "silk-dye.html", title: "Silk dye studio", summary: "A 3D silk dyeing simulator with porous-media wicking, drying rings, fold bleed-through, 1 to 10 momme silk and Dharma dyes." },
      { file: "defense.html", title: "Defense feed", summary: "A fixed network map with live event logs, telemetry, checks and source health. Connect a feed or watch a sample home network." },
      { file: "shell.html", title: "App shell", summary: "A container manager in the full app frame. Rows expand to details and actions, Remove asks for confirmation, and the status bar updates live." },
      { file: "replay.html", title: "Replay", summary: "Explore Spark activity and request history by date. Open a sample recording to follow a token through a model in 3D and inspect its experts." },
      { file: "chat.html", title: "Chat", summary: "A group channel with a rail, a resizable sidebar, and members by role. The feed holds a poll and replies. Join the greenhouse voice channel to open the call dock, and the Scene menu in the status bar switches between 27 call states." },
      { file: "form.html", title: "Form", summary: "A settings page for AI servers and command-line agents. The add-a-server form validates on blur and counts its errors." },
      { file: "models.html", title: "How models work", summary: "A slideshow that teaches how a language model's weights and context window work and how to run agents on long jobs: terms, a token strip, embeddings, attention, a network of weights, training, a next-token step and a temperature you can change, charts of a window filling and compacting, the bugs a compaction causes in a large app, an agent loop, and the habits that follow." },
      { file: "landing.html", title: "Landing", summary: "A one-screen download page with a hero, four points, and a download block." },
      { file: "control-plane.html", title: "Control plane", summary: "A fleet of build machines run from one place: work from commit to landed, a breakout over time for whatever is pressed, modes, lanes, accounts, storage, repo rules, a scorecard and a decision log." },
      { file: "ship.html", title: "Continuous flow", summary: "A live state machine: changes ship to main, roll out in stages, and failures queue a new agent run. Swap in another machine or edit its spec." },
      { file: "knowledge.html", title: "Blood, DNA and RNA", summary: "A world of short stories about blood, DNA and RNA to drag and zoom: 3D renders, photos, numbers and questions at three depths, linked to each other. Pick one to read its story and follow its links." },
      { file: "atlas.html", title: "Network atlas", summary: "A globe of a sample fibre network. Pick two cities to trace the route and its latency, then cut a link to see traffic reroute." },
      { file: "security.html", title: "Security operations", summary: "A horsem4n threat control room built around an enhanced globe: 24-hour activity dial, dot-matrix shield, live threat isolation with a geodesic sweep, regional origins, response sequence, and notable events." },
      { file: "particles.html", title: "Particle playground", summary: "Scatter a line, arc, word or silhouette with the pointer. Adjust the motion, try a loading state and copy the settings." },
      { file: "charts.html", title: "Charts", summary: "A monitoring screen with CPU and memory plots against a limit line. Below them, a per-container table and database facts." },
      { file: "stream.html", title: "Stream", summary: "A Twitch overlay package: starting soon, in game, BRB, and ending scenes with live alerts, ready for OBS." },
      { file: "stream-setup.html", title: "Stream setup", summary: "Builds the OBS source URLs for each Stream scene and layer." },
      { file: "reflect.html", title: "Reflect reviewer", summary: "A transcript review screen for a video: a pinned frame with a chaptered scrub track, a queue of low-confidence and disagreeing words to fix or approve, and the chapters, facts, references and slates in a side panel." },
      { file: "crm.html", title: "CRM company record", summary: "A company record in the workspace: a sidebar of places and lists, a breadcrumb and the company with its connection and last email, underline tabs with counts over an activity timeline grouped by when, and the record details in a side panel." },
    ]),
    group("React apps", [
      { file: "react.html", title: "React", summary: "Every React binding on one page, with no init(). Buttons, fields, overlays, menus, tabs, tables, and toasts." },
      { file: "react-shell.html", title: "React app shell", summary: "The Signal App Shell as React components: rail sections, sidebar panels, drawer, and details panel owned by React state." },
      { file: "react-editor.html", title: "React editor", summary: "The React components a document editor is built from: toolbar, manuscript, marks, document tree, combobox, command palette, and choice controls." },
      { file: "publighter.html", title: "Publighter", summary: "The Publighter desktop app: a binder of chapters and scenes, the editor with its toolbar, manuscript and marks, an inspector for comments and checks, and a status bar. Open it with ?state=update-required for the update banner." },
    ]),
  ],
};
export const EXAMPLES = examples.groups.flatMap((g) => g.pages);

/** The rail: the library's sections, then the examples. */
export const SECTIONS = [...library, examples];

/** Every page, overview first. */
export const ALL = [HOME, ...LIBRARY, ...EXAMPLES];

/** A short name for a page that is unique across all three lists: "index", "lib-buttons", "charts". */
export const keyOf = (page) => page.file.replace(/\.html$/, "");

export const byId = (id) => LIBRARY.find((p) => p.id === id);
export const byFile = (file) => LIBRARY.find((p) => p.file === file);
/** The page that stamped itself `<html data-page="key">`. GitHub Pages also serves a page without its .html, so the URL cannot name it. */
export const byKey = (key) => ALL.find((p) => keyOf(p) === key);

/** The pages before and after this one, across groups and sections. */
export function neighbors(page) {
  const at = LIBRARY.indexOf(page);
  return { prev: LIBRARY[at - 1] ?? null, next: LIBRARY[at + 1] ?? null };
}

/**
 * The page an old link points to: a section or block of the old single page
 * (`index.html#components-buttons`) or of the old section pages
 * (`lib-components.html#components-overlays`), or a page id (`#buttons`).
 */
export function pageOfHash(hash) {
  const id = hash.replace(/^#/, "");
  return byId(MOVED[id] ?? id) ?? null;
}
