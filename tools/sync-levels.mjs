#!/usr/bin/env node
// Checks levels/index.json and every level it lists, then copies levels/ into dist/levels/.
// With --check it only checks. Plain Node, no dependencies.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { checkLevel, readIndex } from "./level-rules.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const from = join(root, "levels");
const problems = [];
const read = (name) => {
  try { return JSON.parse(readFileSync(join(from, name), "utf8")); } catch (error) { problems.push(`levels/${name}: ${error.message}`); return null; }
};
const index = read("index.json");
const entries = readIndex(index);
if (!entries.length) problems.push("levels/index.json lists no level");
if (index?.levels?.length !== entries.length) problems.push("levels/index.json has an entry without a proper id, name and note, or lists an id twice");
for (const entry of entries) {
  const level = read(`${entry.id}.json`);
  if (!level) continue;
  for (const p of checkLevel(level, entry.id)) problems.push(`levels/${entry.id}.json: ${p}`);
  for (const key of ["name", "note"]) if (level[key] !== entry[key]) problems.push(`levels/index.json: ${key} of ${entry.id} differs from its level file`);
}
const listed = new Set(entries.map((e) => `${e.id}.json`));
for (const name of readdirSync(from)) if (name.endsWith(".json") && name !== "index.json" && !listed.has(name)) problems.push(`levels/${name} is not listed in levels/index.json`);
if (problems.length) { for (const p of problems) console.log(p); process.exit(1); }
if (!process.argv.includes("--check")) {
  const to = join(root, "dist", "levels");
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  for (const name of ["index.json", ...listed]) copyFileSync(join(from, name), join(to, name));
}
console.log(`ok: ${entries.length} levels`);
