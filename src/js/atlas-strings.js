import { atlasLabels } from "./atlas-labels.js";

export const atlasStrings = Object.freeze({
  ...atlasLabels,
  view: "View",
  preset: "Preset",
  search: "Search",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  fit: "Fit all",
  read: "Read",
  close: "Clear selection",
  showMore: "Show more",
  sweep: "Sweep",
  links: "Links",
  previous: "Previous passages",
  next: "Next passages",
  sequentialReading: "Sequential reading",
  selectedPassage: "Selected passage",
  weight: "Link weight",
  loading: "Loading…",
  unavailable: "Text unavailable",
  searching: (n, format) => "Searching… " + format(n) + " so far",
  readMatches: (n, format) => "In text read so far: " + format(n),
  noMatches: "0 matches",
  matches: (n, format) => format(n) + (n === 1 ? " match" : " matches"),
  linkedPassages: (n, format) => "Linked passages (" + format(n) + ")",
  announcement: (name, n, format) => name + ", " + format(n) + (n === 1 ? " linked passage" : " linked passages"),
  canvas: (name, view) => name + " · " + view + ". Arrow keys to navigate, Enter to select, Escape to clear, + and − to zoom, 0 to fit.",
  emptySection: name => name + " (empty)",
  chapter: name => "Chapter " + name,
  linksFrom: (n, name, format) => format(n) + (n === 1 ? " link from " : " links from ") + name,
  linkCount: (n, format) => format(n) + (n === 1 ? " link" : " links"),
  from: "From",
  to: "To",
  crossing: "Crossing",
  otherDivisions: "Other divisions",
  linksPerUnit: "Links per unit",
  selected: "Selected",
  direct: "Direct",
  twoHops: "Two hops",
  directCount: (n, format) => format(n) + " direct",
  twoHopsCount: (n, format) => format(n) + " two hops",
  distance: "Distance in characters",
  linksShown: (shown, total, format) => format(shown) + " of " + format(total) + " links shown",
  linksPerPassage: "Links per passage",
  linksPerCell: "Links per cell",
});

export function atlasLanguage({ strings, locale } = {}) {
  const requested = locale?.trim() || globalThis.document?.documentElement?.lang?.trim();
  let tag;
  if (requested) {
    try {
      [tag] = Intl.getCanonicalLocales(requested.replaceAll("_", "-"));
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  const number = new Intl.NumberFormat(tag).format;
  const compact = new Intl.NumberFormat(tag, { notation: "compact" }).format;
  const warned = new Set();
  function t(key, ...args) {
    const fallback = atlasStrings[key];
    if (strings && Object.hasOwn(strings, key)) {
      try {
        const entry = strings[key];
        if (typeof entry === typeof fallback) {
          const value = typeof fallback === "function" ? entry(...args, number) : entry;
          if (typeof value === "string") return value;
        }
      } catch {}
      if (!warned.has(key)) {
        warned.add(key);
        console.warn("Invalid Atlas translation for " + key + ". Using English.");
      }
    }
    return typeof fallback === "function" ? fallback(...args, number) : fallback;
  }
  return { t, number, compact };
}
