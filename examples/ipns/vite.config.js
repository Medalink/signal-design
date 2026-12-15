import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [
    tailwindcss(),
    {
      name: "font-licenses",
      generateBundle() {
        for (const fileName of ["OFL.txt", "OFL-Geist.txt"]) {
          const source = readFileSync(new URL("../../src/fonts/" + fileName, import.meta.url));
          this.emitFile({ type: "asset", fileName, source });
        }
      },
    },
  ],
});
