import { mountLibrary } from "../library.js";
import { mountVoicePreview } from "../voice-preview.js";

mountLibrary();
for (const note of document.querySelectorAll(".demo-block .sd-voice")) mountVoicePreview(note);
