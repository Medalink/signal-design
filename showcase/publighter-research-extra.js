export const LIBRARY_COUNTS = { people: 214, works: 380, events: 612 };

export const NAME_PAIRS = [
  { id: "n1", left: "Edith Marren", right: "Elena Marren", surname: true, initials: true, given: "conflict", signal: "none", strict: "apart", loose: "same", texts: 2 },
  { id: "n2", left: "Henrik Voss", right: "H. Voss", surname: true, initials: true, given: "compatible", signal: "A co-author overlaps: Ruth Ellery", strict: "same", loose: "same", texts: 0 },
  { id: "n3", left: "Ruth Ellery", right: "R. Ellery", surname: true, initials: true, given: "compatible", signal: "none", strict: "apart", loose: "same", texts: 1 },
  { id: "n4", left: "Anneliese Roth", right: "A. Roth", surname: true, initials: true, given: "compatible", signal: "A matching work: Paper and Damp", strict: "same", loose: "same", texts: 0 },
];

export const PROPOSALS = [
  {
    id: "m1",
    kind: "merge",
    title: "Merge “H. Voss” into Henrik Voss",
    reason: "Surname and initial agree, no given name conflicts, and both co-wrote with Ruth Ellery.",
    moves: 5,
    delta: { people: -1, works: 0, events: 0 },
    detail: [
      ["Henrik Voss", "3 texts held", "1958 to 1981"],
      ["H. Voss", "2 texts held", "1961 and 1984"],
    ],
  },
  {
    id: "s1",
    kind: "split",
    title: "Split Anneliese Roth by works",
    reason: "Her 3 held texts are about paper conservation. 2 more, on bell founding, carry the same initials and a different publisher.",
    moves: 2,
    delta: { people: 1, works: 0, events: 0 },
    detail: [
      ["Anneliese Roth", "Paper and Damp, 3 editions", "1989 to 1997"],
      ["A. Roth", "The Founder's Year, 2 editions", "1977 and 1979"],
    ],
  },
  {
    id: "g1",
    kind: "group",
    title: "Group 3 editions into one Work: Mechanick Exercises",
    reason: "The 1683 first printing, the 1703 reissue, and a 20th-century reprint share a title and a text.",
    moves: 9,
    delta: { people: 0, works: -2, events: 0 },
    detail: [
      ["1683 first printing", "cited 38 times", "held"],
      ["1703 reissue", "cited 6 times", "not held"],
      ["1962 reprint", "cited 17 times", "held"],
    ],
  },
  {
    id: "c1",
    kind: "canonical",
    title: "Make the 1683 printing the canonical edition",
    reason: "It is the earliest edition held, and 38 of the 61 citations point to its pages.",
    moves: 0,
    delta: { people: 0, works: 0, events: 0 },
    detail: [
      ["Canonical now", "1962 reprint", "held"],
      ["Proposed", "1683 first printing", "held"],
    ],
  },
];

