import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

await build({
  entryPoints: {
    signal: fileURLToPath(new URL("src/js/index.js", root)),
    art: fileURLToPath(new URL("src/js/art/index.js", root)),
    ghost: fileURLToPath(new URL("src/js/ghost/index.js", root)),
  },
  bundle: true,
  format: "esm",
  minify: true,
  outdir: fileURLToPath(new URL("dist/", root)),
  banner: { js: `/*! signal-design v${version} */\n` },
  logLevel: "info",
});
