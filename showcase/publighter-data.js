/** The sample book behind the Publighter example: the binder, the knowledge records and the opening line of each scene. */

export const BOOK = { id: "book", title: "Brindle Cross" };

export const CHAPTERS = [
  {
    id: "ch-1",
    title: "Chapter 1: The nine o'clock train",
    scenes: [
      { id: "sc-1-1", title: "The nine o'clock train", words: 270 },
      { id: "sc-1-2", title: "The shuttered shop", words: 906 },
      { id: "sc-1-3", title: "Tomas's kitchen", words: 884 },
    ],
  },
  {
    id: "ch-2",
    title: "Chapter 2: Ledgers",
    scenes: [
      { id: "sc-2-1", title: "What the ledgers say", words: 1212 },
      { id: "sc-2-2", title: "A debt in green ink", words: 947 },
      { id: "sc-2-3", title: "The solicitor's second letter", words: 702 },
    ],
  },
  {
    id: "ch-3",
    title: "Chapter 3: The guild room",
    scenes: [
      { id: "sc-3-1", title: "Up the back stairs", words: 1108 },
      { id: "sc-3-2", title: "Nine presses, one working", words: 1340 },
    ],
  },
  {
    id: "ch-4",
    title: "Chapter 4: Pell Street",
    scenes: [
      { id: "sc-4-1", title: "The apprentice's account", words: 1564 },
      { id: "sc-4-2", title: "A book that does not close", words: 1031 },
      { id: "sc-4-3", title: "The lamp goes out", words: 818 },
    ],
  },
  {
    id: "ch-5",
    title: "Chapter 5: Thaw",
    scenes: [
      { id: "sc-5-1", title: "Meltwater in the cellar", words: 1275 },
      { id: "sc-5-2", title: "The first customer", words: 990 },
    ],
  },
  {
    id: "ch-6",
    title: "Chapter 6: The long weekend",
    scenes: [
      { id: "sc-6-1", title: "Sewing the signatures", words: 1422 },
      { id: "sc-6-2", title: "Who has the other key", words: 1186 },
      { id: "sc-6-3", title: "A page in her aunt's hand", words: 1093 },
    ],
  },
];

export const WORD_GOAL = 80000;

/** First sentences for the scenes that are not the open one, so every row of the binder opens a page. */
export const OPENINGS = {
  "sc-1-2": "The shutters had been painted the green of old bottle glass, and every one of them had been oiled.",
  "sc-1-3": "Tomas kept his kitchen the way other men keep a promise: warm, plain and always ready.",
  "sc-1-4": "From the viaduct the town looked like a drawing of itself, one lamp lit and the rest left for later.",
  "sc-1-5": "The stationmaster would say only that the nine o'clock had never once been on time since the war.",
  "sc-2-1": "The ledgers began in her aunt's upright hand and ended, three years ago, in someone else's.",
  "sc-2-2": "Every debt in the book was written in black except one, and that one was written in green.",
  "sc-2-3": "The second letter was shorter than the first and did not use the word regret once.",
  "sc-3-1": "The back stairs had thirteen steps, and Tomas stepped over the ninth without seeming to know he did it.",
  "sc-3-2": "Nine presses stood in the guild room under their dust sheets, and only one of them had no dust at all.",
  "sc-4-1": "He told it the way he mended spines, slowly and from the inside out.",
  "sc-4-2": "The book on the bench would not close, no matter how many weights she laid on it.",
  "sc-4-3": "When the lamp on Pell Street went out, it went out all at once, like a held breath.",
  "sc-5-1": "By morning the cellar held two inches of meltwater and a ledger no one had listed.",
  "sc-5-2": "The first customer in four years came in for a bus timetable and stayed to ask about the signs.",
  "sc-6-1": "Sewing the signatures took the whole of Saturday, and she did not look up once.",
  "sc-6-2": "There were two keys to the shop, her aunt had always said, and she had only ever shown one.",
  "sc-6-3": "The page was loose between two endpapers, and it was dated the week after the funeral.",
};

