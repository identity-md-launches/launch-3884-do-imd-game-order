// Best scores, sound and hints live in this browser only. Storage can be blocked inside a frame.
const KEY = "ghost-ships:v1";
export interface Saved { best: Record<string, number>; muted: boolean; hinted: boolean }
const saved: Saved = { best: {}, muted: false, hinted: false };
try {
  const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
  if (raw.best && typeof raw.best === "object") for (const [id, n] of Object.entries(raw.best)) if (typeof n === "number" && n > 0) saved.best[id] = n;
  saved.muted = raw.muted === true;
  saved.hinted = raw.hinted === true;
} catch { /* play without saving */ }
export const load = () => saved;
export function save(patch: Partial<Saved>) {
  Object.assign(saved, patch);
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* kept until the page closes */ }
}
