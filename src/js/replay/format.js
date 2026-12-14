export const count = value => value == null ? "Unknown" : value.toLocaleString("en-US");
export const percent = value => Number.isFinite(value) ? (value * 100).toFixed(1) + "%" : "—";
export const fixed = value => value == null ? "—" : value.toFixed(2);
export const runDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const piece = text => text === "" ? "∅" : text.trim() || (text.includes("\n") ? "↵" : "␣");
export const expertName = id => "E" + String(id).padStart(3, "0");
export const amount = expert => expert.hits != null ? `×${count(expert.hits)}` : percent(expert.weight);
export const strongLayer = (run, row) => run.windows ? !row.missing : row.kind === run.model.kinds[1];
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const pressed = (button, value) => button.setAttribute("aria-pressed", String(value));
export function field(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function contextCounts(run, token) {
  const output = run.firstStep != null && token ? token.step - run.firstStep + 1 : run.output;
  const fresh = run.input == null ? null : run.input - (run.cached ?? 0);
  const total = run.input == null || output == null ? null : run.input + output;
  return { output, fresh, total };
}

export function missingBefore(tokens, i) {
  return i > 0 && tokens[i].step !== tokens[i - 1].step + 1;
}
