import { mountLibrary } from "../library.js";
import { mountParticles } from "../../src/js/index.js";
import { particleMotions, particleRanges } from "../../src/js/particles/settings.js";
import { mountParticleStudio } from "../particle-studio.js";
import { mountParticleExport } from "../particle-export.js";
import studioSource from "../particle-studio.js?raw";
import exportSource from "../particle-export.js?raw";
import "../particles.css";

function sample(id, source, name, imports) {
  const script = document.querySelector(`#particles-${id} [data-demo-js]`);
  const body = source.slice(source.indexOf("export function")).replaceAll("export function", "function");
  const settings = id === "playground"
    ? `const particleMotions = ${JSON.stringify(particleMotions)};\nconst particleRanges = ${JSON.stringify(particleRanges, null, 2)};\n`
    : "";
  script.textContent = `import { ${imports} } from "signal-design/js";\n\ninit();\n${settings}${body}\n${name}();`;
}
sample("playground", studioSource, "mountParticleStudio", "init, mountParticles");
sample("loading", exportSource, "mountParticleExport", "init");

mountLibrary();
mountParticleStudio();
mountParticleExport();

for (const button of document.querySelectorAll(".particle-hover button")) {
  button.addEventListener("click", () => mountParticles(button).burst());
}
