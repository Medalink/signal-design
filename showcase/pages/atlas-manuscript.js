import { BOOK, CHAPTERS, RECORDS, BOOK_TREE, flattenTreeScenes } from "../publighter-data.js";

const scenes = flattenTreeScenes(BOOK_TREE);
const sections = CHAPTERS.map(({ id, title, scenes: chapter }, i) => ({
  id, title, group: "Act " + (Math.floor(i / 2) + 1), shortTitle: "Chapter " + (i + 1),
  units: chapter.map(({ id, title }, j) => ({ id, reference: title, chapter: i + 1, label: String(j + 1), text: scenes.find(scene => scene.id === id)?.excerpt })),
}));
const sceneIds = {
  "r-ines": ["sc-1-1", "sc-2-1", "sc-6-1"],
  "r-tomas": ["sc-1-3", "sc-3-1", "sc-4-1"],
  "r-aunt": ["sc-2-1", "sc-6-2", "sc-6-3"],
  "r-brindle": ["sc-1-1", "sc-1-2", "sc-5-2"],
  "r-pell": ["sc-3-2", "sc-4-3"],
  "r-key": ["sc-1-2", "sc-6-2"],
};
const links = [];
const layers = RECORDS.map(({ id, name, kind, note }, i) => {
  const hits = sceneIds[id].map(unitId => {
    const chapter = CHAPTERS.find(ch => ch.scenes.some(scene => scene.id === unitId));
    const position = chapter.scenes.findIndex(scene => scene.id === unitId);
    return { sectionId: chapter.id, position, unitId, label: chapter.scenes[position].title };
  });
  for (const [j, to] of hits.slice(1).entries()) {
    links.push({ id: id + "/" + j, layerId: id, from: hits[j], to, kind, predicate: name, label: name });
  }
  return { id, label: name, summary: note, hits, slot: i + 1 };
});
export const manuscript = { title: BOOK.title, columns: 4, sections, layers, links };
