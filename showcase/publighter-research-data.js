export const TEXT_KINDS = [
  ["article", "Article"],
  ["chapter", "Chapter"],
  ["book", "Book"],
  ["thesis", "Thesis"],
  ["magazine", "Magazine"],
  ["interview", "Interview"],
  ["talk", "Talk"],
  ["podcast", "Podcast"],
  ["other", "Other"],
];

export const POSITIONS = [
  ["footnote", "Footnote"],
  ["endnote", "Endnote"],
  ["text", "In the text"],
  ["list", "Reference list"],
];

export const NAMINGS = [
  ["named", "Names the author"],
  ["bracket", "Bracketed reference only"],
  ["never", "Never names the author"],
];

export const DEPTHS = [
  ["central", "Central"],
  ["substantive", "Substantive"],
  ["supporting", "Supporting"],
  ["passing", "Passing"],
];

export const DEPTH_TINT = { central: 88, substantive: 62, supporting: 38, passing: 18 };

export const FIRST_YEAR = 1950;
export const LAST_YEAR = 2000;

export const SUBJECT = { id: "p-marren", name: "Edith Marren", years: "1921–2004", short: "Marren" };

export const TEXTS = [
  { id: "t1", year: 1953, kind: "article", title: "Sewing on tapes in the provincial shop" },
  { id: "t2", year: 1955, kind: "article", title: "The press-room and its descendants" },
  { id: "t3", year: 1958, kind: "chapter", title: "Cord and tape: a question of dates" },
  { id: "t4", year: 1962, kind: "book", title: "Printing and the Parish" },
  { id: "t5", year: 1966, kind: "article", title: "The guild hall inventories" },
  { id: "t6", year: 1971, kind: "book", title: "The Binder's Hand" },
  { id: "t7", year: 1974, kind: "magazine", title: "Notes from a working bindery" },
  { id: "t8", year: 1976, kind: "chapter", title: "The oiled press" },
  { id: "t9", year: 1981, kind: "interview", title: "A conversation on provincial presses" },
  { id: "t10", year: 1984, kind: "article", title: "Green ink: debt and memory in parish ledgers" },
  { id: "t11", year: 1987, kind: "talk", title: "What the apprentices wrote down" },
  { id: "t12", year: 1991, kind: "book", title: "A Small Press Economy" },
  { id: "t13", year: 1995, kind: "article", title: "Reading the guild room" },
  { id: "t14", year: 1998, kind: "chapter", title: "Afterword to a manual reprint" },
];

export const OTHER_TEXTS = [
  { id: "t15", year: 1998, kind: "article", title: "Presses of the valley towns", by: "Elena Marren" },
  { id: "t16", year: 1998, kind: "article", title: "The binder's apprentice, revisited", by: "Elena Marren" },
];

