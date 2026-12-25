# Validation

The builder's own report on the committed `dist/`, made on 25 December 2026. It is not an independent audit.

## Scope and assumptions

Reviewed: first screen, play, pause, won and lost screens, swap stall, all five levels. The export was served from a subfolder (`/preview/`) and driven in headless Chromium with Playwright.

Choices the order left open: the sea lies in front of the lighthouse, so the beam turns 160 degrees and sky and weather stay in view; ghosts mend in the dark, so aim matters and swinging about does not; a level that fails its check is replaced by the next one in the list, with a notice.

## Commands and results

| Command | Result |
| --- | --- |
| `npm run build` (level check, `tsc --noEmit`, `vite build`) | Passed |
| `npm test` | 20 of 20 passed |
| `npm ci` and `npm run build` in a clean copy | Passed, and gave the same `dist/` byte for byte |
| `node tools/validate-level.mjs` on each level, and on broken files | `ok` and 0; named problems and 1 |
| Adding the example from `LEVELS.md` as told there, without installing anything | Passed, level arrived in `dist/levels/` |
| Design probe `taste@1` on `dist/` | 16 of 16 passed |
| Scripted browser run on `dist/` | 44 of 44 passed |

## What the browser run covered

- Keyboard: Tab order, arrow keys choose a level, Enter starts, Space horn, M mute, Escape and P pause, E swap. Focus goes to Resume, stays in the dialog.
- Touch at 360×640: Start, aiming, horn, a round lost by letting go, one-tap restart. No page scroll at 360×640 and 740×360.
- `PlayToEarn` stand-in: one `start` and one `end` for each round, on loss, restart and leaving for the menu; `coin` and `task` counts equal the counts on the end screen.
- `GameSwap` stand-in: stall on the first screen, in play, in the pause and at the end; it pauses the round; the pot follows; `golden` and `weather` change no score and report nothing; the stall goes when the object goes. Golden, sun and storm were looked at in screenshots.
- Without either object: no stall, no errors, no request outside the site, no sound object before the first click or key, and the first screen reads only `levels/index.json`.
- A broken level file is skipped with a notice. Blocked storage does not stop the game. It plays in frames with `sandbox="allow-scripts"`, with and without `allow-same-origin` (without it, the host must send CORS headers).
- One whole round of Lantern Bay in real time at 1280×800, aimed by a script through pointer events: won, 64 coins, 7 tasks, one `start`, one `end`, median frame 16.7 ms, 95 % under 16.9 ms.

Stand-ins and scripts are not in the repository or the export.

## Balance

Simulated players, about 20 rounds each. "Error" is how far they aim off, "reaction" how often they choose a new target. Real people were not tested.

| Level | 9° error, 0.6 s | 5° error, 0.4 s | 3° error, 0.25 s |
| --- | --- | --- | --- |
| Lantern Bay | 100 % won | 100 % | 100 % |
| Cutter Run | 100 % | 100 % | 100 % |
| Foggy Shoals | 100 % | 100 % | 100 % |
| Galleon Moon | 85 % | 90 % | 95 % |
| Captain's Fleet | 30 % | 85 % | 100 % |

Players who mostly won collected about 870 to 1015 in coins (10 each) and tasks (50 each). The most a level offers is 1000 to 1060, and the arcade caps a round at 1000. Doing nothing, and swinging the beam without aiming, lose on every level; doing nothing earns no coin and no task.

## Better Interface review

| Domain | Status | Evidence |
| --- | --- | --- |
| Accessibility | Checked | Keyboard walk, names, focus ring seen, 24 px and 44 px targets, status region, reduced motion in the probe |
| Layout | Checked | Screenshots at 320, 360, 390, 740×360, 768, 1280, 1440, 1920 |
| Writing | Checked | Source read: verb-first buttons, one term for each thing, errors say what to do |
| Typography | Checked | Four to five sizes, two faces, three weights; wrapping seen |
| Colors | Checked | Probe, and token pairs computed (see `DESIGN.md`); text over the moving canvas is outlined and was judged by eye only |
| UI | Checked | One outline system, named transitions, pressed and hover states in the source |

Findings, all fixed and rechecked:

| Severity | Finding | Fix |
| --- | --- | --- |
| High | In a sandboxed frame without `allow-forms`, Start did nothing, because the panel was a form | Plain buttons and an Enter handler, `Menu` in `src/ui/App.tsx` |
| High | On phones the first screen ran off the right edge | `minmax(0, 1fr)` column, `.menu` in `src/styles.css` |
| High | Swinging the beam without aim beat every level | Ghosts mend in the dark, ships come in clusters, `src/game/sim.ts` |
| Medium | Tab skipped the mute button after loading | The level list is scrolled directly, `Menu` in `src/ui/App.tsx` |
| Medium | In play on phones the pause and mute buttons fell to a third row | Fixed grid places, `.tools` in `src/styles.css` |
| Low | Notice covered the wave chip at 320, the pot wrapped at 360, interface small at 1920 | `src/styles.css` |

## Limitations

- Not run in Safari or WebKit: it does not start on the build machine, which lacks system libraries. Not run in Firefox.
- Not tried on a physical phone, with a screen reader, or at native 200 % browser zoom.
- Sound was checked for when it starts and for mute, not by ear.
- Pointing with a real hand on a small phone may be harder than for the simulated players.
- `cover.webp` is a real frame of Captain's Fleet; the simulation was run ahead to wave 4 by a script that never let it drop below three lamps.
- The real arcade objects were not available, only stand-ins written from the order.

Status: complete for the stated scope, with the limitations above.