export const RECORDS = [
  { id: "r-ines", name: "Ines Calloway", kind: "Character", note: "Inherits the bindery. Arrives on the nine o'clock train.", mentions: 41 },
  { id: "r-tomas", name: "Tomas Veale", kind: "Character", note: "Her aunt's apprentice for thirty years. Keeps the keys.", mentions: 36 },
  { id: "r-aunt", name: "Aunt Perpetua", kind: "Character", note: "Dead before the book opens. Never left a book open.", mentions: 58 },
  { id: "r-brindle", name: "Brindle Cross", kind: "Place", note: "A valley town with one lamp at the station and a viaduct above it.", mentions: 29 },
  { id: "r-pell", name: "Pell Street", kind: "Place", note: "Where the old guild workshop stood until the railway came.", mentions: 12 },
  { id: "r-key", name: "The heavy key", kind: "Object", note: "Opens the shop. There is a second one.", mentions: 17 },
];

export const COMMENTS = [
  {
    id: "c-1",
    quote: "a key that weighed more than it had any right to",
    replies: [{ who: "You", when: "2 days ago", text: "Good detail, but the weight is doing the same job as the letter. Keep one of them." }],
  },
  {
    id: "c-2",
    quote: "someone had been in the shop since the funeral",
    replies: [
      { who: "You", when: "2 days ago", text: "Is this the first time we learn the shop was entered? Maybe name what was moved." },
      { who: "Priya Nair", when: "yesterday", text: "Yes. I will give her one object from the front window in chapter 2." },
    ],
  },
];

export const SUGGESTIONS = [
  { id: "s-1", from: "long and badly lit", to: "steep and unlit", by: "You", note: "The road is a climb; say so." },
];

export const SEARCH_INDEX = [
  { id: "q-1", where: "Chapter 1 · The nine o'clock train", text: "The letter said the bindery was hers. It did not say what a bindery was for." },
  { id: "q-2", where: "Chapter 2 · A debt in green ink", text: "Tomas kept the bindery's accounts in a tin box under the standing press." },
  { id: "q-3", where: "Chapter 5 · The first customer", text: "She had not said the word bindery aloud since the funeral, and it came out sounding borrowed." },
];

export const SOURCES = [
  {
    id: "src-1",
    title: "A manual of hand bookbinding",
    detail: "Chapter 4, sewing on tapes",
    fit: "Matches the sewing in chapter 6",
    kind: "Book",
    year: 1911,
    excerpt: "Each signature is sewn to the tapes in turn, and the thread is drawn tight before the next is laid on.",
    scenes: ["sc-6-1"],
  },
  {
    id: "src-2",
    title: "Railways and the small valley town",
    detail: "Timetables, 1894 to 1951",
    fit: "Supports the nine o'clock train",
    kind: "Archive",
    year: 1951,
    excerpt: "The 9.00 down service called at every halt between the junction and the terminus, and was seldom punctual.",
    scenes: ["sc-1-1", "sc-1-5"],
  },
  {
    id: "src-3",
    title: "Oral history of the guild presses",
    detail: "Interview 7, the last compositor",
    fit: "Explains why one press has no dust",
    kind: "Interview",
    year: 1987,
    excerpt: "We oiled the nearest press every Friday. Nobody asked us to. It was how you knew the shop was still yours.",
    scenes: ["sc-3-2"],
  },
  {
    id: "src-4",
    title: "Parish ledger of Pell Street",
    detail: "Entries for 1923 to 1931",
    fit: "Gives the debt in green ink a real hand",
    kind: "Archive",
    year: 1931,
    excerpt: "Owing to Mrs Calloway, four pounds eleven, entered in green by request and not to be struck out.",
    scenes: ["sc-2-1", "sc-2-2"],
  },
  {
    id: "src-5",
    title: "Winter damp in paper stores",
    detail: "Conservation note, section 2",
    fit: "Backs the flooded cellar in chapter 5",
    kind: "Article",
    year: 2004,
    excerpt: "Paper held below 45 percent humidity keeps for centuries; above 65 it begins to foxe within a single season.",
    scenes: ["sc-5-1"],
  },
];

export const EXPORTS = [
  { id: "ex-1", name: "Brindle Cross, full manuscript", format: "DOCX", scope: "All scenes", when: "Yesterday, 17:20", size: "212 KB" },
  { id: "ex-2", name: "Chapters 1 to 3, reader copy", format: "PDF", scope: "Part I", when: "3 days ago", size: "1.4 MB" },
  { id: "ex-3", name: "Brindle Cross, ebook draft", format: "EPUB", scope: "All scenes", when: "Last week", size: "96 KB" },
];

