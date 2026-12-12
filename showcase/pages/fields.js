import { mountLibrary } from "../library.js";

mountLibrary();

document.addEventListener("change", (event) => {
  const input = event.target;
  if (!input.matches('.sd-dropzone input[type="file"]')) return;
  const names = input.closest(".sd-dropzone").querySelector("[data-file-names]");
  names.textContent = [...input.files].map((file) => file.name).join(" · ") || "PNG or MP4";
});