export const PROFILE = {
  name: "Edith Marren",
  years: "1921–2004",
  variants: ["Marren, E.", "E. Marren", "Edith M. Marren", "Marren, Edith"],
  roles: [
    ["Author", 12],
    ["Editor", 1],
    ["Interviewee", 1],
    ["Speaker", 1],
  ],
  coauthors: [
    ["Tobias Hargreave", 3],
    ["Sofia Brandt", 1],
    ["Ruth Ellery (posthumous edition)", 1],
  ],
  holdings: [
    ["Printing and the Parish", "book", 1962, "2 editions"],
    ["The Binder's Hand", "book", 1971, "2 editions"],
    ["A Small Press Economy", "book", 1991, "1 edition"],
    ["The oiled press", "chapter", 1976, "1 edition"],
    ["Green ink: debt and memory in parish ledgers", "article", 1984, "1 edition"],
    ["Reading the guild room", "article", 1995, "1 edition"],
  ],
  holdingTotals: "6 of 11 Works shown, 14 texts held",
  terms: [
    { term: "oiled press", year: 1976, passage: "By an oiled press I mean one that was kept working for no reason a ledger would record, which is the only kind a town remembers.", where: "The oiled press, p. 4" },
    { term: "parish hand", year: 1984, passage: "The parish hand is not a script but a habit of accounting: every debt is entered by whoever is nearest the book.", where: "Green ink, p. 211" },
    { term: "tape question", year: 1958, passage: "I shall call the matter of cords against tapes the tape question, and I mean to treat it as one of dating, not of taste.", where: "Cord and tape, p. 33" },
  ],
  relations: [
    {
      verb: "Builds on",
      person: "Ruth Ellery",
      count: 9,
      passages: [
        { text: "Printing and the Parish, 1962", quote: "Ellery's account of the sewing frame is still the plainest we have, and I follow it here step by step." },
        { text: "The Binder's Hand, 1971", quote: "What Ellery saw in the valley shops I have only been able to date." },
      ],
    },
    {
      verb: "Builds on",
      person: "Joseph Moxon",
      count: 14,
      passages: [
        { text: "Sewing on tapes in the provincial shop, 1953", quote: "The trade vocabulary I use is Moxon's, and where I depart from it I say so." },
        { text: "A Small Press Economy, 1991", quote: "Moxon's press-room is the model every later manual corrects." },
      ],
    },
    {
      verb: "Criticizes",
      person: "Ludwig Aschauer",
      count: 4,
      passages: [
        { text: "Cord and tape: a question of dates, 1958", quote: "Aschauer dates the change by the manuals, and the manuals lag the shops by a generation." },
        { text: "The guild hall inventories, 1966", quote: "His count of presses assumes every inventory is complete, which none is." },
      ],
    },
    {
      verb: "Answers",
      person: "Henrik Voss",
      count: 3,
      passages: [
        { text: "A conversation on provincial presses, 1981", quote: "Voss asks whether the oiled press was the nearest one; I think it was the oldest." },
        { text: "Reading the guild room, 1995", quote: "I take Voss's objection seriously and answer it in the next section." },
      ],
    },
  ],
  positions: [
    {
      id: "pos1",
      claim: "Tapes displaced raised cords in provincial shops",
      earlier: { year: 1958, text: "Cord and tape, p. 41", quote: "By 1790 the provincial shop had gone over to tapes almost entire; the cords that remain are the customer's whim." },
      later: { year: 1971, text: "The Binder's Hand, p. 112", quote: "I now think 1790 too early: in the valley towns the cords hold until about 1810, and the tapes are a city habit that travelled slowly." },
      changed: true,
    },
    {
      id: "pos2",
      claim: "The guild room presses were kept working after the guild closed",
      earlier: { year: 1976, text: "The oiled press, p. 9", quote: "One press at least was oiled every Friday for decades after the guild had ceased to meet." },
      later: null,
      changed: false,
    },
  ],
  job: { estimate: "$0.42", spent: "$0.31", cap: "$0.50", texts: 2, passages: 46 },
};

