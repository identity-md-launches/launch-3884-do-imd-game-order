# Ghost Ships

You guard a lighthouse. Turn the beam, hold it on the ghost ships and sink them before they reach the rocks. A cartoon browser game with five levels, made as one static site.

![The game in play](cover.webp)

## How to play

- Hold the beam on a ghost ship until it sinks. The bright middle burns faster, and a ship left in the dark mends.
- Each ship that reaches the rocks puts out one lamp. When the last lamp is out, the round is lost. Beat every wave and the level is won.
- Hold the beam on floating coins to grab them before they go under.
- Tasks: keep a whole wave off the rocks, guide a fishing boat home to the green lamps, finish the level.
- The horn blows every ghost ship back. Sinking ships charges it again.

## Controls

| Action | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Turn the beam | Point at the sea | Tap or drag on the sea | Left and Right arrows, or A and D |
| Sound the horn | Horn button | Horn button | Space or H |
| Pause and resume | Pause button | Pause button | P or Escape |
| Restart | Pause, then Restart | Pause, then Restart | R |
| Mute | Speaker button | Speaker button | M |
| Open the swap stall (only in the arcade) | Swap | Swap | E |
| Choose a level and start | Click | Tap | Tab, arrows, Enter |

The game also pauses when its window loses focus. Best scores, the mute setting and "hints seen" stay in this browser's storage and go nowhere else.

## Install, preview, rebuild

Node 22.18 or newer.

```sh
npm ci              # install
npm run dev         # work on it, with live reload
npm run build       # check levels, typecheck, build into dist/
npm run preview     # serve the finished dist/
npm run typecheck
npm test            # level checks and full simulated rounds
```

`dist/` is the finished site and is committed. It uses relative paths only, so any static host or subfolder works. Opening `dist/index.html` straight from disk does not work, because browsers do not load level files that way.

New levels are data, not code: see [LEVELS.md](LEVELS.md).

## Where things are

| Path | What it holds |
| --- | --- |
| `levels/` | The levels and their order |
| `tools/level-rules.mjs` | The one level check, used by the game, the tools and the build |
| `tools/validate-level.mjs`, `tools/sync-levels.mjs` | Check one level; check all and copy them into `dist/` |
| `src/game/sim.ts` | The rules of play, without drawing or sound |
| `src/game/render.ts`, `ships.ts`, `layout.ts`, `palette.ts` | The picture |
| `src/game/audio.ts` | All sound, made with Web Audio |
| `src/game/game.ts` | Input, rounds, pause, saving |
| `src/arcade.ts` | `window.PlayToEarn` and `window.GameSwap`, both optional |
| `src/ui/`, `src/styles.css` | The screens |

## In the arcade

- `window.PlayToEarn` hears `start`, `coin`, `task` and `end`. Every `start` is followed by exactly one `end`: won, lost, restarted or left for the menu.
- `window.GameSwap` shows the swap stall with the prize pot on the first screen, in play, in the pause and on the end screen. In play it pauses the round first. `golden` and `weather` change only how things look and sound.
- Without these objects the game plays the same and the stall is hidden.

## Checks

What was run, what it found and what was not tested is in [VALIDATION.md](VALIDATION.md). The design is described in [DESIGN.md](DESIGN.md).

## License

MIT, see [LICENSE](LICENSE). React and the two bundled fonts keep their own licenses, listed in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
