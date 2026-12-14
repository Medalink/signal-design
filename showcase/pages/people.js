import { mountLibrary } from "../library.js";
import { mountWorstData } from "../worst-case.js";

mountLibrary();
mountWorstData("people");

for (const button of document.querySelectorAll("#conversation-roster .sd-roster-head button")) {
  const list = button.closest(".sd-roster-group").querySelector("ul");
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    list.hidden = !open;
    const more = list.parentElement.querySelector(".sd-roster-more");
    if (more) more.hidden = !open;
  });
}
