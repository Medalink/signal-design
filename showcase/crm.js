import { init } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";

init();

// The page's own icon slots: data-icon on a button, badge or link.
for (const el of document.querySelectorAll("[data-icon]")) {
  if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
}

// The tabs switch the record's panels; init() keeps aria-selected current.
const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
const showPanel = (index) => {
  tabs.forEach((tab, i) => tab.setAttribute("aria-selected", String(i === index)));
  panels.forEach((panel, i) => {
    if (panel) panel.hidden = i !== index;
  });
};
tabs.forEach((tab, i) => tab.addEventListener("click", () => showPanel(i)));

// "Show 3 upcoming activities" folds the rest of the upcoming group.
const more = document.querySelector("[data-crm-more]");
more.addEventListener("click", () => {
  const open = more.getAttribute("aria-expanded") === "true";
  for (const row of document.querySelectorAll("[data-crm-extra]")) row.hidden = open;
  more.setAttribute("aria-expanded", String(!open));
  more.textContent = open ? "Show 3 upcoming activities" : "Hide upcoming activities";
});

// The Filters seg narrows the activity rows by kind.
const KINDS = { all: null, email: ["email"], meeting: ["meeting"], file: ["file"], note: ["note"], task: ["task"] };
const filter = document.querySelector("[data-crm-filter]");
filter.addEventListener("click", (event) => {
  const button = event.target.closest("[data-value]");
  if (!button) return;
  const kinds = KINDS[button.dataset.value];
  for (const row of document.querySelectorAll("#crm-panel-activity .crm-row[data-kind]")) {
    row.hidden = !!kinds && !kinds.includes(row.dataset.kind);
  }
});