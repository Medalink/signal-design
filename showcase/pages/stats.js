import { mountJson } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";
import { mountWorstData } from "../worst-case.js";

mountLibrary();
mountWorstData("stats");

const payload = {
  id: "run_4821",
  status: "passed",
  durationMs: 1840,
  retried: false,
  error: null,
  tags: ["edge", "nightly"],
  steps: [
    { name: "build", ok: true, logs: ["compiled 212 files", "wrote dist/signal.css"] },
    { name: "check", ok: true, logs: [] },
  ],
  env: { region: "us-east-1", url: "https://example.com/a/very/long/path/that/keeps/going/and/going/and/going/past/a/phone/screen?x=1" },
};

const root = document.getElementById("json-demo");
if (root) window.jsonDemo = mountJson(root, payload);
