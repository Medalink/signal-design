const menu = document.querySelector(".menu");
const form = document.querySelector("form");
const service = form.elements.service;
const message = form.elements.project;
const status = form.querySelector('[role="status"]');
const email = document.querySelector("#email");
const manual = document.querySelector("#manual");
const navigation = document.querySelector("#navigation");

form.hidden = false;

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

document.querySelectorAll('a[href="#contact"]').forEach((link) => {
  link.addEventListener("click", () => {
    const name = link.closest("details")?.querySelector("summary span").textContent;
    if (name) service.value = name;
    if (link.closest("#schools")) service.value = "K–12 and E-Rate";
    resetFeedback();
  });
});

function inquiry() {
  return ["Hello IPNS,", "", "I’d like to discuss my project with your team.", "", message.value.trim()].join("\r\n");
}

function resetFeedback() {
  manual.hidden = true;
  status.textContent = "";
}

form.addEventListener("input", resetFeedback);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const subject = encodeURIComponent("IPNS — " + service.value);
  location.href = email.href + "?subject=" + subject + "&body=" + encodeURIComponent(inquiry());
  status.textContent = "Send the draft in your email app. If it didn’t open, copy the inquiry and email " + email.textContent.trim() + ".";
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