const CITED = [
  { id: "p-moxon", name: "Joseph Moxon", short: "Moxon", years: "1627–1691", school: "s-craft", counts: [3, 6, 5, 8, 4, 7, 2, 5, 3, 6, 4, 5, 2, 1], depth: [14, 22, 17, 8], position: [["footnote", 31], ["endnote", 12], ["text", 18]], naming: [["named", 33], ["bracket", 15], ["never", 13]], listOnly: 5, extra: [3, 3], citesBack: { held: 0, index: 0 } },
  { id: "p-blades", name: "William Blades", short: "Blades", years: "1824–1890", school: "s-craft", counts: [2, 4, 0, 5, 3, 4, 0, 3, 0, 4, 2, 5, 3, 3], depth: [6, 12, 13, 7], position: [["footnote", 20], ["endnote", 8], ["text", 10]], naming: [["named", 21], ["bracket", 9], ["never", 8]], listOnly: 3, extra: [2, 2], citesBack: { held: 0, index: 0 } },
  { id: "p-aschauer", name: "Ludwig Aschauer", short: "Aschauer", years: "1898–1963", school: "s-material", counts: [0, 0, 4, 5, 3, 6, 0, 4, 0, 3, 0, 4, 3, 1], depth: [11, 13, 7, 2], position: [["footnote", 17], ["endnote", 9], ["text", 7]], naming: [["named", 18], ["bracket", 8], ["never", 7]], listOnly: 3, extra: [1, 1], citesBack: { held: 1, index: 0 } },
  { id: "p-reed", name: "Talbot Baines Reed", short: "Reed", years: "1852–1893", school: "s-craft", counts: [4, 3, 0, 3, 0, 4, 0, 2, 0, 0, 3, 3, 2, 3], depth: [5, 9, 8, 5], position: [["footnote", 14], ["endnote", 6], ["text", 7]], naming: [["named", 12], ["bracket", 8], ["never", 7]], listOnly: 2, extra: [1, 2], citesBack: { held: 0, index: 0 } },
  { id: "p-ellery", name: "Ruth Ellery", short: "Ellery", years: "1861–1927", school: "s-material", counts: [0, 0, 0, 3, 2, 4, 0, 2, 0, 5, 4, 2, 2, 0], depth: [9, 8, 5, 2], position: [["footnote", 13], ["endnote", 5], ["text", 6]], naming: [["named", 15], ["bracket", 5], ["never", 4]], listOnly: 2, extra: [0, 0], citesBack: { held: 0, index: 0 } },
  { id: "p-voss", name: "Henrik Voss", short: "Voss", years: "1911–1984", school: "s-social", counts: [0, 0, 0, 2, 0, 3, 0, 0, 2, 3, 0, 4, 3, 2], depth: [4, 7, 6, 2], position: [["footnote", 10], ["endnote", 4], ["text", 5]], naming: [["named", 9], ["bracket", 5], ["never", 5]], listOnly: 2, extra: [0, 0], citesBack: { held: 2, index: 1 } },
  { id: "p-morris", name: "William Morris", short: "Morris", years: "1834–1896", school: "s-material", counts: [1, 2, 0, 0, 2, 0, 0, 0, 3, 0, 0, 2, 1, 3], depth: [1, 3, 5, 5], position: [["footnote", 6], ["endnote", 3], ["text", 5]], naming: [["named", 4], ["bracket", 4], ["never", 6]], listOnly: 1, extra: [1, 1], citesBack: { held: 0, index: 0 } },
  { id: "p-brandt", name: "Sofia Brandt", short: "Brandt", years: "b. 1944", school: "s-social", counts: [0, 0, 0, 0, 0, 2, 0, 3, 0, 1, 2, 0, 2, 1], depth: [3, 4, 3, 1], position: [["footnote", 6], ["endnote", 2], ["text", 3]], naming: [["named", 6], ["bracket", 2], ["never", 3]], listOnly: 1, extra: [0, 0], citesBack: { held: 0, index: 3 } },
  { id: "p-hargreave", name: "Tobias Hargreave", short: "Hargreave", years: "b. 1949", school: "s-social", counts: [0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 3, 1, 1], depth: [2, 3, 3, 1], position: [["footnote", 4], ["endnote", 2], ["text", 3]], naming: [["named", 4], ["bracket", 2], ["never", 3]], listOnly: 1, extra: [0, 0], citesBack: { held: 0, index: null } },
  { id: "p-cobden", name: "T. J. Cobden-Sanderson", short: "Cobden-Sanderson", years: "1840–1922", school: "s-material", counts: [0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 2, 0, 0, 2], depth: [0, 1, 2, 4], position: [["footnote", 3], ["endnote", 1], ["text", 3]], naming: [["named", 1], ["bracket", 2], ["never", 4]], listOnly: 2, extra: [0, 0], citesBack: { held: 0, index: 0 } },
  { id: "p-roth", name: "Anneliese Roth", short: "Roth", years: "b. 1952", school: "s-material", counts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 2], depth: [1, 1, 2, 1], position: [["footnote", 2], ["endnote", 1], ["text", 2]], naming: [["named", 2], ["bracket", 1], ["never", 2]], listOnly: 1, extra: [0, 0], citesBack: { held: 0, index: 1 } },
];

export const PEOPLE = CITED.map(({ id, name, short, years, school }) => ({ id, name, short, years, school }));

const SELF_TEXTS = ["t6", "t8", "t10", "t12", "t12", "t13", "t13", "t14", "t14"];
const UNRESOLVED_BY_TEXT = [1, 2, 1, 3, 2, 3, 1, 2, 1, 3, 2, 4, 3, 3];
export const KNOWN_NOT_HELD = 12;

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const strideFor = (size, salt) => {
  let step = salt % size || 1;
  while (gcd(step, size) !== 1) step += 1;
  return step;
};
const spread = (pairs, size, salt) => {
  const flat = pairs.flatMap(([key, count]) => Array(count).fill(key));
  const step = strideFor(size, salt);
  return Array.from({ length: size }, (_, index) => flat[(index * step) % size]);
};

const textById = Object.fromEntries([...TEXTS, ...OTHER_TEXTS].map((text) => [text.id, text]));

