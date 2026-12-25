# Levels

A level is one JSON file, `levels/<id>.json`. No code is needed. `levels/index.json` lists the levels in the order the game shows them.

## Add a level

1. Write `levels/<id>.json`. Copy the example below and change it.
2. Check it: `node tools/validate-level.mjs levels/<id>.json`. It prints `ok` and exits with 0, or it names every problem and exits with 1. Plain Node is enough; nothing needs installing.
3. Add one entry to `levels/index.json`, at the place where the level should appear. `name` and `note` must match the level file:

   ```json
   { "id": "my-level", "name": "My Level", "note": "One line about what is new here." }
   ```

4. Run `node tools/sync-levels.mjs`. It checks the whole list and copies `levels/` into `dist/levels/`, so the finished site has the new level without a rebuild. (`npm run build` does the same as part of a full build.)

The first screen reads only `levels/index.json`. A level file is read when a player starts it, and it goes through the same check as the tool (`tools/level-rules.mjs` is shared by both). A level that does not pass is skipped: the game starts the next one in the list and says so.

## Fields

Ranges are inclusive. Every field is required, and unknown fields are refused.

| Field | Type and range | What it does |
| --- | --- | --- |
| `id` | 3 to 32 characters: `a-z`, `0-9`, single hyphens | Must equal the file name without `.json`. Best scores are kept under it, so do not change it later. |
| `name` | text, 3 to 20 characters | Shown in the level list and on the end screen. |
| `note` | text, 10 to 60 characters | One line in the level list: what is special here. |
| `look` | `dusk`, `midnight`, `mist`, `harvest` or `aurora` | Colours of sky, sea and shore. Changes nothing in play. |
| `seed` | whole number, 1 to 999999 | Fixes the order and directions of the ships. The same seed always sends the same ships. |
| `lamps` | whole number, 2 to 5 | Lives. Each ship that reaches the rocks puts one lamp out. |
| `beam.width` | number, 12 to 28 | Width of the beam in degrees. Narrower is harder. |
| `beam.turn` | number, 90 to 300 | Top turning speed of the beam in degrees per second. Slower is harder. |
| `horn` | whole number, 4 to 15 | Ships to sink before the horn is ready again. It is ready when a round starts. |
| `waves` | list of 3 to 8 waves | Played in order. |

Text fields may hold letters, digits, spaces and `. , ' ’ ! ? : & -`.

Each wave:

| Field | Type and range | What it does |
| --- | --- | --- |
| `ships` | object, 3 to 30 ships together | How many of each kind come, for example `{ "sloop": 6, "cutter": 2 }`. Leave out kinds that do not come. |
| `every` | number, 0.8 to 6 | Average seconds between two ships. They come in threes with a pause after each three. |
| `speed` | number, 0.5 to 2 | Speed factor. At 1 a sloop needs 12 seconds from the horizon to the rocks. |
| `spread` | number, 20 to 75 | How far to each side ships come from, in degrees from straight ahead. |
| `coins` | whole number, 0 to 15 | Coins that float up during the wave, in groups of up to five, never where the beam already points. |
| `boats` | 0 or 1 | A fishing boat to guide home with the light. One boat is one task. |

Ships:

| Kind | Light to sink it | Speed | Behaviour |
| --- | --- | --- | --- |
| `sloop` | 1.15 s | 1 | Sails straight in. |
| `cutter` | 0.75 s | 1.7 | Quick, and weaves from side to side. |
| `galleon` | 2.9 s | 0.62 | Slow and tough. |
| `phantom` | 1.35 s | 0.95 | Nearly fades from sight outside the beam. |
| `captain` | 6 s | 0.5 | Dives twice and comes up somewhere else. At most 1 in a wave. |

The bright middle of the beam burns 1.35 times as fast, the edge 0.7 times. A ship left in the dark mends.

## Checks across the whole level

| Rule | Range | Why |
| --- | --- | --- |
| Coins of all waves together | 20 to 80 | There is always something to reach for. |
| Coins + 5 for each task | 60 to 120 | Keeps the worth of a round alike in all levels. Tasks are one for each wave (keep every ship off the rocks), one for each boat and one for finishing. |
| Ships × `every`, all waves together | 60 to 300 seconds | Keeps a round between about one and five minutes. |

Aim for 100 to 110 in "coins + 5 for each task": a good round then comes close to the most that a round can pay. Five waves, two boats and 62 coins make 62 + 5 × 8 = 102.

## Making it harder

Lower `every` first, then raise `speed`, then mix in tougher ships and widen `spread`. Take `beam.width` down last. `npm test` plays every listed level with a steady player and fails if that player loses, so an impossible level is noticed.

## Complete example

This is a full level file, `levels/quiet-cove.json`:

```json
{
  "id": "quiet-cove",
  "name": "Quiet Cove",
  "note": "A short watch with one tough galleon.",
  "look": "midnight",
  "seed": 2024,
  "lamps": 4,
  "beam": { "width": 20, "turn": 200 },
  "horn": 6,
  "waves": [
    { "ships": { "sloop": 6 }, "every": 2.6, "speed": 1, "spread": 45, "coins": 14, "boats": 0 },
    { "ships": { "sloop": 7, "cutter": 3 }, "every": 2.2, "speed": 1.05, "spread": 55, "coins": 15, "boats": 1 },
    { "ships": { "sloop": 8, "phantom": 3 }, "every": 2, "speed": 1.1, "spread": 60, "coins": 15, "boats": 1 },
    { "ships": { "sloop": 8, "cutter": 4, "galleon": 1 }, "every": 1.8, "speed": 1.15, "spread": 65, "coins": 15, "boats": 1 }
  ]
}
```
