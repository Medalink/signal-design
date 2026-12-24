import { build } from "esbuild";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

await build({
  entryPoints: {
    signal: fileURLToPath(new URL("src/js/index.js", root)),
    atlas: fileURLToPath(new URL("src/js/atlas.js", root)),
    space: fileURLToPath(new URL("src/js/space/index.js", root)),
    art: fileURLToPath(new URL("src/js/art/index.js", root)),
    game: fileURLToPath(new URL("src/js/game/index.js", root)),
  },
  bundle: true,
  format: "esm",
  minify: true,
  outdir: fileURLToPath(new URL("dist/", root)),
  banner: { js: `/*! signal-design v${version} */\n` },
  logLevel: "info",
});
rmSync(new URL("dist/ghost.js", root), { force: true });