const buildEvents = () => {
  const events = [];
  CITED.forEach((person, personIndex) => {
    const total = person.counts.reduce((sum, count) => sum + count, 0);
    const depths = spread(DEPTHS.map(([key], index) => [key, person.depth[index]]), total, 5 + personIndex);
    const positions = spread(person.position, total, 7 + personIndex);
    const namings = spread(person.naming, total, 3 + personIndex);
    let cursor = 0;
    person.counts.forEach((count, textIndex) => {
      for (let n = 0; n < count; n += 1) {
        events.push({ personId: person.id, textId: TEXTS[textIndex].id, position: positions[cursor], naming: namings[cursor], depth: depths[cursor], other: false });
        cursor += 1;
      }
    });
    const firstText = person.counts.findIndex((count) => count > 0);
    for (let n = 0; n < person.listOnly; n += 1) {
      events.push({ personId: person.id, textId: TEXTS[firstText + n * 2 < TEXTS.length ? firstText + n * 2 : firstText].id, position: "list", naming: "bracket", depth: "passing", other: false });
    }
    person.extra.forEach((count, otherIndex) => {
      for (let n = 0; n < count; n += 1) {
        events.push({ personId: person.id, textId: OTHER_TEXTS[otherIndex].id, position: "footnote", naming: "named", depth: "supporting", other: true });
      }
    });
  });
  SELF_TEXTS.forEach((textId) => events.push({ personId: SUBJECT.id, textId, position: "footnote", naming: "named", depth: "supporting", other: false }));
  return events.map((event, index) => ({ ...event, id: `e${index}`, year: textById[event.textId].year, kind: textById[event.textId].kind }));
};

export const EVENTS = buildEvents();
export const UNRESOLVED_TOTAL = UNRESOLVED_BY_TEXT.reduce((sum, count) => sum + count, 0);

export const DEFAULT_SCOPE = {
  position: ["footnote", "endnote", "text"],
  naming: ["named", "bracket", "never"],
  kinds: TEXT_KINDS.map(([key]) => key).filter((key) => key !== "magazine"),
  self: false,
  from: 1953,
  to: 1998,
  min: 1,
  top: 25,
};

const personOf = Object.fromEntries(CITED.map((person) => [person.id, person]));

const emptyDepth = () => ({ central: 0, substantive: 0, supporting: 0, passing: 0 });

export function runLedger(scope, nameMode = "strict") {
  const left = { unresolved: UNRESOLVED_TOTAL, refOnly: 0, kinds: 0, self: 0, nameCheck: 0, narrowed: 0 };
  const nameCheckEvents = EVENTS.filter((event) => event.other);
  if (nameMode === "strict") left.nameCheck = nameCheckEvents.length;
  const eligible = [];
  EVENTS.forEach((event) => {
    if (event.other && nameMode === "strict") return;
    if (event.personId === SUBJECT.id) {
      if (scope.self) eligible.push(event);
      else left.self += 1;
      return;
    }
    if (event.position === "list" && !scope.position.includes("list")) {
      left.refOnly += 1;
      return;
    }
    if (!scope.kinds.includes(event.kind)) {
      left.kinds += 1;
      return;
    }
    const inScope = event.year >= scope.from && event.year <= scope.to && scope.naming.includes(event.naming) && scope.position.includes(event.position);
    if (!inScope) {
      left.narrowed += 1;
      return;
    }
    eligible.push(event);
  });
  const byPerson = new Map();
  eligible.forEach((event) => {
    const row = byPerson.get(event.personId) ?? { id: event.personId, events: [], depth: emptyDepth(), texts: new Set(), perYear: {}, perText: {} };
    row.events.push(event);
    row.depth[event.depth] += 1;
    row.texts.add(event.textId);
    row.perYear[event.year] = (row.perYear[event.year] ?? 0) + 1;
    row.perText[event.textId] = (row.perText[event.textId] ?? 0) + 1;
    byPerson.set(event.personId, row);
  });
  let rows = [...byPerson.values()].map((row) => {
    const years = row.events.map((event) => event.year);
    const person = personOf[row.id] ?? { ...SUBJECT, school: "s-material", citesBack: { held: 0, index: 0 } };
    return { ...row, person, total: row.events.length, textCount: row.texts.size, first: Math.min(...years), last: Math.max(...years) };
  });
  rows.sort((a, b) => b.total - a.total || a.person.name.localeCompare(b.person.name));
  const under = rows.filter((row) => row.total < scope.min);
  left.narrowed += under.reduce((sum, row) => sum + row.total, 0);
  rows = rows.filter((row) => row.total >= scope.min);
  const overflow = rows.slice(scope.top);
  left.narrowed += overflow.reduce((sum, row) => sum + row.total, 0);
  rows = rows.slice(0, scope.top);
  const shown = rows.reduce((sum, row) => sum + row.total, 0);
  const total = EVENTS.length + UNRESOLVED_TOTAL;
  const heldInScope = nameMode === "loose" ? [...TEXTS, ...OTHER_TEXTS] : TEXTS;
  const textsInScope = heldInScope.filter((text) => scope.kinds.includes(text.kind) && text.year >= scope.from && text.year <= scope.to);
  return { rows, shown, total, left, textsInScope, strictDropped: nameMode === "strict" ? OTHER_TEXTS.length : 0, knownNotHeld: KNOWN_NOT_HELD };
}

