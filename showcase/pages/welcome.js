import { mountLibrary } from "../library.js";
import { toast } from "../../src/js/index.js";

mountLibrary();

for (const welcome of document.querySelectorAll(".sd-welcome")) {
  for (const label of welcome.querySelectorAll(".sd-welcome-labels button")) {
    label.addEventListener("click", () => {
      label.setAttribute("aria-pressed", String(label.getAttribute("aria-pressed") !== "true"));
    });
  }
  welcome.querySelector(".sd-btn-primary").addEventListener("click", () => {
    welcome.closest("dialog")?.close();
    const picked = [...welcome.querySelectorAll('.sd-welcome-labels [aria-pressed="true"]')].map((b) => b.textContent.trim());
    toast(picked.length ? "Joined with " + picked.join(", ") : "Joined without labels");
  });
}
