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
  { id: "src-1", title: "A manual of hand bookbinding", detail: "Chapter 4, sewing on tapes", fit: "Matches the sewing in chapter 6" },
  { id: "src-2", title: "Railways and the small valley town", detail: "Timetables, 1894 to 1951", fit: "Supports the nine o'clock train" },
];

export const HISTORY = [
  { id: "h-1", title: "Autosaved", when: "Today, 10:42", words: 270 },
  { id: "h-2", title: "Accepted a suggestion", when: "Today, 09:15", words: 498 },
  { id: "h-3", title: "Autosaved", when: "Yesterday, 17:03", words: 471 },
];
