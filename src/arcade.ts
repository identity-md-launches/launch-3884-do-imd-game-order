// The two objects the arcade may put on the page. Both are missing everywhere else.
import { useSyncExternalStore } from "react";

export interface SwapState { golden?: boolean; weather?: "calm" | "sun" | "storm"; pot?: number | string | null }
declare global {
  interface Window {
    PlayToEarn?: { start(): void; coin(): void; task(): void; end(): void };
    GameSwap?: { open(): void; watch(fn: (state: SwapState) => void): void };
  }
}

/** Reports to the arcade; a fault on its side must never stop the game. */
export function report(what: "start" | "coin" | "task" | "end") {
  try { window.PlayToEarn?.[what](); } catch (error) { console.warn("PlayToEarn", error); }
}

export interface SwapView { here: boolean; golden: boolean; weather: "calm" | "sun" | "storm"; pot: string }
let view: SwapView = { here: false, golden: false, weather: "calm", pot: "" };
const listeners = new Set<() => void>();
let watching: unknown = null;

const showPot = (pot: SwapState["pot"]) => {
  if (typeof pot === "number") return Number.isFinite(pot) ? pot.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "";
  return typeof pot === "string" ? pot.slice(0, 24) : "";
};
function change(next: SwapView) { view = next; for (const fn of listeners) fn(); }

function look() {
  const swap = window.GameSwap;
  if (!swap) { if (view.here) { watching = null; change({ here: false, golden: false, weather: "calm", pot: "" }); } return; }
  if (watching === swap) return;
  watching = swap;
  change({ ...view, here: true });
  try {
    swap.watch((state) => {
      if (watching !== swap) return;
      const weather = state?.weather === "sun" || state?.weather === "storm" ? state.weather : "calm";
      change({ here: true, golden: state?.golden === true, weather, pot: showPot(state?.pot) });
    });
  } catch (error) { console.warn("GameSwap", error); }
}
look();
setInterval(look, 500);

export const swapView = () => view;
export const openSwap = () => { try { window.GameSwap?.open(); } catch (error) { console.warn("GameSwap", error); } };
const subscribe = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
export const useSwap = () => useSyncExternalStore(subscribe, swapView);
