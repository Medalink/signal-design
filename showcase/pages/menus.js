import { mountLibrary } from "../library.js";
import { toast } from "../../src/js/index.js";
import { mountToastDemo } from "../toast-demo.js";

mountLibrary();
mountToastDemo();

const due = document.querySelectorAll('#row-menu [role="menuitemradio"]');
document.querySelector("#row-menu [data-sd-copy]").dataset.sdCopy = new URL("#components-menu-and-popover", location.href).href;
document.querySelector("[data-show-due]").addEventListener("click", () => {
  toast(document.querySelector('#row-menu [role="menuitemradio"][aria-checked="true"]').textContent);
});
const reminder = document.querySelector("#reminder-form");
reminder.addEventListener("submit", () => {
  toast("Reminder set for " + reminder.querySelector("input").value.replace("T", " "));
});
for (const option of due) {
  option.addEventListener("click", () => {
    for (const item of due) item.setAttribute("aria-checked", String(item === option));
  });
}
