// The one set of level rules. tools/validate-level.mjs, the build and the game all use this file,
// so a level that passes here is a level the game will play. Plain JavaScript, no dependencies.

export const SHIP_KINDS = ["sloop", "cutter", "galleon", "phantom", "captain"];
export const LOOKS = ["dusk", "midnight", "mist", "harvest", "aurora"];

/** Allowed ranges, inclusive. LEVELS.md explains each one. */
export const RANGES = {
  seed: [1, 999999],
  lamps: [2, 5],
  beamWidth: [12, 28],
  beamTurn: [90, 300],
  horn: [4, 15],
  waves: [3, 8],
  shipsPerWave: [3, 30],
  every: [0.8, 6],
  speed: [0.5, 2],
  spread: [20, 75],
  coinsPerWave: [0, 15],
  boatsPerWave: [0, 1],
  totalCoins: [20, 80],
  roundSeconds: [60, 300],
  roundWorth: [60, 120],
};

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v) => typeof v === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length >= 3 && v.length <= 32;
const TEXT = /^[\p{L}\p{N} .,'’!?:&-]+$/u;

/** Tasks a level offers: one per wave kept clean, one per fishing boat, one for finishing. */
export const countTasks = (level) => level.waves.length + level.waves.reduce((n, w) => n + w.boats, 0) + 1;
export const countCoins = (level) => level.waves.reduce((n, w) => n + w.coins, 0);
export const countShips = (wave) => SHIP_KINDS.reduce((n, k) => n + (wave.ships[k] ?? 0), 0);

/**
 * Checks one parsed level. Returns a list of problems in plain words; an empty list means it passes.
 * @param {unknown} level
 * @param {string} [expectedId] the file name without .json
 */
export function checkLevel(level, expectedId) {
  const problems = [];
  const bad = (text) => problems.push(text);
  if (!isObject(level)) return ["the file must hold one JSON object"];

  const only = (object, allowed, where) => {
    for (const key of Object.keys(object)) if (!allowed.includes(key)) bad(`${where}${key} is not a known field`);
  };
  const number = (value, name, [min, max], whole = false) => {
    if (typeof value !== "number" || !Number.isFinite(value)) bad(`${name} must be a number from ${min} to ${max}`);
    else if (whole && !Number.isInteger(value)) bad(`${name} must be a whole number from ${min} to ${max}`);
    else if (value < min || value > max) bad(`${name} is ${value}, but must be from ${min} to ${max}`);
    else return true;
    return false;
  };
  const text = (value, name, min, max) => {
    if (typeof value !== "string" || value.trim() !== value || value.length < min || value.length > max) bad(`${name} must be text of ${min} to ${max} characters`);
    else if (!TEXT.test(value)) bad(`${name} may hold only letters, digits, spaces and . , ' ! ? : & -`);
  };

  only(level, ["id", "name", "note", "look", "seed", "lamps", "beam", "horn", "waves"], "");
  if (!isId(level.id)) bad("id must be 3 to 32 characters: small letters, digits and single hyphens");
  else if (expectedId !== undefined && level.id !== expectedId) bad(`id is "${level.id}", but the file is named ${expectedId}.json`);
  text(level.name, "name", 3, 20);
  text(level.note, "note", 10, 60);
  if (!LOOKS.includes(level.look)) bad(`look must be one of ${LOOKS.join(", ")}`);
  number(level.seed, "seed", RANGES.seed, true);
  number(level.lamps, "lamps", RANGES.lamps, true);
  number(level.horn, "horn", RANGES.horn, true);
  if (!isObject(level.beam)) bad("beam must be an object with width and turn");
  else {
    only(level.beam, ["width", "turn"], "beam.");
    number(level.beam.width, "beam.width", RANGES.beamWidth);
    number(level.beam.turn, "beam.turn", RANGES.beamTurn);
  }

  if (!Array.isArray(level.waves) || level.waves.length < RANGES.waves[0] || level.waves.length > RANGES.waves[1]) {
    bad(`waves must be a list of ${RANGES.waves[0]} to ${RANGES.waves[1]} waves`);
    return problems;
  }
  let seconds = 0;
  let countable = true;
  level.waves.forEach((wave, i) => {
    const at = `waves[${i}]`;
    if (!isObject(wave)) { bad(`${at} must be an object`); countable = false; return; }
    only(wave, ["ships", "every", "speed", "spread", "coins", "boats"], `${at}.`);
    const everyOk = number(wave.every, `${at}.every`, RANGES.every);
    number(wave.speed, `${at}.speed`, RANGES.speed);
    number(wave.spread, `${at}.spread`, RANGES.spread);
    if (!number(wave.coins, `${at}.coins`, RANGES.coinsPerWave, true)) countable = false;
    if (!number(wave.boats, `${at}.boats`, RANGES.boatsPerWave, true)) countable = false;
    if (!isObject(wave.ships)) { bad(`${at}.ships must be an object such as {"sloop": 5}`); return; }
    let total = 0;
    for (const [kind, n] of Object.entries(wave.ships)) {
      if (!SHIP_KINDS.includes(kind)) bad(`${at}.ships.${kind} is not a ship; use ${SHIP_KINDS.join(", ")}`);
      else if (!Number.isInteger(n) || n < 0) bad(`${at}.ships.${kind} must be a whole number, 0 or more`);
      else if (kind === "captain" && n > 1) bad(`${at}.ships.captain is ${n}, but a wave has at most 1 captain`);
      else total += n;
    }
    if (number(total, `${at}.ships in total`, RANGES.shipsPerWave, true) && everyOk) seconds += total * wave.every;
  });
  if (!countable) return problems;
  number(countCoins(level), "coins in all waves together", RANGES.totalCoins);
  number(countCoins(level) + 5 * countTasks(level), "the round's worth (coins + 5 for each task)", RANGES.roundWorth);
  number(Math.round(seconds), "the round's length (ships x every, in seconds)", RANGES.roundSeconds);
  return problems;
}

/** Checks levels/index.json: { "levels": [{ "id", "name", "note" }, ...] } in playing order. */
export function readIndex(index) {
  const entries = isObject(index) && Array.isArray(index.levels) ? index.levels : [];
  const seen = new Set();
  return entries.filter((e) => {
    if (!isObject(e) || !isId(e.id) || typeof e.name !== "string" || typeof e.note !== "string" || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
}
