import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Sim } from "../src/game/sim.ts";
import { countCoins, countTasks, readIndex } from "../tools/level-rules.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(`../levels/${name}.json`, import.meta.url), "utf8"));
const levels = readIndex(read("index")).map((e) => read(e.id));

function play(level, aimAt) {
  const events = [];
  const sim = new Sim(level, (e) => events.push(e.type));
  while (!sim.over && sim.time < 900) sim.step(1 / 60, { aim: aimAt(sim), turn: 0 });
  return { sim, count: (type) => events.filter((t) => t === type).length };
}
/** Goes for the most pressing ship, and for coins and boats when there is time. */
const player = (sim) => {
  let best = 1e9, aim = null;
  const consider = (a, cost) => { if (cost < best) { best = cost; aim = a; } };
  for (const s of sim.ships) if (s.state === "sail") consider(s.a, s.r / s.speed + Math.abs(s.a - sim.beam) * 0.04 - (s.hp < s.maxHp ? 1.5 : 0));
  for (const c of sim.coins) consider(c.a, 4.5 + Math.abs(c.a - sim.beam) * 0.05);
  for (const b of sim.boats) if (b.state === "sea") consider(b.a, 5.5);
  return aim;
};

for (const level of levels) {
  test(`${level.id}: waiting loses, earns no coin and no task`, () => {
    const { sim } = play(level, () => null);
    assert.equal(sim.phase, "lost"); assert.equal(sim.coinsGot, 0); assert.equal(sim.tasksDone, 0);
  });
  test(`${level.id}: swinging the beam without aim loses`, () => {
    assert.equal(play(level, (s) => Math.sin(s.time * 1.2) * 75).sim.phase, "lost");
  });
  test(`${level.id}: a steady player wins a round worth about 100 coins`, () => {
    const { sim, count } = play(level, player);
    assert.equal(sim.phase, "won"); assert.equal(count("won"), 1); assert.equal(count("lost"), 0);
    assert.equal(count("coin"), sim.coinsGot); assert.equal(count("task"), sim.tasksDone);
    assert.ok(sim.coinsGot <= countCoins(level)); assert.ok(sim.tasksDone <= countTasks(level));
    const worth = sim.coinsGot + 5 * sim.tasksDone;
    assert.ok(worth >= 85 && worth <= 120, `worth ${worth}`);
  });
}
test("the horn blows ships back and must recharge", () => {
  const sim = new Sim(levels[0], () => {});
  while (!sim.ships.length || sim.ships[0].r > 0.5) sim.step(1 / 60, { aim: 80, turn: 0 });
  const before = sim.ships[0].r;
  assert.equal(sim.horn(), true); assert.equal(sim.horn(), false);
  for (let i = 0; i < 30; i++) sim.step(1 / 60, { aim: 80, turn: 0 });
  assert.ok(sim.ships[0].r > before + 0.2);
});
