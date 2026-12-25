// Ties simulation, drawing, sound, input and the arcade together, and tells the screens what to show.
import type { Level, LevelEntry } from "../../tools/level-rules.mjs";
import { openSwap, report, swapView } from "../arcade";
import { loadIndex, loadLevel } from "../levels";
import { load, save } from "../storage";
import { angleAt } from "./layout";
import { Renderer } from "./render";
import { Sim, type GameEvent } from "./sim";
import { Sound } from "./audio";

export interface Notice { id: number; text: string; tone: "plain" | "task" | "bad" }
export interface Snapshot {
  screen: "loading" | "menu" | "play" | "paused" | "over";
  entries: LevelEntry[]; selected: string; problem: string; best: Record<string, number>; muted: boolean;
  level: Level | null; score: number; lamps: number; wave: number; coins: number; tasks: number; horn: number;
  notice: Notice | null; won: boolean; newBest: boolean;
}
const STEP = 1 / 120;

export class Game {
  private state: Snapshot = {
    screen: "loading", entries: [], selected: "", problem: "", best: { ...load().best }, muted: load().muted,
    level: null, score: 0, lamps: 0, wave: 0, coins: 0, tasks: 0, horn: 0, notice: null, won: false, newBest: false,
  };
  private listeners = new Set<() => void>();
  private renderer: Renderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private sound = new Sound();
  private sim: Sim | null = null;
  private running = false; // a round the arcade has been told about
  private busy = false;
  private keys = new Set<string>();
  private aim: number | null = null;
  private menu = 1;
  private gold = 0;
  private sun = 0;
  private storm = 0;
  private last = 0;
  private left = 0;
  private clock = 0;
  private overIn = 0;
  private hints = new Set<string>();
  private noticeId = 0;
  private noticeFor = 0;
  private motion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor() { this.sound.setMuted(this.state.muted); void this.readLevels(); }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => void this.listeners.delete(fn); };
  snapshot = () => this.state;
  private set(patch: Partial<Snapshot>) { this.state = { ...this.state, ...patch }; for (const fn of this.listeners) fn(); }

  async readLevels() {
    this.set({ problem: "", screen: "loading" });
    try {
      const entries = await loadIndex();
      if (!entries.length) throw new Error("empty list");
      this.set({ entries, selected: entries[0].id, screen: "menu" });
    } catch (error) {
      console.warn(error);
      this.set({ screen: "menu", problem: "Unable to read the list of levels. Check the connection and try again." });
    }
  }

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    const stop = new AbortController();
    const on = { signal: stop.signal };
    const size = new ResizeObserver(() => this.renderer?.resize());
    size.observe(canvas);
    const point = (e: PointerEvent) => {
      if (this.state.screen !== "play" || !this.renderer) return;
      if (e.pointerType === "touch" && e.type === "pointermove" && !e.isPrimary) return;
      this.aim = angleAt(this.renderer.layout, e.clientX, e.clientY);
    };
    canvas.addEventListener("pointerdown", (e) => { this.sound.wake(); point(e); e.preventDefault(); }, on);
    window.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.target === canvas) point(e); }, on);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), on);
    window.addEventListener("keydown", (e) => this.keyDown(e), on);
    window.addEventListener("keyup", (e) => this.keys.delete(e.code), on);
    window.addEventListener("blur", () => { this.keys.clear(); this.pause(); }, on);
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.pause(); this.sound.sleep(document.hidden); }, on);
    window.addEventListener("pagehide", () => { if (this.running) this.toMenu(); }, on);
    // The first click or key anywhere may switch sound on.
    window.addEventListener("click", () => this.sound.wake(), { ...on, capture: true });
    let frame = requestAnimationFrame(this.frame);
    this.stopLoop = () => cancelAnimationFrame(frame);
    this.again = () => { frame = requestAnimationFrame(this.frame); };
    return () => { stop.abort(); size.disconnect(); this.stopLoop(); this.again = () => {}; };
  }
  private stopLoop = () => {};
  private again = () => {};

  // ---- What the screens can ask for

  select = (id: string) => this.set({ selected: id, problem: "" });
  toggleMute = () => {
    const muted = !this.state.muted;
    this.sound.wake(); this.sound.setMuted(muted); save({ muted }); this.set({ muted });
    if (!muted) this.sound.click();
  };

  /** Starts a level. One that fails the check is skipped for the next in the list. */
  start = async (id: string) => {
    if (this.busy) return;
    this.busy = true;
    this.sound.wake(); this.sound.click();
    const { entries } = this.state;
    const from = Math.max(0, entries.findIndex((e) => e.id === id));
    const skipped: LevelEntry[] = [];
    let level: Level | null = null;
    for (let i = 0; i < entries.length && !level; i++) {
      const entry = entries[(from + i) % entries.length];
      level = await loadLevel(entry.id);
      if (!level) skipped.push(entry);
    }
    this.busy = false;
    if (skipped.length) this.set({ entries: entries.filter((e) => !skipped.includes(e)) });
    if (!level) { this.set({ screen: "menu", problem: "No level could be opened. Check the connection and try again.", entries }); return; }
    this.begin(level);
    if (skipped.length) this.tell(`Skipped ${skipped.map((s) => s.name).join(", ")}: the level file did not pass its check`, "bad", 4);
  };
  restart = () => { if (this.state.level) { this.sound.wake(); this.sound.click(); this.begin(this.state.level); } };
  next = () => { const id = this.nextId(); if (id) void this.start(id); };
  nextId = () => { const { entries, level } = this.state; const i = entries.findIndex((e) => e.id === level?.id); return i >= 0 ? entries[i + 1]?.id : undefined; };

  private begin(level: Level) {
    this.finish();
    this.renderer?.clear();
    this.keys.clear();
    this.aim = null;
    this.left = 0;
    this.overIn = 0;
    this.hints.clear();
    this.running = true;
    report("start");
    this.set({ screen: "play", level, selected: level.id, problem: "", won: false, newBest: false, notice: null, score: 0, coins: 0, tasks: 0, wave: 1, lamps: level.lamps, horn: 1 });
    this.sim = new Sim(level, this.onEvent);
    if (import.meta.env.VITE_PROBE) (window as unknown as { probe: unknown }).probe = this;
    this.canvas?.focus({ preventScroll: true });
  }
  /** Tells the arcade that the round is over, once. */
  private finish() { if (this.running) { this.running = false; report("end"); } }

  pause = () => { if (this.state.screen === "play" && !this.sim?.over) { this.keys.clear(); this.set({ screen: "paused" }); } };
  resume = () => { if (this.state.screen === "paused") { this.sound.wake(); this.set({ screen: "play" }); this.canvas?.focus({ preventScroll: true }); } };
  toMenu = () => { this.keep(); this.finish(); this.sim = null; this.renderer?.clear(); this.set({ screen: "menu", notice: null }); };
  horn = () => { if (this.state.screen === "play" && this.sim?.horn()) this.set({ horn: 0 }); };
  swap = () => { if (!swapView().here) return; this.pause(); openSwap(); };

  private keep() {
    const { sim } = this, { level, best } = this.state;
    if (!sim || !level || sim.score <= (best[level.id] ?? 0)) return false;
    const now = { ...best, [level.id]: sim.score };
    save({ best: now }); this.set({ best: now });
    return true;
  }

  // ---- Play

  private tell(text: string, tone: Notice["tone"], seconds = 2.4) { this.noticeFor = seconds; this.set({ notice: { id: ++this.noticeId, text, tone } }); }
  private hint(key: string, text: string) {
    if (load().hinted || this.hints.has(key)) return;
    this.hints.add(key);
    this.tell(text, "plain", 4.2);
  }

  private onEvent = (e: GameEvent) => {
    this.sound.event(e);
    this.renderer?.event(e, this.motion.matches);
    const sim = this.sim;
    switch (e.type) {
      case "wave": this.tell(`Wave ${e.n} of ${e.of}`, "plain", 1.8); this.set({ wave: e.n }); break;
      case "spawn": this.hint("ship", "Hold the beam on a ghost ship until it sinks"); break;
      case "coins": if (this.hints.has("ship")) this.hint("coin", "Hold the beam on the coins before they go under"); break;
      case "coin": report("coin"); this.set({ coins: sim!.coinsGot, score: sim!.score }); break;
      case "sink": this.set({ score: sim!.score, horn: sim!.hornCharge / sim!.level.horn }); break;
      case "hornReady": this.hint("horn", "The horn is ready: it blows every ghost ship back"); break;
      case "crash": this.set({ lamps: Math.max(0, e.lamps) }); if (e.lamps > 0) this.tell(e.lamps === 1 ? "A ship hit the rocks. Last lamp!" : "A ship hit the rocks. One lamp is out", "bad"); break;
      case "boat": this.tell("Task: light the fishing boat home to the green lamps", "plain", 3.6); break;
      case "boatGone": this.tell("The fishing boat turned back", "bad"); break;
      case "task": {
        report("task");
        const text = e.kind === "wave" ? `Task done: wave ${sim!.wave} kept off the rocks` : e.kind === "boat" ? "Task done: the fishing boat is home" : `Task done: ${sim!.level.name} is safe`;
        this.set({ tasks: e.n, score: sim!.score });
        this.tell(text, "task", 2.6);
        break;
      }
      case "won": case "lost": {
        const newBest = this.keep();
        this.finish();
        save({ hinted: true });
        this.set({ won: e.type === "won", newBest, score: sim!.score });
        if (e.type === "lost") this.tell("The last lamp is out", "bad", 2.4);
        this.overIn = 1.7;
        break;
      }
    }
  };

  private keyDown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.sound.wake();
    const { screen } = this.state;
    const code = e.code;
    const onButton = (e.target as HTMLElement | null)?.tagName === "BUTTON";
    if (code === "KeyM" && !e.repeat) return this.toggleMute();
    if (code === "KeyE" && !e.repeat && screen !== "loading") return this.swap();
    if (screen === "play") {
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(code)) { this.keys.add(code); this.aim = null; e.preventDefault(); }
      else if (code === "ArrowUp" || code === "ArrowDown") e.preventDefault();
      else if ((code === "Space" && !onButton) || code === "KeyH") { if (!e.repeat) this.horn(); e.preventDefault(); }
      else if ((code === "KeyP" || code === "Escape") && !e.repeat) { this.pause(); e.preventDefault(); }
    } else if (screen === "paused" && (code === "KeyP" || code === "Escape") && !e.repeat) { this.resume(); e.preventDefault(); }
    if (code === "KeyR" && !e.repeat && (screen === "play" || screen === "paused" || screen === "over")) this.restart();
  }

  private frame = (now: number) => {
    this.again();
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0);
    this.last = now;
    const { screen, level, entries, selected } = this.state;
    const live = screen === "play" || screen === "over";
    if (screen !== "paused") this.clock += dt;
    if (this.sim && live) {
      const turn = (this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? 1 : 0);
      this.left = Math.min(this.left + dt, 0.1);
      while (this.left >= STEP) { this.sim.step(STEP, { aim: this.aim, turn }); this.left -= STEP; }
      if (this.sim.over && screen === "play" && (this.overIn -= dt) <= 0) this.set({ screen: "over", notice: null });
    }
    if (screen === "play" && this.state.notice && (this.noticeFor -= dt) <= 0) this.set({ notice: null });

    // The arcade's state only ever changes how the world looks and sounds, and always softly.
    const swap = swapView();
    const ease = (v: number, to: number, seconds: number) => { const n = v + (to - v) * (1 - Math.exp(-dt / seconds)); return Math.abs(n - to) < 0.002 ? to : n; };
    this.gold = ease(this.gold, swap.golden ? 1 : 0, 0.7);
    this.sun = ease(this.sun, swap.weather === "sun" ? 1 : 0, 1.6);
    this.storm = ease(this.storm, swap.weather === "storm" ? 1 : 0, 1.6);
    this.menu = ease(this.menu, this.sim ? 0 : 1, this.motion.matches ? 0.001 : 0.35);

    const burning = this.sim ? Math.max(0, ...this.sim.ships.map((s) => (s.state === "sail" ? s.lit : 0))) : 0;
    this.sound.frame({ playing: screen === "play", burning, sun: this.sun, storm: this.storm });
    const looks = ["dusk", "midnight", "mist", "harvest", "aurora"] as const;
    const at = entries.findIndex((e) => e.id === selected);
    this.renderer?.draw({ sim: this.sim, look: this.sim && level ? level.look : looks[Math.max(0, at) % looks.length], menu: this.menu, gold: this.gold, sun: this.sun, storm: this.storm, t: this.clock, dt, reduced: this.motion.matches, frozen: screen === "paused" });
  };
}
