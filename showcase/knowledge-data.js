/**
 * The Bible study graph's data, curated from Publighter's desktop seeds
 * (store/library/truth/seed.rs, truth/opposition/seed.rs), the debate its
 * examples/perf/debate_exercise.rs builds on them, and the quote
 * checks its exercises expect. Every quote, place and verdict below is the
 * one those seeds write; the wrong quotes are the seeds' own and fail here
 * as they fail there.
 *
 * Coordinates are canvas pixels at zoom 1, the card's top-left corner.
 */

export const KINDS = [
  { id: "passage", label: "Passages", one: "Passage", icon: "book" },
  { id: "person", label: "People", one: "Person", icon: "person" },
  { id: "claim", label: "Claims", one: "Claim", icon: "check" },
  { id: "question", label: "Questions", one: "Question", icon: "help" },
  { id: "argument", label: "Arguments", one: "Argument", icon: "comment" },
  { id: "source", label: "Sources", one: "Source", icon: "file" },
  { id: "edition", label: "Editions", one: "Edition", icon: "bookmark" },
  { id: "note", label: "Notes", one: "Note", icon: "write" },
];

/** Labels and tones from the desktop app's truth/labels.ts. */
export const VERDICT = {
  canon: { label: "Canon", gloss: "The answer this book accepts", tone: "success" },
  candidate: { label: "Candidate", gloss: "Not yet judged by the author", tone: null },
  refuted: { label: "Refuted", gloss: "Argued against and set aside", tone: "danger" },
  alternative: { label: "Alternative", gloss: "A rival view the book reports without accepting it", tone: "accent" },
  open: { label: "Open", gloss: "Left undecided until more is known", tone: "warning" },
};

export const BASIS = {
  attributed: { label: "Attributed", gloss: "Held by the people quoted below" },
  own: { label: "Our own claim", gloss: "The author's own position" },
  hypothetical: { label: "Hypothetical", gloss: "No known holder" },
};

export const ARGUMENT = {
  supports: { label: "Supports", gloss: "Argues for it", tone: "success" },
  rebuts: { label: "Rebuts", gloss: "Argues against it", tone: "danger" },
  undercuts: { label: "Undercuts", gloss: "Doubts the evidence for it", tone: "warning" },
};

export const STANCE = {
  supports: { label: "Supports", tone: "success" },
  contradicts: { label: "Contradicts", tone: "danger" },
};

export const CHECK = {
  exact: { label: "Quote matches", tone: "success" },
  elsewhere: { label: "Quote is in a different place", tone: "warning" },
  notFound: { label: "Quote not found", tone: "danger" },
};

export const CONFLICT = {
  contradicted: { label: "Sources contradict each other", tone: "danger" },
  rank: { label: "A higher-ranked edition reads differently", tone: "warning" },
  quoteFailed: { label: "Quote does not match its source", tone: "danger" },
};

export const CLUSTERS = [
  { id: "matthew", title: "Matthew 1", x: 0, y: 0, meta: "Base edition: SBL Greek New Testament" },
  { id: "john", title: "1 John 5", x: 0, y: 820, meta: "Base edition: American Standard Version 1901" },
  { id: "hebrews", title: "Who wrote Hebrews?", x: 1040, y: 0, meta: "A debate with a real unknown" },
  { id: "editions", title: "Editions", x: 1040, y: 1560, meta: "What each license allows" },
];

const KJV = "King James Version 1769";
const KJV_HEBREWS = "King James Version";
const ASV = "American Standard Version 1901";
const SBL = "SBL Greek New Testament";
const PLAIN = "Hebrews in Plain English (Reading Group draft, 2026)";
const HISTORY = "Church History · Nicene and Post-Nicene Fathers, series 2, volume 1 (McGiffert, 1890)";
const MODESTY = "On Modesty · Ante-Nicene Fathers, volume 4 (Thelwall, 1885)";
const OWEN = "Commentary on Hebrews, translator's preface · Calvin Translation Society (Owen, 1853)";

const at = (cluster, col, row) => {
  const c = CLUSTERS.find((k) => k.id === cluster);
  return { cluster, x: c.x + col * 300, y: c.y + 70 + row * 240 };
};

