import { bibleData } from "./atlas-assets.js";

const genres = [
  [4, "Law"], [16, "History"], [21, "Poetry"], [26, "Major Prophets"], [38, "Minor Prophets"],
  [42, "Gospels"], [43, "Acts"], [56, "Paul's Letters"], [64, "General Letters"], [65, "Revelation"],
];

export async function bibleSpec() {
  const { books, links } = await bibleData();
  const chapters = [], unitChapter = [];
  const sections = books.map(([title, text], i) => {
    const units = [];
    text.forEach((verses, j) => {
      const chapter = { sectionId: title, start: units.length, end: units.length + verses.length - 1, label: title + " " + (j + 1), degree: 0 };
      chapters.push(chapter);
      verses.forEach((text, k) => {
        unitChapter.push(chapter);
        units.push({
          id: chapter.label + ":" + (k + 1), chapter: j + 1, label: String(k + 1),
          text: text.replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim(),
        });
      });
    });
    const group = genres.find(([end]) => i <= end)[1];
    return { id: title, title, group, division: i < 39 ? "Old Testament" : "New Testament", units };
  });
  for (let i = 0; i < links.from.length; i++) {
    unitChapter[links.from[i]].degree++;
    unitChapter[links.to[i]].degree++;
  }
  const connected = {
    id: "connected", label: "Most connected chapters", tone: "extra",
    spans: chapters.sort((a, b) => b.degree - a.degree).slice(0, 60).map(({ sectionId, start, end, label }, i) =>
      ({ sectionId, start, end, label, callout: i < 4 })),
  };

  function occurrences(label, slot, pattern) {
    const hits = [];
    for (const section of sections) {
      section.units.forEach(({ text }, position) => {
        for (const match of text.matchAll(pattern)) {
          hits.push({ sectionId: section.id, position, term: match[0], offset: match.index });
        }
      });
    }
    return { id: label, label, slot, hits };
  }
  const names = occurrences("Names of Christ", 1, /\b(?:Jesus|Christ|Messiah|Messias|Lamb|Son of man|Son of God|Saviour|Redeemer|Holy One of Israel|Immanuel|Emmanuel|Prince of Peace|Son of David|King of kings|Lord of lords|the Anointed|the Branch|Good Shepherd|the Word of God|the Lord's anointed|Alpha and Omega)\b/gi);
  const themes = ["Covenant", "Faith", "Grace", "Justice", "Spirit"].map((name, i) =>
    occurrences(name, i + 1, new RegExp("\\b" + name + "\\b", "gi")));
  const entities = ["Moses", "David", "Isaiah", "Jesus", "Paul", "Jerusalem"].map((name, i) =>
    occurrences(name, i + 1, name === "Isaiah" ? /\b(?:Isaiah|Esaias)\b/gi : new RegExp("\\b" + name + "\\b", "gi")));
  return {
    title: "King James Bible", columns: 37, sections, links,
    groups: genres.map(([, label]) => ({ id: label, label })),
    layers: [names, connected, ...themes, ...entities],
    presets: [
      { id: "overview", label: "Overview", activeLayers: [names.id, connected.id] },
      { id: "names", label: "Names", activeLayers: [names.id], sweep: true },
      { id: "chapters", label: "Chapters", activeLayers: [connected.id] },
      { id: "themes", label: "Themes", activeLayers: themes.map(l => l.id) },
      { id: "entities", label: "Entities", activeLayers: entities.map(l => l.id) },
      { id: "genesis", label: "Genesis 1", activeLayers: [], view: { mode: "read", sectionId: "Genesis", zoom: 19 } },
    ],
  };
}
