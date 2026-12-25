// Draws the world on one canvas. It reads the simulation and never changes it.
import type { Look } from "../../tools/level-rules.mjs";
import { COIN_LIFE, BOAT_PATIENCE, HARBOUR_ANGLE, SHIPS, type GameEvent, type Sim } from "./sim";
import { makeLayout, place, type Layout } from "./layout";
import { INK, css, mix, mixHex, rgb, sceneFor, type Scene } from "./palette";
import { drawCoin, drawFishingBoat, drawShip, drawSpook, hullTint, spookTint } from "./ships";

export interface View {
  sim: Sim | null; look: Look; menu: number; gold: number; sun: number; storm: number; t: number; dt: number; reduced: boolean; frozen: boolean;
}
interface Bit { x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; size: number; color: string; kind: "dot" | "star" | "ring" | "spook" | "text"; text?: string }

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** Fixed pseudo-random number for index i, so scenery never jumps. */
const hash = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export class Renderer {
  layout: Layout = makeLayout(800, 600, 1);
  private readonly ctx: CanvasRenderingContext2D;
  private readonly veil: HTMLCanvasElement;
  private readonly veilCtx: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private shake = 0;
  private hornWave = -1;
  private power = 1;
  private demoBeam = -30;
  private demoLit = [0, 0, 0];
  private ratio = 1;
  private slow = 0;
  private quality = 1;
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.veil = document.createElement("canvas");
    this.veil.width = this.veil.height = 420;
    this.veilCtx = this.veil.getContext("2d")!;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    this.ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3_600_000 / (w * h))) * this.quality;
    this.canvas.width = Math.round(w * this.ratio);
    this.canvas.height = Math.round(h * this.ratio);
  }

  /** Drops the drawing resolution once or twice on machines that cannot keep up. */
  private watchSpeed(dt: number) {
    this.slow = clamp(this.slow + (dt > 0.024 ? dt : -dt * 0.6), 0, 5);
    if (this.slow > 2.5 && this.quality > 0.5) { this.quality *= 0.75; this.slow = 0; this.resize(); }
  }

  clear() { this.bits = []; this.shake = 0; this.hornWave = -1; }

  private add(b: Partial<Bit> & Pick<Bit, "x" | "y" | "color" | "kind">) {
    if (this.bits.length < 260) this.bits.push({ vx: 0, vy: 0, g: 0, age: 0, life: 0.8, size: 5, ...b });
  }
  private burst(x: number, y: number, n: number, color: string, speed: number, kind: Bit["kind"] = "dot", size = 5) {
    const u = this.layout.u;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.6, v = speed * u * (0.5 + Math.random() * 0.7);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - speed * u * 0.35, g: kind === "star" ? 60 * u : 260 * u, color, kind, size: size * u * (0.6 + Math.random() * 0.7), life: 0.5 + Math.random() * 0.5 });
    }
  }

  event(e: GameEvent, reduced: boolean) {
    const l = this.layout;
    const n = reduced ? 0.4 : 1;
    if (e.type === "wave" && e.n === 1) this.power = 1;
    if (e.type === "sink") {
      const p = place(l, e.ship.a, e.ship.r);
      const s = p.s * SHIPS[e.ship.kind].size;
      this.burst(p.x, p.y, 12 * n, "#dffcff", 190, "dot", 6);
      this.burst(p.x, p.y - 40 * s, 7 * n, hullTint(e.ship.kind), 170, "star", 8);
      this.add({ kind: "ring", x: p.x, y: p.y, color: "#ffffff", size: 60 * s, life: 0.7 });
      this.add({ kind: "spook", x: p.x, y: p.y - 34 * s, vy: -58 * l.u, color: spookTint(e.ship.kind), size: Math.max(0.65, s), life: 1.5 });
      this.add({ kind: "text", x: p.x, y: p.y - 84 * s, vy: -30 * l.u, color: e.combo > 1 ? "#ffe27a" : "#ffffff", size: (e.combo > 1 ? 25 : 21) * Math.max(0.8, l.u), life: 1.1, text: e.combo > 1 ? `+${e.points}  ×${e.combo}` : `+${e.points}` });
    } else if (e.type === "crash") {
      const p = place(l, e.ship.a, 0);
      this.shake = reduced ? 0 : 1;
      this.burst(p.x, p.y, 16 * n, "#8a6a78", 260, "dot", 8);
      this.burst(p.x, p.y, 8 * n, "#ff6a4d", 220, "star", 9);
      this.add({ kind: "ring", x: p.x, y: p.y, color: "#ff6a4d", size: 110 * l.u, life: 0.8 });
    } else if (e.type === "coin") {
      const p = place(l, e.coin.a, e.coin.r);
      this.burst(p.x, p.y - 8, 8 * n, "#ffd84f", 150, "star", 7);
      this.add({ kind: "ring", x: p.x, y: p.y, color: "#ffe27a", size: 34 * l.u, life: 0.45 });
    } else if (e.type === "task") {
      const p = e.kind === "boat" ? place(l, e.a, e.r) : { x: l.cx, y: l.ly - 20 * l.u };
      for (const c of ["#ffd84f", "#7ff0c8", "#ff8a6b"]) this.burst(p.x, p.y, 9 * n, c, 330, "star", 10);
    } else if (e.type === "horn") this.hornWave = 0;
    else if (e.type === "dive") {
      const p = place(l, e.ship.a, e.ship.r);
      this.burst(p.x, p.y, 14 * n, "#dffcff", 200, "dot", 7);
    }
  }

  draw(v: View) {
    const { ctx } = this;
    const { t, sim } = v;
    const dt = v.frozen ? 0 : v.dt;
    this.watchSpeed(v.dt);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const l = (this.layout = makeLayout(w, h, v.menu));
    const c = sceneFor(v.look, v.sun, v.storm);
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake > 0) { const k = this.shake * this.shake * 9 * l.u; ctx.translate(Math.sin(t * 61) * k, Math.cos(t * 47) * k); }
    this.power += ((sim?.phase === "lost" ? 0 : 1) - this.power) * Math.min(1, dt * 3);

    // On the first screen the lamp sweeps by itself over a few ghosts that shy from it.
    if (!sim) this.demoBeam = Math.sin(t * 0.42) * 58;
    const beam = sim ? sim.beam : this.demoBeam;
    const half = (sim ? sim.level.beam.width : 20) / 2;

    this.sky(l, c, v);
    this.sea(l, c, v);
    this.reef(l, c, t);
    this.beam(l, beam, half, v, 0.95);
    this.actors(l, v, beam, half);
    this.rocks(l, c, t);
    this.island(l, c, t, v);
    this.beam(l, beam, half, v, 0.3);
    this.lighthouse(l, beam, v);
    if (v.gold > 0.01) this.sparkles(l, beam, half, v);
    this.horn(l, dt);
    this.particles(l, dt, t);
    if (v.storm > 0.02) this.rain(l, v);
  }

  private sky(l: Layout, c: Scene, v: View) {
    const { ctx } = this;
    const { t } = v;
    const g = ctx.createLinearGradient(0, 0, 0, l.hy);
    g.addColorStop(0, css(c.skyTop)); g.addColorStop(0.62, css(c.skyMid)); g.addColorStop(1, css(c.skyLow));
    ctx.fillStyle = g; ctx.fillRect(-20, -20, l.w + 40, l.hy + 24);
    const night = (1 - v.sun) * (1 - v.storm * 0.8);
    if (night > 0.03) {
      ctx.fillStyle = "#fffbe8";
      for (let i = 0; i < 70; i++) {
        const y = hash(i + 200) * l.hy * 0.82;
        ctx.globalAlpha = night * (0.35 + 0.5 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.4) + i))) * (1 - y / l.hy);
        const r = 0.8 + hash(i + 90) * 1.5;
        ctx.beginPath(); ctx.arc(hash(i) * l.w, y, r, 0, TAU); ctx.fill();
      }
    }
    if (v.look === "aurora" && night > 0.03) {
      for (let k = 0; k < 3; k++) {
        const y = l.hy * (0.3 + k * 0.16);
        ctx.globalAlpha = night * 0.2;
        ctx.fillStyle = ["#7ff0c8", "#8fb4ff", "#d79bff"][k];
        ctx.beginPath(); ctx.moveTo(-20, y);
        for (let x = -20; x <= l.w + 60; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.007 + t * 0.3 + k * 2) * 26 * l.u);
        for (let x = l.w + 60; x >= -20; x -= 40) ctx.lineTo(x, y - 58 * l.u + Math.sin(x * 0.009 + t * 0.24 + k) * 30 * l.u);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Moon on the right, sun on the left: a buy brings the sun up, and it sets again later.
    const r = 40 * l.u;
    const mx = Math.min(l.w - r * 1.5, l.cx + l.w * 0.24), my = Math.max(r * 1.6, l.hy * 0.5) + v.sun * l.hy * 0.9;
    ctx.save(); ctx.beginPath(); ctx.rect(-20, -20, l.w + 40, l.hy + 20); ctx.clip();
    if (v.sun < 0.98) {
      ctx.globalAlpha = (1 - v.sun) * (1 - v.storm * 0.55);
      ctx.fillStyle = css(c.moon, 0.13); ctx.beginPath(); ctx.arc(mx, my, r * 1.9, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx, my, r * 1.42, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fillStyle = css(c.moon); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4 * l.u; ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = css(mix(c.moon, c.skyMid, 0.28));
      for (const [x, y, s] of [[-0.35, -0.3, 0.24], [0.4, 0.1, 0.17], [-0.1, 0.5, 0.2], [0.25, -0.55, 0.11]]) { ctx.beginPath(); ctx.arc(mx + x * r, my + y * r, s * r, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (v.sun > 0.02) {
      const sx = Math.max(r * 1.6, l.cx - l.w * 0.24), sy = lerp(l.hy + r * 1.5, Math.max(r * 1.7, l.hy * 0.55), v.sun);
      ctx.globalAlpha = Math.min(1, v.sun * 1.5);
      ctx.fillStyle = "rgba(255,224,122,.28)";
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.08);
      for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(-7 * l.u, -r * 1.2); ctx.lineTo(0, -r * (1.75 + 0.12 * Math.sin(t * 2 + i))); ctx.lineTo(7 * l.u, -r * 1.2); ctx.fillStyle = "#ffe07a"; ctx.fill(); }
      ctx.restore();
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fillStyle = "#ffd257"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4 * l.u; ctx.stroke();
      ctx.beginPath(); ctx.arc(sx - r * 0.25, sy - r * 0.25, r * 0.5, 0, TAU); ctx.fillStyle = "#ffe99a"; ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Clouds
    for (let i = 0; i < 7; i++) {
      const s = l.u * (0.6 + hash(i + 5) * 0.75), span = l.w + 340 * s;
      const x = ((hash(i + 31) * span + t * (4 + hash(i) * 6) * (1 + v.storm * 2)) % span) - 170 * s;
      const y = l.hy * (0.24 + hash(i + 60) * 0.6);
      this.cloud(x, y, s * (1 + v.storm * 0.35), c, i);
    }
    // Far shore
    ctx.fillStyle = css(c.hill);
    for (const [x, wd, hh] of [[0.06, 0.2, 34], [0.24, 0.12, 20], [0.8, 0.16, 26], [0.97, 0.16, 40]]) {
      ctx.beginPath(); ctx.ellipse(x * l.w, l.hy + 2, wd * l.w * 0.5 + 24 * l.u, hh * l.u, 0, Math.PI, 0); ctx.fill();
    }
    if (v.look === "mist" || v.storm > 0) {
      ctx.fillStyle = css(c.skyLow, v.look === "mist" ? 0.35 : 0.3 * v.storm);
      ctx.fillRect(-20, l.hy - 26 * l.u, l.w + 40, 30 * l.u);
    }
    ctx.restore();
  }

  private cloud(x: number, y: number, s: number, c: Scene, i: number) {
    const { ctx } = this;
    const puffs = [[-54, 0, 24], [-24, -14, 32], [16, -20 - hash(i) * 10, 36], [50, -4, 26]];
    const shape = (dy: number, grow: number) => {
      ctx.beginPath();
      for (const [px, py, r] of puffs) { ctx.moveTo(x + (px + r) * s, y + (py + dy) * s); ctx.arc(x + px * s, y + (py + dy) * s, (r + grow) * s, 0, TAU); }
      ctx.rect(x - 62 * s, y + (dy - 4) * s, 124 * s, (22 + grow) * s);
    };
    shape(6, 0); ctx.fillStyle = css(c.cloudLow); ctx.fill();
    shape(-1, -4); ctx.fillStyle = css(c.cloud); ctx.fill();
  }

  private sea(l: Layout, c: Scene, v: View) {
    const { ctx } = this;
    const { t } = v;
    ctx.fillStyle = css(c.seaFar); ctx.fillRect(-20, l.hy, l.w + 40, l.h - l.hy + 20);
    const bottom = Math.min(l.h, l.ground + 40 * l.u), rows = 10;
    for (let i = 0; i < rows; i++) {
      const k = i / (rows - 1);
      const y = l.hy + (bottom - l.hy) * (0.03 + 0.9 * k ** 1.55);
      const wl = lerp(24, 132, k) * l.u, amp = lerp(1.6, 9, k) * l.u * (1 + v.storm * 0.6);
      const drift = (i % 2 ? 1 : -1) * t * lerp(4, 15, k) * l.u * (1 + v.storm * 0.8);
      const bob = Math.sin(t * 1.1 + i * 1.3) * amp * 0.35;
      const start = -wl * 2 + (((drift % wl) + wl) % wl);
      ctx.beginPath(); ctx.moveTo(start, y + bob);
      for (let x = start; x < l.w + wl; x += wl) ctx.quadraticCurveTo(x + wl / 2, y + bob - amp * 2, x + wl, y + bob);
      ctx.lineTo(l.w + 40, bottom + 60); ctx.lineTo(-40, bottom + 60); ctx.closePath();
      ctx.fillStyle = css(mix(c.seaFar, c.seaNear, clamp(k * 1.05 + (i % 2 ? 0.06 : -0.02)))); ctx.fill();
      ctx.beginPath(); ctx.moveTo(start, y + bob);
      for (let x = start; x < l.w + wl; x += wl) ctx.quadraticCurveTo(x + wl / 2, y + bob - amp * 2, x + wl, y + bob);
      ctx.strokeStyle = css(c.foam, 0.16 + 0.1 * v.storm); ctx.lineWidth = lerp(1, 3.2, k) * l.u; ctx.stroke();
    }
    // Moon or sun glitter
    const r = 40 * l.u, gx = lerp(Math.min(l.w - r * 1.5, l.cx + l.w * 0.24), Math.max(r * 1.6, l.cx - l.w * 0.24), v.sun);
    ctx.fillStyle = css(mix(c.moon, rgb("#ffe07a"), v.sun), 0.34 * (1 - v.storm * 0.7));
    for (let i = 0; i < 9; i++) {
      const k = i / 9, y = l.hy + 8 * l.u + k * k * (l.ly - l.hy) * 0.9;
      const wd = (12 + k * 34) * l.u * (0.6 + 0.4 * Math.sin(t * 2 + i * 1.9));
      ctx.beginPath(); ctx.ellipse(gx + Math.sin(t * 1.2 + i * 2) * 6 * l.u, y, wd, lerp(1.4, 4, k) * l.u, 0, 0, TAU); ctx.fill();
    }
  }

  private reef(l: Layout, c: Scene, t: number) {
    const { ctx } = this;
    const pulse = 1 + Math.sin(t * 1.4) * 0.015;
    ctx.fillStyle = css(c.foam, 0.2);
    ctx.beginPath(); ctx.ellipse(l.cx, l.ly + 24 * l.u, l.rx * 1.2 * pulse, (l.ry + 34 * l.u) * pulse, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css(mix(c.seaFar, c.foam, 0.28), 0.75);
    ctx.beginPath(); ctx.ellipse(l.cx, l.ly + 28 * l.u, l.rx * 1.05, l.ry + 20 * l.u, 0, 0, TAU); ctx.fill();
  }

  private wedge(l: Layout, a: number, half: number, stretch = 1) {
    const { ctx } = this;
    ctx.beginPath(); ctx.moveTo(l.cx, l.ly);
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const at = a - half + (i / steps) * half * 2, rad = (at * Math.PI) / 180;
      const d = place(l, clamp(at, -89, 89), 1).far * stretch;
      ctx.lineTo(l.cx + Math.sin(rad) * d, l.ly - Math.cos(rad) * d);
    }
    ctx.closePath();
  }

  private beam(l: Layout, a: number, half: number, v: View, strength: number) {
    const { ctx } = this;
    const on = strength * this.power;
    if (on < 0.01) return;
    const far = place(l, a, 1).far;
    const outer = mixHex("#fff2b0", "#ffb81f", v.gold), core = mixHex("#fffbe0", "#ffd84f", v.gold);
    const o = rgbOf(outer), i = rgbOf(core);
    const g = ctx.createRadialGradient(l.cx, l.ly, 6 * l.u, l.cx, l.ly, far);
    g.addColorStop(0, css(o, 0.78 * on)); g.addColorStop(0.55, css(o, 0.44 * on)); g.addColorStop(1, css(o, 0.26 * on));
    this.wedge(l, a, half); ctx.fillStyle = g; ctx.fill();
    const g2 = ctx.createRadialGradient(l.cx, l.ly, 6 * l.u, l.cx, l.ly, far);
    g2.addColorStop(0, css(i, 0.85 * on)); g2.addColorStop(0.6, css(i, 0.42 * on)); g2.addColorStop(1, css(i, 0.3 * on));
    this.wedge(l, a, half * 0.45); ctx.fillStyle = g2; ctx.fill();
  }

  private actors(l: Layout, v: View, beam: number, half: number) {
    const { ctx } = this;
    const { t, sim } = v;
    const list: { y: number; draw: () => void }[] = [];
    if (!sim) {
      const demo = [["sloop", -52, 0.62], ["galleon", 28, 0.72], ["cutter", 61, 0.42]] as const;
      demo.forEach(([kind, a0, r0], i) => {
        const a = a0 + Math.sin(t * 0.3 + i * 2) * 5, p = place(l, a, r0 + Math.sin(t * 0.4 + i) * 0.05);
        this.demoLit[i] = clamp(this.demoLit[i] + (Math.abs(a - beam) < half + 6 ? 0.08 : -0.05));
        list.push({ y: p.y, draw: () => this.ship(p.x, p.y, p.s * SHIPS[kind].size, kind, t + i * 3, this.demoLit[i], 1, 1, 0) });
      });
    } else {
      for (const coin of sim.coins) {
        if (coin.age < 0) continue;
        const p = place(l, coin.a, coin.r), left = COIN_LIFE - coin.age;
        const pop = clamp(coin.age * 4), s = Math.max(p.s, 0.62 * l.u) * (pop + Math.sin(pop * Math.PI) * 0.35) * (1 + coin.held * 1.4);
        list.push({ y: p.y, draw: () => {
          ctx.save();
          ctx.globalAlpha = left < 2.2 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 7)) : 1;
          ctx.fillStyle = "rgba(29,20,54,.35)"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 5 * s, 17 * s, 5 * s, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(255,243,184,.75)"; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.ellipse(p.x, p.y + 5 * s, (20 + Math.sin(t * 3 + coin.phase) * 4) * s, 7 * s, 0, 0, TAU); ctx.stroke();
          ctx.translate(p.x, p.y - (12 + Math.sin(t * 2.6 + coin.phase) * 4) * s); ctx.scale(s, s); drawCoin(ctx, t + coin.phase);
          ctx.restore();
        } });
      }
      for (const b of sim.boats) {
        const p = place(l, b.a, b.r);
        list.push({ y: p.y + 1, draw: () => {
          ctx.save();
          const s = Math.max(p.s, 0.62 * l.u);
          ctx.globalAlpha = b.state === "gone" ? clamp(1 - b.t) : b.state === "home" ? clamp(2.5 - b.t) : clamp(b.t * 3);
          this.wake(p.x, p.y, 44 * s, t);
          ctx.translate(p.x, p.y + Math.sin(t * 2) * 2 * s); ctx.rotate(Math.sin(t * 1.7) * 0.05); ctx.scale(s, s);
          drawFishingBoat(ctx, t, b.lit, HARBOUR_ANGLE - b.a);
          if (b.state === "sea") {
            // Ring: how long the boat will wait for a light.
            const k = b.left / BOAT_PATIENCE;
            ctx.beginPath(); ctx.arc(0, -88, 12, 0, TAU); ctx.fillStyle = INK; ctx.fill();
            ctx.beginPath(); ctx.moveTo(0, -88); ctx.arc(0, -88, 8.5, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.closePath(); ctx.fillStyle = k < 0.3 ? "#ff8a6b" : "#7ff0c8"; ctx.fill();
          }
          ctx.restore();
        } });
      }
      for (const s of sim.ships) {
        const p = place(l, s.a, s.r), scale = p.s * SHIPS[s.kind].size;
        let alpha = 1, down = 0, tilt = 0;
        if (s.state === "sink") { down = s.t / 1.2; tilt = Math.min(0.5, s.t * 0.6) * (s.a < 0 ? -1 : 1); alpha = clamp((1.5 - s.t) * 3); }
        else if (s.state === "crash") { tilt = Math.min(0.42, s.t * 2) * (s.a < 0 ? 1 : -1); alpha = clamp((1.4 - s.t) * 1.6); }
        else if (s.state === "dive") { down = s.t < 0.7 ? s.t / 0.7 : clamp((1.4 - s.t) / 0.7); }
        else {
          alpha = clamp(s.t * 2.5);
          // Phantoms thin out in the dark, but never vanish: eyes and wake stay.
          if (s.kind === "phantom") alpha *= lerp(0.38 + 0.14 * Math.sin(s.phase * 1.6), 1, s.lit);
        }
        list.push({ y: p.y, draw: () => {
          this.ship(p.x, p.y, scale, s.kind, t + s.id * 1.3, s.state === "sail" ? s.lit : s.state === "sink" ? 1 : 0, s.hp / s.maxHp, alpha, down, tilt, s.push > 0);
        } });
      }
    }
    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();
  }

  private wake(x: number, y: number, w: number, t: number) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(20,14,48,.3)"; ctx.beginPath(); ctx.ellipse(x, y + w * 0.12, w * 1.15, w * 0.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(235,252,255,.75)"; ctx.lineWidth = Math.max(1.2, w * 0.06); ctx.lineCap = "round";
    const k = Math.sin(t * 3) * 0.06;
    ctx.beginPath(); ctx.ellipse(x, y + w * 0.1, w * (1 + k), w * 0.26, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y + w * 0.2, w * (0.62 - k), w * 0.2, 0, 0.5, Math.PI - 0.5); ctx.stroke();
  }

  private ship(x: number, y: number, s: number, kind: keyof typeof SHIPS, t: number, lit: number, health: number, alpha: number, down: number, tilt = 0, blown = false) {
    const { ctx } = this;
    if (alpha <= 0.01) return;
    const wide = 46 * s;
    ctx.save();
    ctx.globalAlpha = Math.max(alpha, alpha > 0.3 ? 0.75 : alpha);
    this.wake(x, y, wide, t);
    ctx.restore();
    const paintInto = (c: CanvasRenderingContext2D, k: number) => {
      c.translate(0, Math.sin(t * 2.2) * 2.4 * k + down * 150 * k);
      c.rotate(tilt + Math.sin(t * 1.6) * 0.055 + (lit > 0.5 && health < 1 ? Math.sin(t * 46) * 0.03 : 0) + (blown ? 0.12 : 0));
      c.scale(k, k);
      drawShip(c, { kind, t, lit, hurt: 1 - health });
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 200 * s, y - 220 * s, 400 * s, 220 * s + 9 * s); ctx.clip();
    if (alpha > 0.97) { ctx.translate(x, y); paintInto(ctx, s); }
    else {
      // Half-seen ships go through a side canvas, so overlapping parts do not show through.
      const v = this.veilCtx, k = Math.min(1.6, s * this.ratio);
      v.setTransform(1, 0, 0, 1, 0, 0); v.clearRect(0, 0, 420, 420);
      v.save(); v.translate(210, 330); paintInto(v, k); v.restore();
      ctx.globalAlpha = alpha;
      const f = s / k;
      ctx.drawImage(this.veil, x - 210 * f, y - 330 * f, 420 * f, 420 * f);
    }
    ctx.restore();
    if (health < 0.999 && health > 0 && down === 0 && tilt === 0) {
      const w = 48 * s, h = Math.max(5, 8 * s), top = y - (kind === "galleon" || kind === "captain" ? 146 : 124) * s;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x - w / 2 - 2, top - 2, w + 4, h + 4, h); ctx.fill();
      ctx.fillStyle = "#8df5d2"; ctx.beginPath(); ctx.roundRect(x - w / 2, top, Math.max(h, w * health), h, h); ctx.fill();
    }
  }

  private rocks(l: Layout, c: Scene, t: number) {
    const { ctx } = this;
    ctx.lineJoin = "round";
    const list: { x: number; y: number; s: number; i: number }[] = [];
    for (let i = 0; i < 15; i++) {
      const a = -86 + i * 12.3 + (hash(i + 3) - 0.5) * 5;
      if (Math.abs(a - HARBOUR_ANGLE) < 9) continue;
      const p = place(l, a, 0);
      list.push({ x: lerp(l.cx, p.x, 0.97), y: lerp(l.ly, p.y, 0.92) + 5 * l.u, s: l.u * (0.75 + hash(i + 40) * 0.6), i });
    }
    list.sort((p, q) => p.y - q.y);
    for (const { x, y, s, i } of list) {
      const w = 21 * s, h = (24 + hash(i + 8) * 18) * s, flip = i % 2 ? 1 : -1;
      ctx.strokeStyle = css(c.foam, 0.85); ctx.lineWidth = 3.5 * s; ctx.beginPath(); ctx.ellipse(x, y + 2 * s, w * (1.28 + Math.sin(t * 2 + i) * 0.07), 7 * s, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - w, y + 4 * s); ctx.lineTo(x - w * 0.72, y - h * 0.5); ctx.lineTo(x - flip * w * 0.2, y - h); ctx.lineTo(x + w * 0.5, y - h * 0.62); ctx.lineTo(x + w, y + 4 * s); ctx.quadraticCurveTo(x, y + 11 * s, x - w, y + 4 * s); ctx.closePath();
      ctx.fillStyle = css(c.rock); ctx.fill();
      ctx.save(); ctx.clip(); ctx.beginPath(); ctx.moveTo(x - flip * w * 0.2, y - h); ctx.lineTo(x + w * 0.05, y - h * 0.3); ctx.lineTo(x - w * 0.2, y + 12 * s); ctx.lineTo(x - w * 1.2, y + 12 * s); ctx.lineTo(x - w, y - h); ctx.closePath(); ctx.fillStyle = css(mix(c.rock, [255, 255, 255], 0.2)); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.moveTo(x - w, y + 4 * s); ctx.lineTo(x - w * 0.72, y - h * 0.5); ctx.lineTo(x - flip * w * 0.2, y - h); ctx.lineTo(x + w * 0.5, y - h * 0.62); ctx.lineTo(x + w, y + 4 * s);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.6 * l.u; ctx.stroke();
    }
  }

  private island(l: Layout, c: Scene, t: number, v: View) {
    const { ctx } = this;
    const { u, cx, ground: gy } = l;
    // Harbour: a plank pier and two green lamps
    const p = place(l, HARBOUR_ANGLE, 0);
    const line = (width: number, color: string) => { ctx.beginPath(); ctx.moveTo(p.x - 12 * u, p.y + 8 * u); ctx.lineTo(cx + 142 * u, gy + 8 * u); ctx.strokeStyle = color; ctx.lineWidth = width * u; ctx.lineCap = "butt"; ctx.stroke(); };
    line(23, INK); line(16, "#b57a4f");
    ctx.setLineDash([2.4 * u, 8 * u]); line(16, "#7c4a3c"); ctx.setLineDash([]);
    for (const s of [-1, 1]) {
      const x = p.x + s * 21 * u, y = p.y + (s < 0 ? 0 : 6) * u;
      ctx.beginPath(); ctx.moveTo(x, y + 8 * u); ctx.lineTo(x, y - 25 * u); ctx.strokeStyle = INK; ctx.lineWidth = 9 * u; ctx.lineCap = "round"; ctx.stroke(); ctx.strokeStyle = "#b57a4f"; ctx.lineWidth = 3.6 * u; ctx.stroke();
      ctx.fillStyle = "rgba(127,240,200,.26)"; ctx.beginPath(); ctx.arc(x, y - 31 * u, (15 + Math.sin(t * 3 + s) * 2) * u, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 31 * u, 7 * u, 0, TAU); ctx.fillStyle = "#7ff0c8"; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3 * u; ctx.stroke();
    }
    const rim = () => {
      ctx.moveTo(-40, gy + 46 * u);
      ctx.bezierCurveTo(cx - 260 * u, gy + 40 * u, cx - 210 * u, gy - 12 * u, cx - 96 * u, gy - 15 * u);
      ctx.bezierCurveTo(cx - 30 * u, gy - 26 * u, cx + 40 * u, gy - 26 * u, cx + 98 * u, gy - 14 * u);
      ctx.bezierCurveTo(cx + 210 * u, gy - 10 * u, cx + 260 * u, gy + 40 * u, l.w + 40, gy + 46 * u);
    };
    ctx.save(); ctx.translate(0, -9 * u); ctx.beginPath(); rim(); ctx.strokeStyle = css(c.foam, 0.6); ctx.lineWidth = 9 * u; ctx.stroke(); ctx.restore();
    ctx.beginPath(); rim(); ctx.lineTo(l.w + 40, l.h + 30); ctx.lineTo(-40, l.h + 30); ctx.closePath(); ctx.fillStyle = css(c.grass); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = css(mix(c.grass, [255, 255, 220], 0.13));
    ctx.beginPath(); ctx.ellipse(cx, gy + 14 * u, 250 * u, 28 * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#c9a77c"; ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(cx - 13 * u, gy); ctx.quadraticCurveTo(cx - 20 * u, gy + 60 * u, cx - 62 * u, l.h + 20); ctx.lineTo(cx + 34 * u, l.h + 20); ctx.quadraticCurveTo(cx + 14 * u, gy + 60 * u, cx + 13 * u, gy); ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
    ctx.beginPath(); rim(); ctx.strokeStyle = INK; ctx.lineWidth = 11 * u; ctx.lineCap = "round"; ctx.stroke();
    ctx.beginPath(); rim(); ctx.strokeStyle = css(mix(c.rock, [255, 255, 255], 0.12)); ctx.lineWidth = 4.5 * u; ctx.stroke();
    // Tufts and flowers
    for (let i = 0; i < 26; i++) {
      const x = hash(i + 300) * l.w, y = gy + 26 * u + hash(i + 340) * Math.max(10, l.h - gy - 20 * u);
      if (Math.abs(x - cx) < 60 * u) continue;
      const sway = Math.sin(t * 1.5 + i) * 2 * u;
      ctx.strokeStyle = css(mix(c.grass, rgb(INK), 0.38)); ctx.lineWidth = 2.4 * u;
      ctx.beginPath(); for (const d of [-4, 0, 4]) { ctx.moveTo(x + d * u * 0.4, y); ctx.lineTo(x + d * u + sway, y - (d ? 7 : 11) * u); } ctx.stroke();
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x + sway, y - 12 * u, 3.2 * u, 0, TAU); ctx.fillStyle = ["#ffd84f", "#ff9ab8", "#ffffff"][(i / 3) % 3 | 0]; ctx.fill(); }
    }
    // Keeper's cottage
    ctx.save(); ctx.translate(cx - 88 * u, gy + 10 * u); ctx.scale(u, u); ctx.lineJoin = "round";
    const box = (fill: string, w = 4) => { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };
    for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(20 + Math.sin(k * 5 + i) * 5 + k * 8, -62 - k * 34, 4 + k * 8, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.rect(14, -60, 11, 24); box("#a86a5a");
    ctx.beginPath(); ctx.rect(-32, -32, 64, 34); box("#fff1dd");
    ctx.beginPath(); ctx.moveTo(-41, -29); ctx.lineTo(-22, -54); ctx.lineTo(22, -54); ctx.lineTo(41, -29); ctx.closePath(); box("#4b6fae");
    ctx.beginPath(); ctx.roundRect(-22, -21, 17, 14, 3); box("#ffd257", 3.4);
    ctx.beginPath(); ctx.roundRect(6, -22, 16, 24, [8, 8, 0, 0]); box("#ff6a4d", 3.4);
    ctx.restore();
    void v;
  }

  private lighthouse(l: Layout, beam: number, v: View) {
    const { ctx } = this;
    const { gold, t } = v;
    const on = this.power;
    ctx.save(); ctx.translate(l.cx, l.ly); ctx.scale(l.u, l.u); ctx.lineJoin = "round"; ctx.lineCap = "round";
    const white = mixHex("#fff8ef", "#ffe9a3", gold), red = mixHex("#f2503f", "#f2a71b", gold), metal = mixHex("#46406e", "#b06c10", gold), roof = mixHex("#c93a36", "#ffc93c", gold), glass = mixHex("#ffe9a0", "#ffd84f", gold);
    const stroke = (w = 4) => { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };
    ctx.fillStyle = "rgba(20,14,48,.28)"; ctx.beginPath(); ctx.ellipse(6, 160, 62, 12, 0, 0, TAU); ctx.fill();
    // Tower
    const tower = () => { ctx.beginPath(); ctx.moveTo(-23, 30); ctx.lineTo(23, 30); ctx.quadraticCurveTo(28, 100, 40, 158); ctx.quadraticCurveTo(0, 170, -40, 158); ctx.quadraticCurveTo(-28, 100, -23, 30); ctx.closePath(); };
    tower(); ctx.fillStyle = white; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = red;
    for (const y of [46, 98]) { ctx.beginPath(); ctx.moveTo(-60, y); ctx.quadraticCurveTo(0, y + 12, 60, y); ctx.lineTo(60, y + 26); ctx.quadraticCurveTo(0, y + 38, -60, y + 26); ctx.fill(); }
    ctx.fillStyle = "rgba(29,20,54,.17)"; ctx.beginPath(); ctx.moveTo(8, 20); ctx.quadraticCurveTo(14, 100, 16, 180); ctx.lineTo(70, 180); ctx.lineTo(70, 20); ctx.fill();
    ctx.restore(); tower(); stroke(4.5);
    ctx.beginPath(); ctx.roundRect(-10, 132, 20, 31, [10, 10, 2, 2]); ctx.fillStyle = metal; ctx.fill(); stroke(3.6);
    ctx.beginPath(); ctx.arc(5, 149, 1.8, 0, TAU); ctx.fillStyle = "#ffd257"; ctx.fill();
    ctx.beginPath(); ctx.roundRect(-6, 82, 12, 15, 6); ctx.fillStyle = glass; ctx.fill(); stroke(3.2);
    // Lamp room
    ctx.beginPath(); ctx.rect(-17, -18, 34, 38); ctx.fillStyle = mixHex("#4a4676", glass, on); ctx.fill(); stroke(4);
    // The lens turns with the beam
    const side = Math.sin((beam * Math.PI) / 180);
    ctx.beginPath(); ctx.ellipse(side * 9, 0, 8 + 3 * Math.cos((beam * Math.PI) / 180), 13, 0, 0, TAU); ctx.fillStyle = mixHex("#8d88b5", "#ffffff", on); ctx.fill(); stroke(2.6);
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-6, 20); ctx.moveTo(6, -18); ctx.lineTo(6, 20); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    // Gallery and roof
    ctx.beginPath(); ctx.roundRect(-33, 19, 66, 12, 5); ctx.fillStyle = metal; ctx.fill(); stroke(4);
    ctx.beginPath(); for (const x of [-29, -18, 18, 29]) { ctx.moveTo(x, 19); ctx.lineTo(x, 7); } ctx.moveTo(-31, 7); ctx.lineTo(-17, 7); ctx.moveTo(17, 7); ctx.lineTo(31, 7); stroke(3);
    ctx.beginPath(); ctx.moveTo(-25, -17); ctx.quadraticCurveTo(-18, -42, 0, -47); ctx.quadraticCurveTo(18, -42, 25, -17); ctx.quadraticCurveTo(0, -10, -25, -17); ctx.closePath(); ctx.fillStyle = roof; ctx.fill(); stroke(4);
    ctx.beginPath(); ctx.moveTo(-14, -25); ctx.quadraticCurveTo(-10, -37, -2, -41); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -52, 5, 0, TAU); ctx.fillStyle = mixHex("#ffd257", "#fff3b8", gold); ctx.fill(); stroke(3);
    // The keeper on the gallery
    const lost = v.sim?.phase === "lost", won = v.sim?.phase === "won";
    ctx.save(); ctx.translate(-27, 18);
    const hop = won ? Math.abs(Math.sin(t * 8)) * 6 : Math.sin(t * 2.2) * 0.8;
    ctx.translate(0, -hop);
    ctx.beginPath(); ctx.moveTo(-7, 1); ctx.quadraticCurveTo(-7, -14, 0, -14); ctx.quadraticCurveTo(7, -14, 7, 1); ctx.closePath(); ctx.fillStyle = "#ffcf4a"; ctx.fill(); stroke(2.8);
    ctx.beginPath(); ctx.moveTo(5, -9); ctx.lineTo(12, lost ? -4 : won ? -20 : -13 + Math.sin(t * 4) * 1.5); stroke(5); ctx.strokeStyle = "#ffcf4a"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -18, 6, 0, TAU); ctx.fillStyle = "#c98a63"; ctx.fill(); stroke(2.6);
    ctx.beginPath(); ctx.moveTo(-9, -20); ctx.quadraticCurveTo(0, -33, 9, -20); ctx.closePath(); ctx.fillStyle = "#ffcf4a"; ctx.fill(); stroke(2.6);
    ctx.restore();
    ctx.restore();
    // Glow around the lamp
    if (on > 0.02) {
      const r = 74 * l.u * (1 + Math.sin(t * 3) * 0.04), col = rgbOf(mixHex("#fff2b0", "#ffc02e", gold));
      const g = ctx.createRadialGradient(l.cx, l.ly, 2, l.cx, l.ly, r);
      g.addColorStop(0, css(col, 0.75 * on)); g.addColorStop(0.35, css(col, 0.28 * on)); g.addColorStop(1, css(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(l.cx, l.ly, r, 0, TAU); ctx.fill();
    }
  }

  private star(x: number, y: number, r: number, color: string) {
    const { ctx } = this;
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fillStyle = color; ctx.fill();
  }

  private sparkles(l: Layout, beam: number, half: number, v: View) {
    const { ctx } = this;
    const { t } = v;
    const pace = v.reduced ? 0.5 : 1.3;
    for (let i = 0; i < 24; i++) {
      const cycle = t * pace * (0.6 + hash(i) * 0.5) + hash(i + 17), k = cycle % 1, seed = i + Math.floor(cycle) * 31;
      ctx.globalAlpha = Math.sin(k * Math.PI) * v.gold * (i < 14 ? this.power : 1);
      let x: number, y: number;
      if (i < 14) {
        const a = beam + (hash(seed + 5) * 2 - 1) * half * 0.9, rad = (a * Math.PI) / 180, d = place(l, clamp(a, -89, 89), 1).far * (0.12 + hash(seed + 9) * 0.82);
        x = l.cx + Math.sin(rad) * d; y = l.ly - Math.cos(rad) * d;
      } else { x = l.cx + (hash(seed + 5) - 0.5) * 62 * l.u; y = l.ly + (-40 + hash(seed + 9) * 190) * l.u; }
      this.star(x, y, (5 + hash(seed) * 7) * l.u, i % 3 ? "#fff6cf" : "#ffffff");
    }
    ctx.globalAlpha = 1;
  }

  private horn(l: Layout, dt: number) {
    if (this.hornWave < 0) return;
    this.hornWave += dt * 1.3;
    if (this.hornWave > 1) { this.hornWave = -1; return; }
    const { ctx } = this;
    for (let i = 0; i < 3; i++) {
      const k = this.hornWave - i * 0.1;
      if (k <= 0) continue;
      ctx.globalAlpha = (1 - k) * 0.7; ctx.strokeStyle = "#fffbe0"; ctx.lineWidth = (10 - i * 2) * l.u;
      ctx.beginPath(); ctx.ellipse(l.cx, l.ly, l.rx + k * l.w * 0.6, l.ry + k * (l.ly - l.hy) * 0.95, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private particles(l: Layout, dt: number, t: number) {
    const { ctx } = this;
    this.bits = this.bits.filter((b) => (b.age += dt) < b.life);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    for (const b of this.bits) {
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const k = b.age / b.life;
      ctx.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
      if (b.kind === "dot") { ctx.beginPath(); ctx.arc(b.x, b.y, b.size * (1 - k * 0.5), 0, TAU); ctx.fillStyle = b.color; ctx.fill(); }
      else if (b.kind === "star") this.star(b.x, b.y, b.size * (1.3 - k), b.color);
      else if (b.kind === "ring") { ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.size * (0.3 + k * 1.1), b.size * (0.3 + k * 1.1) * 0.36, 0, 0, TAU); ctx.strokeStyle = b.color; ctx.lineWidth = 6 * l.u * (1 - k) + 0.5; ctx.stroke(); }
      else if (b.kind === "spook") { ctx.save(); ctx.globalAlpha *= 0.92; ctx.translate(b.x + Math.sin(b.age * 5) * 9 * l.u, b.y); ctx.scale(b.size, b.size); ctx.rotate(Math.sin(b.age * 6) * 0.15); drawSpook(ctx, t, b.color); ctx.restore(); }
      else if (b.text) {
        const pop = Math.min(1, b.age * 8);
        const x = clamp(b.x, 60, l.w - 60);
        ctx.font = `${Math.round(b.size * pop)}px "Lilita One", sans-serif`; ctx.strokeStyle = INK; ctx.lineWidth = b.size * 0.28; ctx.strokeText(b.text, x, b.y); ctx.fillStyle = b.color; ctx.fillText(b.text, x, b.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  private rain(l: Layout, v: View) {
    const { ctx } = this;
    const n = v.reduced ? 30 : 95;
    ctx.strokeStyle = `rgba(214,232,246,${0.3 * v.storm})`; ctx.lineWidth = 1.6 * l.u; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const speed = (v.reduced ? 260 : 700) * (0.8 + hash(i) * 0.5), len = (12 + hash(i + 7) * 14) * l.u;
      const y = ((hash(i + 13) * l.h + v.t * speed) % (l.h + 60)) - 30, x = ((hash(i + 29) * (l.w + 200) - y * 0.22) % (l.w + 200) + l.w + 200) % (l.w + 200) - 40;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.22, y + len);
    }
    ctx.stroke();
    // Far lightning: a slow glow behind the clouds, never a flash
    if (!v.reduced) {
      const k = Math.max(0, Math.sin(v.t * 0.7) - 0.93) / 0.07;
      if (k > 0) { ctx.fillStyle = `rgba(222,228,255,${0.12 * k * v.storm})`; ctx.fillRect(-20, -20, l.w + 40, l.hy + 20); }
    }
  }
}

function rgbOf(color: string): [number, number, number] {
  if (color[0] === "#") return rgb(color);
  const m = color.match(/[\d.]+/g)!.map(Number);
  return [m[0], m[1], m[2]];
}