export const NODES = [
  {
    id: "mt-1-1", kind: "passage", title: "Matthew 1:1", ...at("matthew", 0, 0),
    readings: [
      [SBL, "Βίβλος γενέσεως Ἰησοῦ Χριστοῦ υἱοῦ Δαυὶδ υἱοῦ Ἀβραάμ.", "grc"],
      [ASV, "The book of the generation of Jesus Christ, the son of David, the son of Abraham."],
      [KJV, "The book of the generation of Jesus Christ, the son of David, the son of Abraham."],
    ],
  },
  {
    id: "mt-1-16", kind: "passage", title: "Matthew 1:16", ...at("matthew", 1, 0),
    readings: [
      [SBL, "Ἰακὼβ δὲ ἐγέννησεν τὸν Ἰωσὴφ τὸν ἄνδρα Μαρίας, ἐξ ἧς ἐγεννήθη Ἰησοῦς ὁ λεγόμενος Χριστός.", "grc"],
      [ASV, "and Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."],
      [KJV, "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."],
    ],
  },
  {
    id: "mt-1-17", kind: "passage", title: "Matthew 1:17", ...at("matthew", 2, 0),
    readings: [
      [ASV, "So all the generations from Abraham unto David are fourteen generations; and from David unto the carrying away to Babylon fourteen generations; and from the carrying away to Babylon unto the Christ fourteen generations."],
      [KJV, "So all the generations from Abraham to David are fourteen generations; and from David until the carrying away into Babylon are fourteen generations; and from the carrying away into Babylon unto Christ are fourteen generations."],
    ],
  },
  { id: "joseph", kind: "person", title: "Joseph", ...at("matthew", 0, 1), text: "Husband of Mary, named in the genealogy of Matthew 1." },
  {
    id: "joseph-husband", kind: "claim", title: "Joseph was the husband of Mary.", ...at("matthew", 1, 1),
    verdict: "canon", basis: "own", fact: ["Husband of", "Mary"],
    evidence: [
      { kind: "citation", stance: "supports", quote: "τὸν ἄνδρα Μαρίας", lang: "grc", source: `Matthew 1:16 · ${SBL}`, check: "exact" },
      { kind: "citation", stance: "supports", quote: "Jacob begat Joseph the husband of Mary", source: `Matthew 1:16 · ${KJV}`, check: "exact" },
    ],
  },
  {
    id: "jesus-called-christ", kind: "claim", title: "Jesus is called Messiah in Matthew's genealogy.", ...at("matthew", 2, 1),
    verdict: "canon", basis: "own", fact: ["Son called", "Messiah"],
    evidence: [
      {
        kind: "citation", stance: "supports", quote: "of whom was born Jesus, who is called Messiah", source: `Matthew 1:16 · ${KJV}`, check: "notFound",
        detail: `A changed word: the ${KJV} reads “who is called Christ” at Matthew 1:16.`,
      },
    ],
    conflicts: ["quoteFailed"],
  },
  {
    id: "fourteen-generations", kind: "claim", title: "Matthew counts fourteen generations from Abraham to David and fourteen from the exile to Christ.", ...at("matthew", 1, 2),
    verdict: "canon", basis: "own", fact: ["Genealogy", "three sets of fourteen"],
    evidence: [
      {
        kind: "citation", stance: "supports", quote: "from Abraham to David are fourteen generations; and from the carrying away into Babylon unto Christ are fourteen generations", source: `Matthew 1:17 · ${KJV}`, check: "notFound",
        detail: "A dropped clause: the verse runs “and from David until the carrying away into Babylon are fourteen generations” between the two halves of the quote.",
      },
      { kind: "attestation", quote: "David's name adds to 14 in Hebrew numerals (4 + 6 + 4); the structure is deliberate.", source: "Your own attestation" },
    ],
    conflicts: ["quoteFailed"],
  },

  {
    id: "1jn-5-7", kind: "passage", title: "1 John 5:7", ...at("john", 0, 0),
    readings: [
      [ASV, "And it is the Spirit that beareth witness, because the Spirit is the truth."],
      [KJV, "For there are three that bear record in heaven, the Father, the Word, and the Holy Ghost: and these three are one."],
    ],
  },
  {
    id: "1jn-5-8", kind: "passage", title: "1 John 5:8", ...at("john", 1, 0),
    readings: [
      [ASV, "For there are three who bear witness, the Spirit, and the water, and the blood: and the three agree in one."],
      [KJV, "And there are three that bear witness in earth, the spirit, and the water, and the blood: and these three agree in one."],
    ],
  },
  { id: "first-john", kind: "source", title: "First Epistle of John", ...at("john", 2, 0), text: "A New Testament letter; chapter 5 is the passage in question." },
  {
    id: "johannine-comma", kind: "claim", title: "1 John 5:7 names three heavenly witnesses: the Father, the Word and the Holy Ghost.", ...at("john", 0, 1),
    verdict: "canon", basis: "own", fact: ["Text", "includes the three heavenly witnesses"],
    evidence: [
      { kind: "citation", stance: "supports", quote: "there are three that bear record in heaven, the Father, the Word, and the Holy Ghost", source: `1 John 5:7 · ${KJV}`, check: "exact" },
      { kind: "citation", stance: "contradicts", quote: "And it is the Spirit that beareth witness", source: `1 John 5:7 · ${ASV}`, check: "exact" },
    ],
    conflicts: ["rank", "contradicted"],
  },
  {
    id: "spirit-is-truth", kind: "claim", title: "The Spirit is called the truth in 1 John 5.", ...at("john", 1, 1),
    verdict: "candidate", basis: "own", fact: ["Spirit", "is the truth"],
    evidence: [
      {
        kind: "citation", stance: "supports", quote: "it is the Spirit that beareth witness, because the Spirit is the truth", source: `1 John 5:7 · ${KJV}`, check: "notFound",
        detail: `Cited to the wrong edition: the words are in the ${ASV}.`,
      },
    ],
    conflicts: ["quoteFailed"],
  },
  {
    id: "witness-in-earth", kind: "claim", title: "Three bear witness in earth: the spirit, the water and the blood.", ...at("john", 2, 1),
    verdict: "candidate", basis: "own", fact: ["Witnesses", "in earth"],
    evidence: [
      {
        kind: "citation", stance: "supports", quote: "three that bear witness in earth, the spirit, and the water, and the blood", source: `1 John 5:7 · ${KJV}`, check: "elsewhere",
        detail: "Cited to the wrong verse: the words are at 1 John 5:8.",
      },
    ],
    conflicts: ["quoteFailed"],
  },

  {
    id: "heb-1-1", kind: "passage", title: "Hebrews 1:1-2", ...at("hebrews", 0, 0),
    readings: [
      [KJV_HEBREWS, "God, who at sundry times and in divers manners spake in time past unto the fathers by the prophets, Hath in these last days spoken unto us by his Son, whom he hath appointed heir of all things, by whom also he made the worlds;"],
      [PLAIN, "Long ago God spoke to our ancestors in many parts and in many ways through the prophets. In these last days he has spoken to us through a Son, whom he made heir of everything and through whom he made the ages."],
    ],
  },
  {
    id: "who-wrote-hebrews", kind: "question", title: "Who wrote Hebrews?", ...at("hebrews", 1, 0),
    status: "open",
    text: "Argued for 1,800 years. Origen reports that some named Clement of Rome and others Luke; Calvin supposed one of the two.",
    missing: ["A manuscript or early source naming the author"],
  },
  {
    id: "heb-13-22", kind: "passage", title: "Hebrews 13:22-25", ...at("hebrews", 2, 0),
    readings: [
      [KJV_HEBREWS, "And I beseech you, brethren, suffer the word of exhortation: for I have written a letter unto you in few words. Know ye that our brother Timothy is set at liberty; with whom, if he come shortly, I will see you. Salute all them that have the rule over you, and all the saints. They of Italy salute you. Grace be with you all. Amen."],
    ],
  },
  {
    id: "heb-2-3", kind: "passage", title: "Hebrews 2:3", ...at("hebrews", 3, 0),
    readings: [
      [KJV_HEBREWS, "How shall we escape, if we neglect so great salvation; which at the first began to be spoken by the Lord, and was confirmed unto us by them that heard him;"],
      [PLAIN, "how will we escape if we neglect so great a salvation? It was first announced by the Lord, and those who heard him confirmed it to us,"],
    ],
  },
  {
    id: "note-1-1", kind: "note", title: "On 1:1-2", ...at("hebrews", 4, 0),
    text: "Hebrews opens without a greeting or a name. Paul's letters begin by naming their sender, but this one begins with God speaking, first by the prophets and now by a Son. The missing name is one reason the early churches could not agree on who wrote it.",
    source: "Study Notes on Hebrews (Reading Group, 2026)",
  },

  {
    id: "paul", kind: "claim", title: "Paul wrote Hebrews.", ...at("hebrews", 0, 1),
    verdict: "refuted", basis: "attributed",
    evidence: [
      { kind: "holder", holder: "The Eastern church", quote: "the Eastern Church acknowledge Paul as the Author", source: `${OWEN} · the early witnesses`, check: "exact" },
      { kind: "holder", holder: "Eusebius of Caesarea", quote: "Paul's fourteen epistles are well known and undisputed", source: `${HISTORY} · 3.3.5`, check: "exact" },
    ],
  },
  {
    id: "barnabas", kind: "claim", title: "Barnabas wrote Hebrews.", ...at("hebrews", 1, 1),
    verdict: "alternative", basis: "attributed",
    evidence: [
      { kind: "holder", holder: "Tertullian", quote: "an Epistle to the Hebrews under the name of Barnabas", source: `${MODESTY} · chapter 20`, check: "exact" },
      {
        kind: "holder", holder: "Tertullian", quote: "the Epistle to the Hebrews was written by Barnabas, as Tertullian says", source: `${MODESTY} · chapter 20`, check: "notFound",
        detail: "Copied from a secondary book, so the wording is not Tertullian's. The primary-source quote above passes, and it is what keeps this position an alternative.",
      },
    ],
  },
  {
    id: "apollos", kind: "claim", title: "Apollos wrote Hebrews.", ...at("hebrews", 2, 1),
    verdict: "alternative", basis: "attributed",
    evidence: [
      { kind: "holder", holder: "Martin Luther", quote: "Luther, indeed, ascribed it to Apollos", source: `${OWEN} · modern opinion`, check: "exact" },
    ],
  },
  {
    id: "nobody-knows", kind: "claim", title: "Nobody knows who wrote Hebrews.", ...at("hebrews", 3, 1),
    verdict: "open", basis: "attributed",
    evidence: [
      { kind: "holder", holder: "Origen", quote: "But who wrote the epistle, in truth, God knows", source: `${HISTORY} · 6.25.14`, check: "exact" },
    ],
  },
  {
    id: "companion", kind: "claim", title: "A companion of Paul whose name is lost wrote Hebrews.", ...at("hebrews", 4, 1),
    verdict: "candidate", basis: "hypothetical",
    text: "A hypothetical position cannot be credited to a person, and it cannot become canon.",
  },

  {
    id: "tradition", kind: "argument", title: "The church has always handed the epistle down as Paul's.", ...at("hebrews", 0, 2),
    argument: "supports",
    evidence: [
      { kind: "holder", holder: "Origen", quote: "For not without reason have the ancients handed it down as Paul's", source: `${HISTORY} · 6.25.13`, check: "exact" },
    ],
  },
  {
    id: "style", kind: "argument", title: "A different hand wrote this Greek, so the tradition does not show it was Paul's.", ...at("hebrews", 1, 2),
    argument: "undercuts",
  },
  {
    id: "no-man", kind: "argument", title: "Paul claimed to have his gospel from no man, and this author did not.", ...at("hebrews", 2, 2),
    argument: "rebuts",
  },
  {
    id: "note-2-3", kind: "note", title: "On 2:3", ...at("hebrews", 3, 2),
    text: "The writer says the message was confirmed to us by those who heard the Lord. That puts the author in the generation after the apostles, which is hard to square with Paul's insistence in Galatians 1 that he received his gospel directly and not from men.",
    source: "Study Notes on Hebrews (Reading Group, 2026)",
  },

  {
    id: "ancients", kind: "claim", title: "The ancients handed Hebrews down as Paul's.", ...at("hebrews", 0, 3),
    verdict: "candidate", basis: "attributed",
  },
  {
    id: "purer-greek", kind: "claim", title: "The epistle's Greek is purer than the apostle's own.", ...at("hebrews", 1, 3),
    verdict: "candidate", basis: "own",
    evidence: [
      { kind: "citation", stance: "supports", quote: "its diction is purer Greek", source: `${HISTORY} · 6.25.11`, check: "exact" },
    ],
  },
  {
    id: "heard-the-lord", kind: "claim", title: "The author says the message came to him from those who heard the Lord.", ...at("hebrews", 2, 3),
    verdict: "candidate",
    evidence: [
      { kind: "citation", stance: "supports", quote: "was confirmed unto us by them that heard him", source: `Hebrews 2:3 · ${KJV_HEBREWS}`, check: "exact" },
    ],
  },

  { id: "eastern-church", kind: "person", as: "School", title: "The Eastern church", ...at("hebrews", 0, 4), text: "The early Eastern churches, as Owen's preface reports them." },
  { id: "eusebius", kind: "person", title: "Eusebius of Caesarea", ...at("hebrews", 1, 4), text: "Wrote Church History, which quotes Origen on Hebrews in book 6, chapter 25." },
  { id: "origen", kind: "person", title: "Origen", ...at("hebrews", 2, 4), text: "Quoted by Eusebius in Church History 6.25." },
  { id: "tertullian", kind: "person", title: "Tertullian", ...at("hebrews", 3, 4), text: "Wrote On Modesty, which names Barnabas in chapter 20." },
  { id: "luther", kind: "person", title: "Martin Luther", ...at("hebrews", 4, 4), text: "Quoted in Owen's preface to Calvin's commentary." },

  { id: "owen", kind: "source", title: "Commentary on Hebrews, translator's preface", ...at("hebrews", 0, 5), text: "John Owen, Calvin Translation Society, 1853.", meta: [["Edition", "Calvin Translation Society (Owen, 1853)"], ["Online", "ccel.org"]] },
  { id: "church-history", kind: "source", title: "Church History", ...at("hebrews", 1.5, 5), text: "Eusebius of Caesarea, translated by McGiffert, 1890.", meta: [["Edition", "Nicene and Post-Nicene Fathers, series 2, volume 1 (McGiffert, 1890)"], ["Online", "newadvent.org"]] },
  { id: "on-modesty", kind: "source", title: "On Modesty", ...at("hebrews", 3, 5), text: "Tertullian, translated by Thelwall, 1885.", meta: [["Edition", "Ante-Nicene Fathers, volume 4 (Thelwall, 1885)"], ["Online", "newadvent.org"]] },

  { id: "kjv", kind: "edition", title: KJV, ...at("editions", 0, 0), text: "The King James text of the Matthew and 1 John studies.", meta: [["Rank", "3rd for Matthew, 2nd for 1 John"]] },
  { id: "asv", kind: "edition", title: ASV, ...at("editions", 1, 0), text: "The 1901 American revision of the English Revised Version.", meta: [["Rank", "2nd for Matthew, 1st for 1 John"]] },
  { id: "sblgnt", kind: "edition", title: SBL, ...at("editions", 2, 0), text: "The Greek text the Matthew study ranks first.", meta: [["Language", "Greek"], ["Rank", "1st for Matthew"]] },
  { id: "web", kind: "edition", title: "World English Bible", ...at("editions", 3, 0), text: "A modern-English update of the 1901 American Standard Version, with Strong's numbers and morphology.", meta: [["License", "Public domain"], ["Where", "Publighter catalog"]] },
  { id: "kjv-hebrews", kind: "edition", title: KJV_HEBREWS, ...at("editions", 0, 1), text: "The Authorized Version of 1611 in its 1769 standard text.", meta: [["License", "Public domain"], ["Text", "eBible.org, eng-kjv2006"], ["Allows", "Redistribution, sale, derivatives, AI"]] },
  { id: "plain", kind: "edition", title: "Hebrews in Plain English", ...at("editions", 1, 1), text: "Reading Group draft, 2026, held by permission.", meta: [["License", "Used by permission"], ["Allows", "Sale and AI; no derivatives"], ["Quotes", "Limited by word count"]] },
  { id: "notes", kind: "edition", title: "Study Notes on Hebrews", ...at("editions", 2, 1), text: "Reading Group, 2026.", meta: [["License", "CC-BY-NC-4.0"], ["Allows", "Free books only, not sold ones"]] },
];

