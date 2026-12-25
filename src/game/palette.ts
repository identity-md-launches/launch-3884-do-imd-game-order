import type { Look } from "../../tools/level-rules.mjs";

export type Rgb = [number, number, number];
export const INK = "#1d1436";

const hex = (s: string): Rgb => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
export const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const css = (c: Rgb, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const cache = new Map<string, Rgb>();
export const rgb = (s: string): Rgb => { let c = cache.get(s); if (!c) cache.set(s, (c = hex(s))); return c; };
export const mixHex = (a: string, b: string, k: number) => (k <= 0 ? a : k >= 1 ? b : css(mix(rgb(a), rgb(b), k)));

/** Colours of the world that change with the level's look and the weather. */
export interface Scene {
  skyTop: Rgb; skyMid: Rgb; skyLow: Rgb; seaFar: Rgb; seaNear: Rgb; foam: Rgb; cloud: Rgb; cloudLow: Rgb; hill: Rgb; moon: Rgb; grass: Rgb; rock: Rgb;
}
const scene = (...c: string[]): Scene => {
  const [skyTop, skyMid, skyLow, seaFar, seaNear, foam, cloud, cloudLow, hill, moon, grass, rock] = c.map(hex);
  return { skyTop, skyMid, skyLow, seaFar, seaNear, foam, cloud, cloudLow, hill, moon, grass, rock };
};
const LOOK: Record<Look, Scene> = {
  dusk: scene("#2a1d5e", "#7a3a86", "#ff8a6b", "#3a6f95", "#123a63", "#a9e4e6", "#8a4f9c", "#5a3683", "#3b2a6b", "#ffe9b8", "#3f7d5c", "#5a4a78"),
  midnight: scene("#0d1238", "#1f2f70", "#4a76b8", "#27609a", "#0c2650", "#9fd2f2", "#41549c", "#2b3a7c", "#1a2558", "#f3f6ff", "#2f6b60", "#46497a"),
  mist: scene("#23404f", "#4b7a85", "#b5d3c6", "#4f8f92", "#17474f", "#d3efe4", "#8fb5b5", "#5f8b90", "#37616a", "#f4f7dd", "#4a7a55", "#55616f"),
  harvest: scene("#241338", "#6a2349", "#f0803c", "#7a4a6e", "#2b1d4e", "#f5c9a6", "#7c3558", "#52234a", "#3a1a44", "#ffc46b", "#6b6a3c", "#5f4362"),
  aurora: scene("#0a1a30", "#123f55", "#2f8f86", "#1f6f7d", "#0a2c44", "#a8f0dd", "#2c5f78", "#1c4560", "#123247", "#e9fff6", "#2f7a62", "#3f5270"),
};
const SUN = scene("#3f86cf", "#8cc6ea", "#ffdf9a", "#2f9fb4", "#12617f", "#e2fbff", "#ffffff", "#cfe3f4", "#4f7fa6", "#ffe07a", "#5fae5f", "#7b6f92");
const STORM = scene("#171a2e", "#343c58", "#6d7a92", "#3d6170", "#102a3c", "#b9d0d8", "#454c66", "#2a3048", "#232a40", "#c9d2dc", "#3a6355", "#474c63");

export function sceneFor(look: Look, sun: number, storm: number): Scene {
  const base = LOOK[look];
  const out = {} as Scene;
  for (const key of Object.keys(base) as (keyof Scene)[]) out[key] = mix(mix(base[key], SUN[key], sun * 0.82), STORM[key], storm * 0.8);
  return out;
}
