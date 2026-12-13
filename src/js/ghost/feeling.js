import { plain, REACTION_MOODS } from "./moods.js";
const TEXT_CUES = [
  [/(?:^|\s)(?:x|X)D+\b|\b(?:lol+|lmao+|lmfao|rofl|haha+|hehe+|ahah+)\b/gi, "laughing"],
  [/<3|\b(?:ily|love (?:you|u|it|this))\b/gi, "love"],
  [/(?:^|\s):-?[oO0](?=\s|$)|\b(?:omg|wow+|whoa+|no way)\b/gi, "surprised"],
  [/(?:^|\s):'?-?\((?=\s|$)|\b(?:sad|sorry|miss you)\b/gi, "sad"],
  [/\b(?:yay+|woo+|congrats|congratulations|let'?s go+)\b/gi, "celebrate"],
  [/\b(?:thanks|thank you|thx|ty|nice|great|perfect)\b/gi, "approve"],
  [/>:-?\(|\b(?:ugh+|wtf|argh+)\b/gi, "annoyed"],
  [/(?:^|\s)[:=]-?[)D](?=\s|$)|(?:^|\s)\^_?\^(?=\s|$)/g, "happy"],
];
const EMOJI_CUE = new RegExp(
  [...REACTION_MOODS.keys()]
    .sort((a, b) => b.length - a.length)
    .map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "gu",
);
export function moodForText(text) {
  const t = plain(text);
  const cues = [
    ...Array.from(t.matchAll(EMOJI_CUE), (m) => [m.index, REACTION_MOODS.get(m[0])]),
    ...TEXT_CUES.flatMap(([re, mood]) => Array.from(t.matchAll(re), (m) => [m.index, mood])),
  ];
  return cues.reduce((last, cue) => (!last || cue[0] >= last[0] ? cue : last), null)?.[1] ?? null;
}
