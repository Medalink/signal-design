import { createCastStar } from "../../src/js/game/living/index.js";
import { percent, runLiving } from "../game/living-demo.js";

const CAST_SECONDS = 2.3;
let part = null;
let progress = null;
let turn = 0;
let last = "";

function cast() {
  progress = 0;
}

function breakCast() {
  if (progress === null) return;
  part.interrupt();
  progress = null;
  last = "The cast was broken";
}

runLiving({
  create: createCastStar,
  ready: (made) => { part = made; },
  step(dt) {
    if (progress !== null) {
      progress = Math.min(1, progress + dt / CAST_SECONDS);
      if (progress === 1) {
        part.finish();
        progress = null;
        last = "The spell fired";
      }
    }
    return { progress };
  },
  play() {
    if (progress !== null) {
      breakCast();
      return 1.6;
    }
    turn += 1;
    cast();
    return turn % 3 === 0 ? CAST_SECONDS * 0.6 : CAST_SECONDS + 1.2;
  },
  actions: { cast, break: breakCast },
  describe: () => (progress === null ? last || "Not casting" : `Casting, ${percent(progress)} done`),
});
