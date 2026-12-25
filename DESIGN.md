# Design

## Overview

Ghost Ships is a cartoon arcade game for all ages. A full-window canvas shows a night sea, a striped lighthouse and ghost ships with faces. The interface is a thin layer of plum panels and chunky buttons over it. Everything, drawn or HTML, shares one ink outline (`#1d1436`) and flat colour, so the two layers read as one picture.

Principles: the sea is the product and stays visible on every screen; one filled coral action per view; short plain words; friendly things are warm (coral, yellow), ghosts are cold (mint, blue, violet, pink).

## Colors

Interface tokens are in `:root` of `src/styles.css`, in hex. Components use only the `--color-*` roles.

| Role | Value | Use |
| --- | --- | --- |
| `--color-outline` | `#1d1436` | Every outline and lift, the box behind the how-to line |
| `--color-surface` | `#2b1f52` | Panels, chips, round buttons |
| `--color-surface-raised` | `#45347c` | Secondary buttons, level cards, swap stall |
| `--color-surface-chosen` | `#f8f5ff` | Chosen level card, bad-news notice |
| `--color-text` / `--color-text-soft` | `#f8f5ff` / `#cfc4f2` | Main text / notes and labels |
| `--color-text-on-light` | `#1d1436` | Text on coral, mint, yellow and the chosen card |
| `--color-action`, `-hover` | `#ff6a4d`, `#ff8268` | The one primary button of a view |
| `--color-focus` | `#ffd84f` | Focus ring, horn charge |
| `--color-task` | `#7ff0c8` | Task notices |

Contrast computed from these values: text on surface 13.7, soft text on surface 9.0, text on raised 9.6, soft text on raised 6.3, ink on action 6.2, ink on task 12.6, ink on horn yellow 12.6, focus ring on surface 10.7.

World colours are in `src/game/palette.ts`. `LOOK` has twelve colours for each of five looks (dusk, midnight, mist, harvest, aurora). `SUN` and `STORM` are blended over the look by `sceneFor`, and `game.ts` eases the blend, so weather never jumps. Ship colours are in `BUILD` in `src/game/ships.ts`. Golden look colours are blended with `mixHex` in `lighthouse` and `beam` in `render.ts`.

## Typography

Two bundled faces, declared in `src/fonts.css`: **Lilita One** 400 (`--font-display`) for the title, headings, buttons and numbers, and **Grandstander Variable** (`--font-text`) at 500 for text and 700 for emphasis. Both are woff2 with Latin and Latin Extended.

| Token | Size | Role |
| --- | --- | --- |
| `--text-note` | 14 px | Notes, labels, horn |
| `--text-body` | 16 px | Text, chips, notices; line height 1.45 |
| `--text-label` | 20 px | Buttons, legend, small totals |
| `--text-heading` | 30 px (24 px on a phone on its side) | Dialog headings, score |
| `--text-title` | 52 to 104 px, fluid (48 px on a phone on its side) | The game's name |

Changing numbers ask for tabular figures. Dialog headings and notices use `text-wrap: balance`; notes use `pretty`. Text over the open sky (title, score) carries an ink outline.

## Layout

`.sea` fills the window; `.stage` lies over it and lets the pointer through except on controls. Nothing scrolls during play. The menu and dialogs scroll inside themselves if a window is too small.

Edges come from `--edge`, `--edge-top` and `--edge-bottom`, which respect safe areas: 16 px, 28 px on wide windows. Gaps are 10 to 14 px between controls and 18 to 26 px between groups.

| Width or shape | Change |
| --- | --- |
| Portrait, narrow | Title on top, level row and Start at the bottom, lighthouse between. Level cards scroll sideways, and the next card is cut off to show there are more. |
| up to 22.4rem | Notices sit lower, because the counts take two rows |
| from 44rem | Score, counts and tools share one row |
| from 52rem, landscape | Words left, lighthouse right; level cards in three columns that scroll down when the list grows |
| up to 30rem high, landscape | Smaller title and heading, no legend, dialog buttons in a row |
| from 105rem wide and 55rem high | Root size 125 %, so the interface grows with the picture |

The canvas uses `makeLayout` in `src/game/layout.ts`. The lamp is the centre of the sea; `place(angle, distance)` puts everything on the ray the beam takes at that angle, so what looks lit is lit at every window size. The menu and play views are two ends of one layout, and starting a round glides between them.

Seen in a browser at 320, 360, 390, 740×360, 768, 1280, 1440 and 1920.

## Elevation & Depth

No borders on surfaces and no soft shadows. `--outline` is a 3 px ink ring made with `box-shadow`. `--lift` adds a hard 5 px ink edge below things to press; pressing moves them down onto it. Order: canvas, HUD, `.shade` (ink at 55 %), dialog.

## Shapes

Panels have 22 px corners (`--radius-panel`), buttons, cards and notices 14 px (`--radius-control`), chips are pills, tools and the horn are circles. Canvas outlines are 3 to 4.5 units wide with round joins and scale with the picture.

## Components

All in `src/ui/App.tsx`, styled in `src/styles.css`.

- **Button** (`.button`, `.button.primary`): 52 px high at least, verb first. One primary per view.
- **Round button** (`.round`): 46 px, icon only, always with `aria-label`. Mute uses `aria-pressed`.
- **Level card** (`.level`): a label around a native radio button, so arrow keys work. Enter starts the level. The chosen card turns white.
- **Swap stall** (`SwapSpot`, `.stall`): stall icon, "Swap" and "Prize pot". Renders nothing without `window.GameSwap`.
- **Chip** (`.chip`): lamps, coins, tasks, wave. An unlit lamp has a cross as well as a darker colour.
- **Notice** (`.notice`, `.task`, `.bad`): one at a time, repeated in a polite status region.
- **Horn** (`.horn`, `.ready`): the ring fills with `--charge`; the label shows a percentage or "Horn". `aria-disabled` while charging, so it keeps focus.
- **Dialog** (`Dialog`): pause and end. Focus moves to the primary button, Tab stays inside, the HUD behind is `inert`.
- **Icons** (`src/ui/icons.tsx`): 24 px grid, 2.5 px round strokes, `currentColor`; coin, task, lamp and stall are small colour drawings.

Focus is a 3 px yellow ring 5 px off the control. Under reduced motion there is no camera shake, no lightning, fewer particles, less rain and no entrance movement in the interface.

## Do's and Don'ts

- Use `--color-*` roles and the five text sizes. Add a role before adding a raw colour.
- Make outlines with `--outline`, not with `border`.
- Keep warm colours for friendly things and controls, cold ones for ghosts.
- Do not put text straight on the sky without an outline or a surface.
- Do not tie anything in `sim.ts` to `golden` or `weather`; they are looks only.
- Do not use a `<form>`: a sandboxed frame may block it.

To add a screen: add a name to `Snapshot["screen"]` in `game.ts`, render it in `App` as a `.panel` inside `.shade` (or use `Dialog`), start with an `h2`, and give it one `.button.primary`.

To add a look: add its name to `LOOKS` in `tools/level-rules.mjs` and `level-rules.d.mts`, its twelve colours to `LOOK`, and a line to `LEVELS.md`.
