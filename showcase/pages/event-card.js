import { mountLibrary } from "../library.js";

mountLibrary();

const mark = document.querySelector(".sd-event-card-rsvp svg");
for (const answers of document.querySelectorAll(".sd-event-card-rsvp")) {
  const indicator = answers.querySelector("svg") ?? mark.cloneNode(true);
  const count = answers.closest(".sd-event-card").querySelector(".sd-event-card-count");
  answers.addEventListener("change", () => {
    const selected = answers.querySelector('[aria-pressed="true"]');
    selected.prepend(indicator);
    const going = Number(answers.dataset.going) + Number(selected === answers.children[0]);
    const maybe = Number(answers.dataset.maybe) + Number(selected === answers.children[1]);
    count.textContent = going + " going" + (maybe ? " · " + maybe + " maybe" : "");
  });
}
