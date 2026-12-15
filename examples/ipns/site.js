import { initArcs } from "../../src/js/arcs.js";
import { initGlow } from "../../src/js/glow.js";
import { initOrnaments } from "../../src/js/ornaments.js";
import { mountLive } from "./live.js";
import { mountMesh } from "./mesh.js";
import { mountScenes } from "./scenes.js";

mountMesh(document.querySelector(".mesh"));
initOrnaments();
initArcs();
initGlow();
mountScenes();
document.querySelectorAll("[data-live]").forEach(mountLive);

const menu = document.querySelector(".menu");
const form = document.querySelector("form");
const service = form.elements.service;
const message = form.elements.project;
const status = form.querySelector('[role="status"]');
const email = document.querySelector("#email");
const manual = document.querySelector("#manual");
const navigation = document.querySelector("#navigation");

const dialog = document.querySelector("dialog");
const address = form.querySelector(".destination a");
address.href = email.href;
address.textContent = email.textContent;
dialog.querySelector("#close").addEventListener("click", () => dialog.close());

menu.addEventListener("click", () => {
  const opening = menu.getAttribute("aria-expanded") !== "true";
  menu.setAttribute("aria-expanded", String(opening));
  if (opening) navigation.querySelector("a").focus();
});

document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) menu.setAttribute("aria-expanded", "false");
});

document.addEventListener("focusin", (event) => {
  if (!navigation.contains(event.target) && event.target !== menu) menu.setAttribute("aria-expanded", "false");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    menu.setAttribute("aria-expanded", "false");
    menu.focus();
  }
});

const defaultPrompt = message.placeholder;
const topics = new Map();
document.querySelectorAll("[data-prompt]").forEach((section) => {
  const title = section.querySelector("h2, h3").textContent;
  const link = section.querySelector('a[href="#contact"]');
  const option = new Option(title);
  option.dataset.prompt = section.dataset.prompt;
  service.add(option);
  topics.set(link, option);
});

function updateTopic() {
  message.placeholder = service.selectedOptions[0].dataset.prompt || defaultPrompt;
  resetFeedback();
}

service.addEventListener("change", updateTopic);
document.querySelectorAll('a[href="#contact"]').forEach((link) => {
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const topic = topics.get(link);
    if (topic) topic.selected = true;
    else if (!message.value && !form.elements.organization.value) service.selectedIndex = 0;
    updateTopic();
    dialog.showModal();
  });
});

function inquiry() {
  const organization = form.elements.organization.value.trim();
  const intro = organization ? "I’m writing on behalf of " + organization.replace(/\.$/, "") + "." : "";
  const request = message.value.trim() || "Could we arrange a time to talk about our network?";
  return ["Hello IPNS,", intro, request].filter(Boolean).join("\r\n\r\n");
}

function resetFeedback() {
  manual.hidden = true;
  manual.querySelector("textarea").value = "";
  status.textContent = "";
}

form.addEventListener("input", resetFeedback);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const subject = encodeURIComponent("IPNS — " + service.value);
  location.href = email.href + "?subject=" + subject + "&body=" + encodeURIComponent(inquiry());
  status.textContent = "If your email app didn’t open, use Copy inquiry to paste the message into webmail.";
});

document.querySelector("#copy").addEventListener("click", async () => {
  const draft = service.value + "\r\n\r\n" + inquiry();
  try {
    await navigator.clipboard.writeText(draft);
    status.textContent = "Inquiry copied. Paste it into an email to " + email.textContent.trim() + ".";
  } catch {
    manual.hidden = false;
    const fallback = manual.querySelector("textarea");
    fallback.value = draft;
    fallback.focus();
    fallback.select();
    status.textContent = "Copy the selected inquiry and email it to " + email.textContent.trim() + ".";
  }
});