export const PACK = {
  footnote: "Footnote 1 · Chapter 1, The nine o'clock train",
  harvested: "harvest of 3 Nov 2026",
  sections: [
    {
      id: "cited",
      title: "Works the footnote cites",
      auto: true,
      items: [
        { id: "i1", title: "Oral history of the guild presses", detail: "Interview 7, the last compositor · 1971", held: true, file: ["pdf", "412 KB"] },
        { id: "i2", title: "Parish ledger of Pell Street", detail: "Entries for 1923 to 1931 · 1931", held: true, file: ["pdf", "2.1 MB"] },
        { id: "i0", title: "Oral history of the guild presses, 2nd interview", detail: "Cited by the footnote", held: false },
      ],
    },
    {
      id: "same",
      title: "Held texts that cite the same works",
      auto: true,
      items: [
        { id: "i3", title: "The oiled press", detail: "Marren, 1976 · cites both", held: true, file: ["epub", "88 KB"] },
        { id: "i4", title: "Green ink: debt and memory in parish ledgers", detail: "Marren, 1984 · cites the ledger", held: true, file: ["pdf", "640 KB"] },
        { id: "i5", title: "What the apprentices wrote down", detail: "Marren, talk, 1987 · cites the interview", held: true, file: ["pdf", "120 KB"] },
      ],
    },
    {
      id: "contrast",
      title: "Texts that contest them",
      auto: true,
      items: [{ id: "i6", title: "A conversation on provincial presses", detail: "Voss, interview, 1981 · contrasting on the interview's dating", held: true, file: ["txt", "34 KB"] }],
    },
    {
      id: "bridge",
      title: "Bridge texts between them",
      auto: true,
      items: [{ id: "i7", title: "Reading the guild room", detail: "Marren, 1995 · cites the ledger and the contrasting interview", held: true, file: ["pdf", "520 KB"] }],
    },
    {
      id: "mine",
      title: "Pell Street, in my words",
      auto: false,
      items: [{ id: "i8", title: "The closing year, from the station book", detail: "Added by you · 2 Nov 2026", held: true, file: ["md", "4 KB"] }],
    },
  ],
  library: [
    { id: "l1", title: "Valley Press Annual, 1963", detail: "Held · 1963", held: true, file: ["pdf", "1.4 MB"] },
    { id: "l2", title: "Paper and Damp", detail: "Roth, 1989 · held", held: true, file: ["pdf", "760 KB"] },
    { id: "l3", title: "The Binder's Hand", detail: "Marren, 1971 · held", held: true, file: ["epub", "310 KB"] },
  ],
  outdated: {
    since: "A harvest on 7 Nov 2026 added 2 texts",
    cost: "Estimate $0.12 · cap $0.50 per run",
    added: [
      { id: "j1", title: "Valley press accounts, 1920 to 1935", detail: "Brandt, 1992 · cites the ledger", section: "Held texts that cite the same works", held: true, file: ["pdf", "360 KB"] },
      { id: "j2", title: "The Founder's Year", detail: "Roth, 1977 · cites the interview", section: "Held texts that cite the same works", held: true, file: ["pdf", "210 KB"] },
    ],
    removed: [{ id: "i5", title: "What the apprentices wrote down", detail: "Its footnote was resolved to a different work", section: "Held texts that cite the same works" }],
  },
  folder: { name: "Footnote 1 source pack" },
  needed: [
    { id: "w1", title: "Oral history of the guild presses, 2nd interview", detail: "Cited by the footnote, the 1971 interview", priority: "must", state: "being looked for", how: "External index lookup" },
    { id: "w2", title: "Mechanick Exercises, 1703 reissue", detail: "Cited 6 times in held texts", priority: "optional", state: "needed", how: "External index lookup" },
    { id: "w3", title: "The Parish Hand, a thesis", detail: "Cited by Marren, 1995", priority: "must", state: "arrived", how: "Open-access fetch, imported 6 Nov" },
    { id: "w4", title: "Valley Press Annual, 1968", detail: "Cited by Marren, 1971", priority: "optional", state: "not found", how: "Searched an index and 2 open archives" },
  ],
  routes: ["External index lookup", "Open-access fetch"],
};