export const HISTORY = [
  { id: "h-1", title: "Autosaved", when: "Today, 10:42", words: 270 },
  { id: "h-2", title: "Accepted a suggestion", when: "Today, 09:15", words: 498 },
  { id: "h-3", title: "Autosaved", when: "Yesterday, 17:03", words: 471 },
];

const OPENING_SCENE = "The nine o'clock train to Brindle Cross was late, and by the time it reached the viaduct the snow had stopped pretending to be anything but permanent.";

export const SCENE_STATUS = { done: "success", draft: "pending", outline: undefined };
export const RECORD_TONE = { Character: "extra", Place: "accent", Object: "pending" };
export const SOURCE_TONE = { Book: "accent", Archive: "pending", Interview: "extra", Article: "success" };
export const FORMAT_TONE = { EPUB: "accent", PDF: "extra", DOCX: "pending", MD: undefined };

export const statusOf = (words) => (words >= 1000 ? "done" : words >= 600 ? "draft" : "outline");

const sceneNode = (id, title, words) => ({ kind: "scene", id, title, words, status: statusOf(words), excerpt: id === "sc-1-1" ? OPENING_SCENE : OPENINGS[id] });
const folderNode = (id, title, children) => ({ kind: "folder", id, title, children });
const chapterScenes = (chapterId) => CHAPTERS.find((chapter) => chapter.id === chapterId).scenes.map((scene) => sceneNode(scene.id, scene.title, scene.words));
const chapterNode = (id, title) => folderNode(id, title, chapterScenes(id));

/** The same book as a tree of folders and scenes up to four levels deep, with long titles to stress the binder. */
export const BOOK_TREE = folderNode("book", BOOK.title, [
  folderNode("part-1", "Part I: Arrival in the Valley", [
    folderNode("ch-1", "Chapter 1: The nine o'clock train to Brindle Cross", [
      sceneNode("sc-1-1", "The nine o'clock train", 270),
      sceneNode("sc-1-2", "The shuttered shop on Station Road", 906),
      sceneNode("sc-1-3", "Tomas's kitchen", 884),
      folderNode("sub-1-alt", "Draft alternates & cut scenes", [
        sceneNode("sc-1-4", "Alternate opening from the viaduct bridge", 412),
        folderNode("sub-1-notes", "Early character notes", [{ ...sceneNode("sc-1-5", "Stationmaster conversation sketch (unused)", 198), note: true }]),
      ]),
    ]),
    chapterNode("ch-2", "Chapter 2: Ledgers and accounts in green ink"),
    chapterNode("ch-3", "Chapter 3: The guild room above Pell Street"),
  ]),
  folderNode("part-2", "Part II: The Winter Inventory", [
    chapterNode("ch-4", "Chapter 4: Pell Street"),
    chapterNode("ch-5", "Chapter 5: Thaw"),
    chapterNode("ch-6", "Chapter 6: The long weekend at the bindery"),
  ]),
  folderNode("part-3", "Afterword", [sceneNode("sc-af-1", "How the trade wrote itself down", 640)]),
]);

/** Rebuilds the flat chapter list the app already holds as a book tree, so the binder shows either shape. */
export const treeFromChapters = (chapters) =>
  folderNode(
    BOOK.id,
    BOOK.title,
    chapters.map((chapter) => folderNode(chapter.id, chapter.title, chapter.scenes.map((scene) => sceneNode(scene.id, scene.title, scene.words)))),
  );

/** Every scene under `node` in reading order, each with the titles and ids of the folders above it (the book itself excluded). */
export function flattenTreeScenes(node, path = []) {
  if (node.kind === "scene") return [{ ...node, path: path.map((folder) => folder.title), pathIds: path.map((folder) => folder.id) }];
  const here = node.id === BOOK.id ? path : [...path, node];
  return node.children.flatMap((child) => flattenTreeScenes(child, here));
}

export const shortFolderName = (title) => title.split(":")[0].replace(/^Chapter\s+/, "Ch. ");

export const sceneMonogram = (scene) => {
  const folder = scene.path?.at(-1) ?? scene.chapter;
  if (!folder) return "BK";
  const chapter = folder.match(/^Chapter\s+(\d+)/);
  if (chapter) return `C${chapter[1]}`;
  if (/^Draft alternates/i.test(folder)) return "ALT";
  if (/^Early /i.test(folder)) return "N1";
  return folder.slice(0, 2).toUpperCase();
};

