import { icon } from "../src/js/icons.js";
import { LIBRARY, catalogGroup } from "./pages.js";
import { WIDTH, specimen } from "./wall-specimens.js";

const first = ["charts", "buttons", "globe", "messages", "fields", "badges", "art", "machine", "choices"];

function tile(page) {
  const group = catalogGroup(page);
  return `      <article class="wall-tile" data-page="${page.id}" data-group="${group}" style="--span: ${WIDTH[page.id] ?? 1}">
        <h3 class="wall-tile-title">
          <a href="./${page.file}" data-sd-prefetch>${page.title}<span class="wall-category">${group}</span>${icon("arrow-right")}</a>
        </h3>
        <div class="wall-tile-body">${specimen(page)}</div>
      </article>`;
}

export function homeWall() {
  const rank = new Map(first.map((id, index) => [id, index]));
  const pages = [...LIBRARY].sort((a, b) => (rank.get(a.id) ?? first.length) - (rank.get(b.id) ?? first.length));
  const groups = ["All", ...new Set(LIBRARY.map(catalogGroup))];
  const filters = groups.map((name, i) =>
    `<button type="button" aria-pressed="${!i}" data-wall-group="${name}">${name}${!i ? ` <span class="sd-count">${pages.length}</span>` : ""}</button>`,
  );
  const options = groups.map((name) => `<option value="${name}">${name === "All" ? `All ${pages.length}` : name}</option>`);
  return `  <div class="home-wall">
    <div class="wall-bar">
      <div class="sd-nav wall-groups" role="group" aria-label="Component groups">${filters.join("")}</div>
      <label class="wall-select"><span class="sd-field-label">Group</span><select>${options.join("")}</select></label>
      <div class="sd-seg sd-seg-inline wall-view" role="group" aria-label="Catalog view">
        <label data-sd-tip="Grid"><input type="radio" name="catalog-view" value="grid" aria-label="Grid" checked><svg class="sd-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg></label>
        <label data-sd-tip="List"><input type="radio" name="catalog-view" value="list" aria-label="List">${icon("list-bullet")}</label>
      </div>
    </div>
    <p class="sd-sr-only wall-count" role="status"></p>
    <div class="wall-grid" data-sd-check-ignore="primary">
${pages.map(tile).join("\n")}
    </div>
  </div>`;
}