export const READING = {
  pasted: "Voss (1958, p. 41) reports that Ellery held that provincial binders never abandoned raised cords before 1850, and he treats her as the last witness for the view that the tape question was settled by taste alone.",
  reference: "Ellery, The Sewing Frame (1894), ch. 3, section 12",
  quoted: "never abandoned raised cords",
  found: {
    edition: "The Sewing Frame, 1894 first edition",
    place: "Chapter 3, section 12, page 58",
    text: "Tapes were common in the provincial shop by 1790, though cords lingered where the customer asked for them, and in the valley towns well into the next century. I would not call it taste; the cords were cheaper to repair.",
  },
  verdicts: [
    { id: "faithful", label: "Faithful" },
    { id: "partly", label: "Partly faithful" },
    { id: "misreads", label: "Misreads" },
    { id: "notfound", label: "Not found" },
  ],
  proposed: "misreads",
  reason: "The reading says cords were never abandoned before 1850. The passage says tapes were common by 1790 and cords lingered. The reading also says taste alone settled it. The passage gives a cost reason.",
  quoteCheck: { ok: false, message: "The quoted words are not in The Sewing Frame, 1894 first edition, chapter 3, section 12." },
  claimVerdicts: ["candidate", "refuted", "alternative", "open", "dismissed"],
};

export const LIBRARY_KINDS = [
  ["imported", "Imported texts"],
  ["memo", "Research memos and reports"],
  ["chat", "AI chats"],
];

export const LIBRARY_SCOPES = [
  ["full", "Full text"],
  ["meta", "Metadata"],
  ["authors", "Authors"],
];

export const LIBRARY_RESULTS = [
  { id: "r1", title: "The oiled press", author: "Edith Marren", year: 1976, kind: "imported", opened: 18, snippet: "…one press at least was oiled every Friday for decades after the guild had ceased to meet…" },
  { id: "r2", title: "Oral history of the guild presses", author: "Compiled by the Valley Archive", year: 1971, kind: "imported", opened: 12, snippet: "…We oiled the nearest press every Friday. Nobody asked us to…" },
  { id: "r3", title: "Why one press has no dust", author: "Research memo", year: 2026, kind: "memo", opened: 6, snippet: "…the oiled press in chapter 3 matches the interview, and Marren's 1976 chapter explains the habit…" },
  { id: "r4", title: "A conversation on provincial presses", author: "Henrik Voss", year: 1981, kind: "imported", opened: 5, snippet: "…the press that was oiled was not the nearest one, whatever the compositor remembered…" },
  { id: "r5", title: "Green ink: debt and memory in parish ledgers", author: "Edith Marren", year: 1984, kind: "imported", opened: 9, snippet: "…an oiled press and a green debt are the same kind of fact: kept up after the reason is gone…" },
  { id: "r6", title: "Draft of chapter 3 guild room, ask the model", author: "AI chat", year: 2026, kind: "chat", opened: 2, snippet: "…who else writes about an oiled press as a symbol of the trade?" },
  { id: "r7", title: "The Sewing Frame", author: "Ruth Ellery", year: 1894, kind: "imported", opened: 7, snippet: "…the press nearest the door was oiled, so that a stranger might think the trade alive…" },
  { id: "r8", title: "Valley press accounts, 1920 to 1935", author: "Sofia Brandt", year: 1992, kind: "imported", opened: 3, snippet: "…entries for oiled presses at Pell Street run unbroken to 1931…" },
];

export const SAVED_VIEWS = [
  { id: "v1", name: "Cited by Edith Marren", count: 61, query: "Marren" },
  { id: "v2", name: "Held, not yet harvested", count: 3, query: "press" },
  { id: "v3", name: "Ruth Ellery, every edition", count: 6, query: "Ellery" },
  { id: "v4", name: "Texts that contest the interview", count: 9, query: "interview" },
];

export const FREQUENT_AUTHORS = [
  { name: "Edith Marren", opened: 41 },
  { name: "Joseph Moxon", opened: 29 },
  { name: "Henrik Voss", opened: 17 },
  { name: "Ruth Ellery", opened: 12 },
];

export const RECENT = [
  { title: "Valley press accounts, 1920 to 1935", added: "7 Nov 2026" },
  { title: "The Founder's Year", added: "7 Nov 2026" },
  { title: "Paper and Damp", added: "Last week" },
];
