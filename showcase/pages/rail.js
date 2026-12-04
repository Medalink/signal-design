import { mountLibrary } from "../library.js";
import { nudgeTile } from "../../src/js/index.js";

mountLibrary();

const tile = document.querySelector("[data-rail-arrivals]");
document.querySelector("[data-rail-nudge]").addEventListener("click", () => {
  const count = tile.querySelector(".sd-badge-count");
  const unread = Number(count.textContent) + 1;
  count.textContent = unread;
  tile.setAttribute("aria-label", `OP ${unread} — Operations, unread`);
  nudgeTile(tile);
});
