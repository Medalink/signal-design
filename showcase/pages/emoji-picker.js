import { mountLibrary } from "../library.js";

mountLibrary();

const standard = document.querySelector("#demo-emoji-picker .sd-emoji-scroll");
const group = document.querySelector("#demo-group-emoji .sd-emoji-scroll");
for (const node of standard.children) group.append(node.cloneNode(true));

for (const picker of document.querySelectorAll(".sd-emoji-picker[popover]")) {
  const search = picker.querySelector("input");
  const categories = [...picker.querySelectorAll(".sd-emoji-cats button")];
  const headings = [...picker.querySelectorAll(".sd-emoji-scroll h3")];
  const footer = picker.querySelector(".sd-emoji-foot");
  const empty = document.createElement("div");
  empty.className = "sd-emoji-empty";
  empty.setAttribute("role", "status");
  empty.hidden = true;
  picker.querySelector(".sd-emoji-scroll").append(empty);

  function filter(category) {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const [i, heading] of headings.entries()) {
      const list = heading.nextElementSibling;
      const active = category === categories[i];
      categories[i].setAttribute("aria-pressed", String(active));
      let matches = 0;
      for (const option of list.children) {
        const text = [heading.textContent, option.ariaLabel, option.textContent].join(" ").toLowerCase();
        option.hidden = category ? !active : !text.includes(query);
        if (!option.hidden) matches++;
      }
      heading.hidden = list.hidden = matches === 0;
      count += matches;
    }
    empty.hidden = count > 0;
    empty.textContent = count ? "" : "No matching emoji";
    picker.querySelector(".sd-emoji-scroll").scrollTop = 0;
  }

  for (const category of categories) {
    category.addEventListener("click", () => {
      search.value = "";
      filter(category);
    });
  }
  search.addEventListener("input", () => filter(search.value.trim() ? null : categories[0]));
  for (const emoji of picker.querySelectorAll(".sd-emoji-grid button:not([data-add])")) {
    emoji.addEventListener("click", () => {
      picker.querySelector(".sd-emoji-grid [aria-current]")?.removeAttribute("aria-current");
      emoji.setAttribute("aria-current", "true");
      emoji.setAttribute("aria-pressed", String(emoji.getAttribute("aria-pressed") !== "true"));
      const icon = document.createElement("span");
      icon.append(emoji.firstChild.cloneNode(true));
      const name = document.createElement(emoji.querySelector("img") ? "code" : "span");
      name.textContent = emoji.ariaLabel;
      footer.replaceChildren(icon, name);
    });
  }
}
