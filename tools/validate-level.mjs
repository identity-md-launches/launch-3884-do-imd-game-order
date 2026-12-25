#!/usr/bin/env node
// node tools/validate-level.mjs levels/<id>.json
// Prints ok and exits with 0, or names every problem and exits with 1.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { checkLevel } from "./level-rules.mjs";

const file = process.argv[2];
const fail = (lines) => { for (const line of lines) console.log(line); process.exit(1); };
if (!file || process.argv.length > 3) fail(["Name one level file: node tools/validate-level.mjs levels/<id>.json"]);
let raw;
try { raw = readFileSync(file, "utf8"); } catch { fail([`${file}: the file cannot be read`]); }
let level;
try { level = JSON.parse(raw); } catch (error) { fail([`${file}: not valid JSON (${error.message})`]); }
const problems = checkLevel(level, basename(file).replace(/\.json$/, ""));
if (problems.length) fail(problems.map((p) => `${file}: ${p}`));
console.log("ok");
