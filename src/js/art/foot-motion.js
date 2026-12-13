import { footFrames } from "./feet.js";
export function animateFeet(skin, body, feet) {
  const svg = skin.ownerSVGElement;
  if (!svg || !feet.sway) return;
  const wave = document.createElementNS("http://www.w3.org/2000/svg", "animate");
  wave.setAttribute("attributeName", "d");
  wave.setAttribute("dur", `${feet.cycleMs}ms`);
  wave.setAttribute("values", footFrames(body, feet));
  wave.setAttribute("repeatCount", "indefinite");
  skin.append(wave);
  return () => wave.remove();
}
