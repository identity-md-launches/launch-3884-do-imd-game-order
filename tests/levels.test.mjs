import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLevel, readIndex } from "../tools/level-rules.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(`../levels/${name}.json`, import.meta.url), "utf8"));
const ids = readIndex(read("index")).map((e) => e.id);

test("at least three levels are listed and pass the check", () => {
  assert.ok(ids.length >= 3);
  for (const id of ids) assert.deepEqual(checkLevel(read(id), id), []);
});

test("the example in LEVELS.md passes the check", () => {
  const text = readFileSync(new URL("../LEVELS.md", import.meta.url), "utf8");
  const example = JSON.parse(text.match(/```json\n(\{\n\s+"id"[\s\S]*?)```/)[1]);
  assert.deepEqual(checkLevel(example, example.id), []);
});

test("the check names what is wrong", () => {
  const broken = [
    [(l) => { l.lamps = 9; }, /lamps is 9/],
    [(l) => { delete l.name; }, /name must be text/],
    [(l) => { l.look = "space"; }, /look must be one of/],
    [(l) => { l.waves[0].ships = { raft: 4 }; }, /raft is not a ship/],
    [(l) => { l.waves[1].every = "fast"; }, /waves\[1\]\.every must be a number/],
    [(l) => { l.waves.length = 1; }, /waves must be a list/],
    [(l) => { l.waves.forEach((w) => { w.coins = 0; }); }, /coins in all waves/],
    [(l) => { l.script = "x"; }, /script is not a known field/],
    [(l) => { l.id = "other"; }, /the file is named/],
  ];
  for (const [change, expected] of broken) {
    const level = read(ids[0]);
    change(level);
    assert.match(checkLevel(level, ids[0]).join("\n"), expected);
  }
  for (const junk of [null, [], 3, "x", {}, { waves: [null, null, null] }]) assert.ok(checkLevel(junk, "x").length > 0);
});

test("tools/validate-level.mjs prints ok or the problem, with the right exit code", () => {
  const run = (...args) => spawnSync(process.execPath, ["tools/validate-level.mjs", ...args], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
  const good = run(`levels/${ids[0]}.json`);
  assert.equal(good.status, 0); assert.equal(good.stdout, "ok\n");
  const dir = mkdtempSync(join(tmpdir(), "levels-"));
  try {
    writeFileSync(join(dir, "bad.json"), "{ nope");
    assert.equal(run(join(dir, "bad.json")).status, 1);
    writeFileSync(join(dir, "bad.json"), JSON.stringify({ ...read(ids[0]), id: "bad", horn: 99 }));
    const bad = run(join(dir, "bad.json"));
    assert.equal(bad.status, 1); assert.match(bad.stdout, /horn is 99/);
  } finally { rmSync(dir, { recursive: true }); }
  assert.equal(run(join(dir, "missing.json")).status, 1);
});
