import { mountLibrary } from "../library.js";

mountLibrary();

for (const [index, grid] of document.querySelectorAll(".sd-heatgrid").entries()) {
  const buttons = grid.querySelectorAll("button");
  if (!buttons.length) continue;
  const details = document.createElement("section");
  details.className = "sd-panel sd-stack mt-3";
  details.id = "grid-details-" + index;
  details.hidden = true;
  details.setAttribute("aria-live", "polite");
  grid.after(details);

  function show(button) {
    const current = grid.querySelector('[aria-expanded="true"]');
    current?.setAttribute("aria-expanded", "false");
    details.hidden = !button || button === current;
    if (details.hidden) return;
    button.setAttribute("aria-expanded", "true");
    const title = document.createElement("h3");
    title.className = "sd-label sd-label-strong";
    const lane = button.closest(".sd-heatgrid-lane");
    title.textContent = button.querySelector(":scope > b")?.textContent ?? lane.querySelector(".sd-heatgrid-lane-name b").textContent;
    const lines = [];
    if (button.matches(".sd-heatgrid-lane-name")) {
      lines.push(lane.querySelector(".sd-heatgrid-pool").ariaLabel);
      for (const job of lane.querySelectorAll("button.sd-heatgrid-unit")) lines.push(job.ariaLabel);
    } else if (button.matches(".sd-heatgrid-entry")) {
      lines.push(button.querySelector(".sd-meter").ariaLabel);
      for (const stat of button.querySelectorAll(":scope > span > span")) lines.push(stat.textContent);
    } else {
      lines.push(button.ariaLabel, button.dataset.status);
    }
    details.replaceChildren(title, ...lines.filter(Boolean).map((line) => {
      const row = document.createElement("p");
      row.textContent = line;
      return row;
    }));
  }

  for (const button of buttons) {
    button.setAttribute("aria-controls", details.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => show(button));
    button.addEventListener("keydown", (event) => {
      if (event.key === "Escape") show(null);
    });
  }
}