function findTrail(node, id, trail = []) {
  const next = [...trail, node];
  if (node.id === id) return next;
  if (node.kind === "scene") return null;
  for (const child of node.children) {
    const hit = findTrail(child, id, next);
    if (hit) return hit;
  }
  return null;
}

const firstSceneOf = (node) => {
  if (node.kind === "scene") return node;
  for (const child of node.children) {
    const hit = firstSceneOf(child);
    if (hit) return hit;
  }
  return null;
};

export function hierarchyRoleOf(title = "", depth = 0) {
  if (/^Part\b/i.test(title) || depth === 0) return "part";
  if (/^Ch(?:apter|\.)/i.test(title)) return "chapter";
  return "folder";
}

export function toneOf(value) {
  return value && value !== "neutral" ? value : undefined;
}

export function breadcrumbLevels(tree, sceneId) {
  const trail = findTrail(tree, sceneId);
  if (!trail || trail.length < 2) return [];
  const levels = [];
  for (let i = 1; i < trail.length; i += 1) {
    const parent = trail[i - 1];
    const node = trail[i];
    const siblings = parent.children
      .filter((child) => (node.kind === "scene" ? child.kind === "scene" : child.kind === "folder"))
      .map((child) => {
        const target = firstSceneOf(child);
        if (!target) return null;
        const hint = child.kind === "scene" ? `${child.words.toLocaleString("en-US")}w` : String(flattenTreeScenes(child).length);
        return { id: child.id, title: child.title, sceneId: target.id, hint };
      })
      .filter(Boolean);
    levels.push({
      id: node.id,
      kind: node.kind,
      role: node.kind === "scene" ? "scene" : hierarchyRoleOf(node.title, i - 1),
      label: node.kind === "scene" ? node.title : shortFolderName(node.title),
      fullTitle: node.title,
      options: siblings,
    });
  }
  return levels;
}

/** A copy of the tree without the trashed scenes, with `openWords` (scene id to live count) replacing stored word counts. */
export function filterTree(node, trashedIds = [], openWords = {}) {
  if (trashedIds.includes(node.id)) return null;
  if (node.kind === "scene") {
    const words = openWords[node.id] ?? node.words;
    return { ...node, words, status: node.statusSet ?? statusOf(words) };
  }
  return { ...node, children: node.children.map((child) => filterTree(child, trashedIds, openWords)).filter(Boolean) };
}

/** The node with `id`, its parent folder and its place among the parent's children. */
export function locateNode(node, id, parent = null, index = -1) {
  if (node.id === id) return { node, parent, index };
  if (node.kind === "scene") return null;
  for (let at = 0; at < node.children.length; at += 1) {
    const hit = locateNode(node.children[at], id, node, at);
    if (hit) return hit;
  }
  return null;
}

/** Every folder id inside `node`, `node` included. */
export function folderIdsWithin(node) {
  if (node.kind === "scene") return [];
  return [node.id, ...node.children.flatMap(folderIdsWithin)];
}

export function updateNode(node, id, change) {
  if (node.id === id) return change(node);
  if (node.kind === "scene") return node;
  return { ...node, children: node.children.map((child) => updateNode(child, id, change)) };
}

function withoutNode(node, id) {
  if (node.kind === "scene") return node;
  return { ...node, children: node.children.filter((child) => child.id !== id).map((child) => withoutNode(child, id)) };
}

function insertAt(node, parentId, index, child) {
  if (node.kind === "scene") return node;
  if (node.id === parentId) {
    const children = [...node.children];
    children.splice(Math.max(0, Math.min(index, children.length)), 0, child);
    return { ...node, children };
  }
  return { ...node, children: node.children.map((item) => insertAt(item, parentId, index, child)) };
}

export const removeNode = withoutNode;

export const addNode = (tree, parentId, child, index = Infinity) => insertAt(tree, parentId, index, child);

/** Moves `id` before or after another node, or last into a folder. A folder never moves into itself or below itself. */
export function moveNode(tree, id, place) {
  const moving = locateNode(tree, id);
  if (!moving) return tree;
  const blocked = folderIdsWithin(moving.node);
  const anchorId = place.before ?? place.after;
  const anchor = anchorId ? locateNode(tree, anchorId) : null;
  const parentId = anchor ? anchor.parent.id : place.into;
  if (!parentId || blocked.includes(parentId) || anchorId === id) return tree;
  const pruned = withoutNode(tree, id);
  if (place.into) return insertAt(pruned, parentId, Infinity, moving.node);
  const after = locateNode(pruned, anchorId);
  return insertAt(pruned, parentId, after.index + (place.after ? 1 : 0), moving.node);
}