export const textOf = (id) => textById[id];

export function citesBackOf(person) {
  const back = person.citesBack ?? { held: 0, index: 0 };
  if (back.index === null && back.held === 0) return { state: "unknown", n: null, held: 0, index: null };
  return { state: "known", n: back.held + (back.index ?? 0), held: back.held, index: back.index };
}

const SENTENCES = {
  central: (name) => `${name}'s account sets the terms of the whole argument here, and the next three pages answer it point by point.`,
  substantive: (name) => `On the sewing of signatures this chapter follows ${name}, then corrects the dating.`,
  supporting: (name) => `A similar practice is described by ${name}.`,
  passing: (name) => `(see ${name}, passim)`,
};

export function ledgerEntries(row, limit = 8) {
  return row.events.slice(0, limit).map((event, index) => {
    const text = event.text ?? textOf(event.textId);
    return {
      id: event.id,
      text,
      position: POSITIONS.find(([key]) => key === event.position)[1],
      locator: `p. ${12 + ((index * 37 + row.events.length * 5) % 280)}, n. ${3 + ((index * 11) % 41)}`,
      sentence: SENTENCES[event.depth](row.person.short),
      depth: event.depth,
    };
  });
}

export const CATEGORY_LABEL = Object.fromEntries(DEPTHS);

export const ASCHAUER = { id: "p-aschauer", name: "Ludwig Aschauer", short: "Aschauer", textsHeld: 9 };

export const ASCHAUER_ROWS = [
  { id: "p-moxon", total: 29, textCount: 6, first: 1950, last: 1963, depth: { central: 7, substantive: 10, supporting: 8, passing: 4 } },
  { id: "p-blades", total: 22, textCount: 6, first: 1951, last: 1963, depth: { central: 3, substantive: 8, supporting: 7, passing: 4 } },
  { id: "p-lindner", total: 21, textCount: 5, first: 1950, last: 1961, depth: { central: 8, substantive: 7, supporting: 4, passing: 2 } },
  { id: "p-reed", total: 18, textCount: 5, first: 1951, last: 1960, depth: { central: 3, substantive: 6, supporting: 6, passing: 3 } },
  { id: "p-kuhn", total: 12, textCount: 3, first: 1952, last: 1957, depth: { central: 4, substantive: 4, supporting: 3, passing: 1 } },
  { id: "p-morris", total: 9, textCount: 4, first: 1950, last: 1959, depth: { central: 0, substantive: 2, supporting: 3, passing: 4 } },
  { id: "p-brandl", total: 8, textCount: 2, first: 1950, last: 1955, depth: { central: 2, substantive: 3, supporting: 2, passing: 1 } },
  { id: "p-ellery", total: 6, textCount: 3, first: 1951, last: 1963, depth: { central: 1, substantive: 2, supporting: 2, passing: 1 } },
  { id: "p-voss", total: 3, textCount: 2, first: 1958, last: 1963, depth: { central: 0, substantive: 1, supporting: 1, passing: 1 } },
];

export const EXTRA_PEOPLE = {
  "p-lindner": { id: "p-lindner", name: "Gottfried Lindner", short: "Lindner", years: "1702–1769", school: "s-craft" },
  "p-kuhn": { id: "p-kuhn", name: "Mathias Kühn", short: "Kühn", years: "1790–1858", school: "s-craft" },
  "p-brandl": { id: "p-brandl", name: "Johann Brandl", short: "Brandl", years: "1821–1899", school: "s-social" },
};

export const personById = (id) => EXTRA_PEOPLE[id] ?? personOf[id] ?? (id === SUBJECT.id ? { ...SUBJECT, school: "s-material" } : null);