/** [from, to, label, tone]. The tone is a stance or argument kind; most links have none. */
export const LINKS = [
  ["joseph", "mt-1-16", "named in"],
  ["joseph-husband", "joseph", "about"],
  ["joseph-husband", "mt-1-16", "cites", "success"],
  ["joseph-husband", "sblgnt", "quotes", "success"],
  ["jesus-called-christ", "joseph", "about"],
  ["jesus-called-christ", "mt-1-16", "cites", "success"],
  ["jesus-called-christ", "kjv", "quote not found", "danger"],
  ["fourteen-generations", "joseph", "about"],
  ["fourteen-generations", "mt-1-17", "cites", "success"],
  ["fourteen-generations", "kjv", "quote not found", "danger"],
  ["mt-1-1", "sblgnt", "base text"],

  ["first-john", "1jn-5-7", "chapter 5"],
  ["johannine-comma", "first-john", "about"],
  ["johannine-comma", "1jn-5-7", "cites", "success"],
  ["johannine-comma", "kjv", "supports", "success"],
  ["johannine-comma", "asv", "contradicts", "danger"],
  ["spirit-is-truth", "first-john", "about"],
  ["spirit-is-truth", "kjv", "quote not found", "danger"],
  ["spirit-is-truth", "asv", "words are in"],
  ["witness-in-earth", "first-john", "about"],
  ["witness-in-earth", "1jn-5-7", "cites", "success"],
  ["witness-in-earth", "1jn-5-8", "words are in", "warning"],

  ["who-wrote-hebrews", "heb-1-1", "asked at"],
  ["who-wrote-hebrews", "heb-13-22", "asked at"],
  ["paul", "who-wrote-hebrews", "answers"],
  ["barnabas", "who-wrote-hebrews", "answers"],
  ["apollos", "who-wrote-hebrews", "answers"],
  ["nobody-knows", "who-wrote-hebrews", "answers"],
  ["companion", "who-wrote-hebrews", "answers"],
  ["eastern-church", "paul", "holds"],
  ["eusebius", "paul", "holds"],
  ["tertullian", "barnabas", "holds"],
  ["luther", "apollos", "holds"],
  ["origen", "nobody-knows", "holds"],
  ["origen", "tradition", "holds"],
  ["tradition", "paul", "supports", "success"],
  ["tradition", "ancients", "rests on"],
  ["style", "paul", "undercuts", "warning"],
  ["style", "purer-greek", "rests on"],
  ["no-man", "paul", "rebuts", "danger"],
  ["no-man", "heard-the-lord", "rests on"],
  ["heard-the-lord", "heb-2-3", "cites", "success"],
  ["purer-greek", "church-history", "cites", "success"],
  ["note-2-3", "heb-2-3", "on"],
  ["note-1-1", "heb-1-1", "on"],
  ["note-2-3", "notes", "in"],
  ["note-1-1", "notes", "in"],
  ["heb-1-1", "plain", "also in"],
  ["heb-2-3", "plain", "also in"],
  ["heb-13-22", "kjv-hebrews", "read in"],
  ["heard-the-lord", "kjv-hebrews", "quotes", "success"],
  ["eusebius", "church-history", "wrote"],
  ["origen", "church-history", "quoted in"],
  ["tertullian", "on-modesty", "wrote"],
  ["eastern-church", "owen", "quoted in"],
  ["luther", "owen", "quoted in"],
];
