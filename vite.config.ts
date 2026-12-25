import { readFileSync, readdirSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** levels/ and the pictures stay plain files at the root; the export gets copies under the same names. */
const plainFiles = (): Plugin => ({
  name: "plain-files",
  apply: "build",
  generateBundle() {
    const files = ["cover.webp", "favicon.svg", "THIRD-PARTY-LICENSES.txt", ...readdirSync("levels").filter((f) => f.endsWith(".json")).map((f) => `levels/${f}`)];
    for (const fileName of files) this.emitFile({ type: "asset", fileName, source: readFileSync(fileName) });
  },
});

export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [react(), plainFiles()],
  build: { target: "es2022", assetsInlineLimit: 0, modulePreload: { polyfill: false } },
});