const SCHOOL_TEXTS = [
  { title: "Aschauer, The Stationers' Ledger", year: 1952 },
  { title: "Ellery, A Sewing Frame Handbook", year: 1961 },
  { title: "Aschauer, Paper, Damp and Time", year: 1974 },
  { title: "Roth, Binding Terms Reconsidered", year: 1983 },
  { title: "Ellery, Notes on the Valley Presses", year: 1991 },
  { title: "Roth, Paper and Damp", year: 1998 },
];

const spreadYears = (total, first, last) => {
  const perYear = {};
  for (let index = 0; index < total; index += 1) {
    const year = first + Math.round((index * (last - first)) / Math.max(total - 1, 1));
    perYear[year] = (perYear[year] ?? 0) + 1;
  }
  return perYear;
};

const POSITION_ORDER = ["footnote", "endnote", "text"];
const DEPTH_ORDER = ["central", "substantive", "supporting", "passing"];

const schoolEvents = (row) => {
  const fitting = SCHOOL_TEXTS.filter((text) => text.year >= row.first && text.year <= row.last);
  return Array.from({ length: Math.min(row.total, 8) }, (_, index) => ({
    id: `s-${row.id}-${index}`,
    text: fitting[index % fitting.length],
    position: POSITION_ORDER[index % 3],
    depth: DEPTH_ORDER[(index + row.total) % 4],
  }));
};

const schoolRow = (row) => ({ ...row, perYear: spreadYears(row.total, row.first, row.last), events: schoolEvents(row) });

export const SCHOOL_SUBJECT = {
  id: "s-material",
  name: "Material texts",
  short: "Material texts",
  members: ["Ludwig Aschauer", "Ruth Ellery", "Anneliese Roth"],
  textsHeld: 21,
  rows: [
    { id: "p-moxon", total: 74, textCount: 14, first: 1950, last: 1998, depth: { central: 17, substantive: 26, supporting: 20, passing: 11 } },
    { id: "p-blades", total: 51, textCount: 12, first: 1951, last: 1998, depth: { central: 8, substantive: 17, supporting: 17, passing: 9 } },
    { id: "p-lindner", total: 33, textCount: 8, first: 1952, last: 1991, depth: { central: 12, substantive: 11, supporting: 7, passing: 3 } },
    { id: "p-reed", total: 31, textCount: 9, first: 1951, last: 1998, depth: { central: 5, substantive: 11, supporting: 10, passing: 5 } },
    { id: "p-voss", total: 22, textCount: 6, first: 1958, last: 1998, depth: { central: 4, substantive: 8, supporting: 7, passing: 3 } },
    { id: "p-morris", total: 18, textCount: 7, first: 1953, last: 1998, depth: { central: 1, substantive: 4, supporting: 7, passing: 6 } },
    { id: "p-brandt", total: 14, textCount: 5, first: 1971, last: 1998, depth: { central: 3, substantive: 5, supporting: 4, passing: 2 } },
    { id: "p-kuhn", total: 12, textCount: 3, first: 1952, last: 1991, depth: { central: 4, substantive: 4, supporting: 3, passing: 1 } },
  ].map(schoolRow),
};

export const SCHOOL_TITLES = SCHOOL_TEXTS;

export const SUBJECTS = [
  { id: "person", label: "Edith Marren" },
  { id: "school", label: "Material texts" },
];

export const SCHOOL_LEFT = { unresolved: 58, refOnly: 41, kinds: 11, self: 17, nameCheck: 11, narrowed: 0, knownNotHeld: 19 };

export const RAW_REFERENCES = [
  "Anon., Notes on the guild, n.d.",
  "see the Pell Street ledger",
  "Hist. of Printing, vol. 2, p. 114",
  "ibid., p. 40",
  "the compositor's own account",
  "Annual report of the valley press, 1931",
  "cf. the 1894 manual, ch. 3",
  "Letter to the editor, 6 March",
];

export const NOT_HELD_WORKS = [
  "Mechanick Exercises, 1703 reissue",
  "The Sewing Frame, 2nd edition",
  "Valley Press Annual, 1968",
  "Notes on the guild accounts",
  "A Binder's Manual, 1911",
  "The Weald Binders' Roll",
  "Presses of the Weald",
  "Provincial Binding in Wales",
  "Cord and Cloth",
  "The Apprentice's Hand",
  "Guild Rolls of Pell Street",
  "Letters from a Compositor",
];