/** Moves `id` one place up (-1) or down (+1) among its siblings. */
export function stepNode(tree, id, delta) {
  const here = locateNode(tree, id);
  if (!here?.parent) return tree;
  const target = here.index + delta;
  if (target < 0 || target >= here.parent.children.length) return tree;
  const sibling = here.parent.children[target];
  return moveNode(tree, id, delta < 0 ? { before: sibling.id } : { after: sibling.id });
}

export const PAPER_STOCKS = {
  charcoal: { name: "Charcoal", group: "dark", theme: "ink", hint: "Default", swatch: "var(--sd-stock-charcoal)" },
  obsidian: { name: "Obsidian", group: "dark", theme: "ink", hint: "Deep dark", swatch: "var(--sd-stock-obsidian)" },
  cream: { name: "Cream", group: "light", theme: "paper", hint: "Warm book", swatch: "var(--sd-stock-cream)" },
  white: { name: "White", group: "light", theme: "paper", hint: "Crisp white", swatch: "var(--sd-stock-white)" },
};

export const DESK_ORNAMENTS = {
  stream: { name: "Knowledge dust", hint: "Inward drift", ornaments: "none", size: "340", custom: "stream" },
  contours: { name: "Contours", hint: "Animated hills", ornaments: "tl br contours", size: "980", seed: "brindle-cross", custom: "contours" },
  dust: { name: "Corner dust", hint: "Blocks & glints", ornaments: "tl br", size: "420" },
  lattice: { name: "Lattice", hint: "Drafting grid", ornaments: "tl br lattice", size: "440", seed: "brindle-cross" },
  waveform: { name: "Waveform", hint: "Horizon wave", ornaments: "bottom waveform", size: "340", seed: "brindle-cross" },
  none: { name: "None", hint: "Plain desk", ornaments: "none", size: "340" },
};

export const SIGNAL_TONES = [
  { id: "neutral", label: "Neutral" },
  { id: "accent", label: "Accent · Cyan" },
  { id: "extra", label: "Extra · Violet" },
  { id: "pending", label: "Pending · Gold" },
  { id: "warning", label: "Warning · Orange" },
  { id: "success", label: "Success · Green" },
  { id: "danger", label: "Danger · Pink" },
];

export const DEFAULT_COLOR_MAP = {
  book: "extra",
  part: "neutral",
  chapter: "extra",
  folder: "warning",
  scene: "neutral",
  done: "success",
  draft: "pending",
  outline: "accent",
  attention: "warning",
  ai: "extra",
  danger: "danger",
  character: "extra",
  place: "accent",
  object: "pending",
};

export const COLOR_MAP_GROUPS = [
  {
    title: "Document hierarchy",
    items: [
      { id: "book", label: "Book title", where: "Sidebar masthead, Publish, Studio" },
      { id: "part", label: "Part / Act", where: "Header breadcrumbs, Binder path, Outline" },
      { id: "chapter", label: "Chapter", where: "Monogram badge, breadcrumbs, chapter kicker" },
      { id: "folder", label: "Subfolder / Notes", where: "Nested Binder folders, alternate drafts" },
      { id: "scene", label: "Scene title", where: "Active document header, Binder rows" },
    ],
  },
  {
    title: "Editorial status",
    items: [
      { id: "done", label: "Done & resolved", where: "Finished scenes, Accept, Saved status" },
      { id: "draft", label: "Draft & suggestions", where: "In-progress scenes, Suggestions count" },
      { id: "outline", label: "Outline", where: "Outlined scenes, Manuscript progress bar" },
      { id: "attention", label: "Comments & checks", where: "Open comments, writing checks, No AI, Suggesting" },
      { id: "ai", label: "AI & Assist", where: "Connected sparkles, Auto on, AI status" },
      { id: "danger", label: "Destructive & reject", where: "Reject suggestion, Trash count, removal" },
    ],
  },
  {
    title: "Knowledge records",
    items: [
      { id: "character", label: "Characters", where: "Character badges, inline prose mentions" },
      { id: "place", label: "Places", where: "Place badges, location references" },
      { id: "object", label: "Objects", where: "Object badges, story bible items" },
    ],
  },
];
