// Cartoon ships, seen bow-on. Origin is the waterline under the bow, up is negative y.
import type { ShipKind } from "../../tools/level-rules.mjs";
import { INK, mixHex } from "./palette";

type Ctx = CanvasRenderingContext2D;
interface Mast { x: number; top: number; w: number; h: number; lean?: number }
interface Build { hw: number; hh: number; masts: Mast[]; hull: string; plank: string; sail: string; sailLow: string; eye: "round" | "angry" | "sleepy" | "hollow" | "proud" }

const BUILD: Record<ShipKind, Build> = {
  sloop: { hw: 34, hh: 36, masts: [{ x: 0, top: 100, w: 58, h: 46 }], hull: "#4fc9b4", plank: "#2f9490", sail: "#dcfff1", sailLow: "#a5ecd8", eye: "round" },
  cutter: { hw: 24, hh: 34, masts: [{ x: 0, top: 112, w: 40, h: 62, lean: 9 }], hull: "#9bdc5a", plank: "#5fa246", sail: "#f2ffd2", sailLow: "#c9ee94", eye: "angry" },
  galleon: { hw: 46, hh: 48, masts: [{ x: -32, top: 98, w: 40, h: 36 }, { x: 32, top: 98, w: 40, h: 36 }, { x: 0, top: 124, w: 60, h: 56 }], hull: "#6f8df0", plank: "#4660bd", sail: "#e0e9ff", sailLow: "#b2c3fa", eye: "sleepy" },
  phantom: { hw: 34, hh: 40, masts: [{ x: 0, top: 108, w: 66, h: 58 }], hull: "#b79af2", plank: "#8465c9", sail: "#f3eaff", sailLow: "#d2bcfb", eye: "hollow" },
  captain: { hw: 48, hh: 52, masts: [{ x: -34, top: 104, w: 40, h: 40 }, { x: 34, top: 104, w: 40, h: 40 }, { x: 0, top: 132, w: 62, h: 50 }], hull: "#f06fae", plank: "#b8417f", sail: "#ffe3f1", sailLow: "#fab4d5", eye: "proud" },
};

export interface ShipLook { kind: ShipKind; t: number; lit: number; hurt: number; scared?: boolean }

function paint(ctx: Ctx, fill: string, width = 3.6) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.stroke(); }

function sail(ctx: Ctx, m: Mast, b: Build, t: number, i: number, lit: number) {
  const sway = Math.sin(t * 2.1 + i * 1.7) * 3;
  const lean = m.lean ?? 0;
  const y0 = -m.top + 8, y1 = y0 + m.h, w = m.w / 2;
  // Mast and yard
  ctx.beginPath(); ctx.moveTo(m.x, -b.hh + 6); ctx.lineTo(m.x + lean, -m.top);
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = "#8a6a78"; ctx.lineWidth = 3.4; ctx.stroke();
  // Tattered cloth
  const x0 = m.x + lean;
  ctx.beginPath();
  ctx.moveTo(x0 - w, y0);
  ctx.quadraticCurveTo(x0, y0 - 5, x0 + w, y0);
  ctx.quadraticCurveTo(m.x + w + 9 + sway, (y0 + y1) / 2, m.x + w + 1 + sway, y1);
  const n = 5;
  for (let k = 1; k <= n; k++) {
    const x = m.x + w + sway + 1 - ((m.w + 2) * k) / n;
    const step = (m.w + 2) / n;
    ctx.lineTo(x + step * 0.55, y1 - (k % 2 ? 11 : 6) + sway * 0.4);
    ctx.lineTo(x, y1 + (k === n ? 0 : k % 2 ? 4 : 1));
  }
  ctx.quadraticCurveTo(m.x - w - 9 + sway, (y0 + y1) / 2, x0 - w, y0);
  ctx.closePath();
  paint(ctx, mixHex(b.sail, "#fffbd6", lit * 0.62));
  ctx.save(); ctx.clip();
  ctx.beginPath(); ctx.ellipse(m.x + sway + w * 0.35, y1 - 2, w * 1.1, m.h * 0.42, 0, 0, 7); ctx.fillStyle = mixHex(b.sailLow, "#ffeeb0", lit * 0.62); ctx.fill();
  ctx.restore();
  // A patch and a hole
  ctx.beginPath(); ctx.ellipse(m.x + lean * 0.6 - w * 0.4, y0 + m.h * 0.34, w * 0.17, w * 0.21, 0.3, 0, 7); ctx.fillStyle = b.plank; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  // Yard
  ctx.beginPath(); ctx.moveTo(x0 - w - 5, y0); ctx.quadraticCurveTo(x0, y0 - 6, x0 + w + 5, y0);
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = "#a88591"; ctx.lineWidth = 3; ctx.stroke();
  // Pennant
  const f = Math.sin(t * 5 + i) * 4;
  ctx.beginPath(); ctx.moveTo(x0, -m.top - 1); ctx.quadraticCurveTo(x0 + 9, -m.top - 6 + f, x0 + 21, -m.top + f * 0.6); ctx.quadraticCurveTo(x0 + 9, -m.top + 4 + f, x0, -m.top + 9); ctx.closePath();
  paint(ctx, b.plank, 2.8);
}

function eyes(ctx: Ctx, b: Build, t: number, lit: number, scared: boolean) {
  const gap = b.hw * 0.42, y = -b.hh * 0.54, blink = !scared && Math.sin(t * 1.3 + b.hw) > 0.985;
  const rx = b.hw * 0.26, ry = b.hh * 0.27;
  for (const side of [-1, 1]) {
    const x = side * gap;
    if (scared) {
      // Screwed-up eyes: the light is too much
      ctx.beginPath(); ctx.moveTo(x - side * -rx, y - ry * 0.7); ctx.lineTo(x - side * rx * 0.7, y); ctx.lineTo(x - side * -rx, y + ry * 0.7);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
      continue;
    }
    ctx.beginPath(); ctx.ellipse(x, y, rx, blink ? 1.5 : ry, 0, 0, 7);
    ctx.fillStyle = INK; ctx.fill();
    if (blink) continue;
    ctx.save(); ctx.clip();
    if (b.eye === "hollow") {
      ctx.beginPath(); ctx.arc(x, y + 2, rx * 0.5 + Math.sin(t * 3) * 0.8, 0, 7); ctx.fillStyle = "#fffbd0"; ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(x - side * rx * 0.12 + Math.sin(t * 0.8) * 1.4, y + ry * 0.12, rx * 0.66, 0, 7); ctx.fillStyle = "#fffbd0"; ctx.fill();
      ctx.beginPath(); ctx.arc(x - side * rx * 0.2 + Math.sin(t * 0.8) * 2, y + ry * 0.24, rx * 0.3, 0, 7); ctx.fillStyle = INK; ctx.fill();
    }
    ctx.restore();
    if (b.eye === "angry" || b.eye === "proud") {
      ctx.beginPath(); ctx.moveTo(x + side * rx * 1.25, y - ry * 1.35); ctx.lineTo(x - side * rx * 1.05, y - ry * 0.45); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    } else if (b.eye === "sleepy") {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0); ctx.closePath(); paint(ctx, mixHex(b.plank, "#ffeeb0", lit * 0.5), 2.6);
    }
  }
}

export function drawShip(ctx: Ctx, o: ShipLook) {
  const b = BUILD[o.kind];
  const { t, lit } = o;
  const scared = o.scared ?? lit > 0.5;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  b.masts.forEach((m, i) => sail(ctx, m, b, t, i, lit));
  // Hull: a fat bow with a raised rail
  const { hw, hh } = b;
  const hull = mixHex(b.hull, "#fff3a8", lit * 0.42);
  ctx.beginPath();
  ctx.moveTo(-hw - 3, -hh - 4);
  ctx.quadraticCurveTo(0, -hh + 9, hw + 3, -hh - 4);
  ctx.bezierCurveTo(hw + 1, -hh * 0.3, hw * 0.62, 6, 0, 14);
  ctx.bezierCurveTo(-hw * 0.62, 6, -hw - 1, -hh * 0.3, -hw - 3, -hh - 4);
  ctx.closePath();
  paint(ctx, hull, 4);
  ctx.save(); ctx.clip();
  // Shade, planks and a light rail
  ctx.beginPath(); ctx.ellipse(hw * 0.95, -hh * 0.2, hw * 0.62, hh * 0.95, 0.25, 0, 7); ctx.fillStyle = mixHex(b.plank, "#ffdf8a", lit * 0.4); ctx.globalAlpha *= 0.55; ctx.fill(); ctx.globalAlpha /= 0.55;
  ctx.strokeStyle = b.plank; ctx.lineWidth = 2.2;
  for (const k of [0.16, 0.86]) { ctx.beginPath(); ctx.moveTo(-hw * 1.1, -hh * k - 6); ctx.quadraticCurveTo(0, -hh * k + 7, hw * 1.1, -hh * k - 6); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-hw - 6, -hh - 6); ctx.quadraticCurveTo(0, -hh + 8, hw + 6, -hh - 6);
  ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.stroke(); ctx.strokeStyle = mixHex(b.sailLow, "#fff3a8", lit * 0.6); ctx.lineWidth = 4.6; ctx.stroke();
  eyes(ctx, b, t, lit, scared);
  // Mouth
  const my = -hh * 0.1;
  ctx.beginPath();
  if (scared) { ctx.ellipse(0, my + 1, hw * 0.17, hh * 0.13 + Math.sin(t * 22) * 1.2, 0, 0, 7); ctx.fillStyle = INK; ctx.fill(); }
  else if (o.kind === "captain") {
    // Seaweed moustache
    ctx.moveTo(0, my - 7); ctx.quadraticCurveTo(hw * 0.4, my - 13, hw * 0.62, my + 3 + Math.sin(t * 3) * 2); ctx.quadraticCurveTo(hw * 0.3, my + 5, 0, my);
    ctx.quadraticCurveTo(-hw * 0.3, my + 5, -hw * 0.62, my + 3 + Math.sin(t * 3 + 1) * 2); ctx.quadraticCurveTo(-hw * 0.4, my - 13, 0, my - 7); ctx.closePath(); paint(ctx, "#6b2b63", 3);
  } else {
    const w = hw * 0.36;
    ctx.moveTo(-w, my - 4); ctx.quadraticCurveTo(0, my + 6, w, my - 4); ctx.lineTo(w * 0.5, my + 4); ctx.lineTo(w * 0.25, my + 2); ctx.lineTo(0, my + 8); ctx.lineTo(-w * 0.25, my + 2); ctx.lineTo(-w * 0.5, my + 4); ctx.closePath();
    ctx.fillStyle = INK; ctx.fill();
  }
  if (o.kind === "captain") {
    // A captain's hat, squashed onto the bow
    const y = -hh - 2;
    ctx.beginPath(); ctx.moveTo(-hw * 0.86, y + 1); ctx.quadraticCurveTo(-hw * 0.5, y - 32, 0, y - 24); ctx.quadraticCurveTo(hw * 0.5, y - 32, hw * 0.86, y + 1); ctx.quadraticCurveTo(0, y + 15, -hw * 0.86, y + 1); ctx.closePath(); paint(ctx, "#5a2d86", 4);
    ctx.beginPath(); ctx.moveTo(-hw * 0.8, y + 1); ctx.quadraticCurveTo(0, y + 13, hw * 0.8, y + 1); ctx.strokeStyle = "#ffd257"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, y - 9, 7, 0, 7); paint(ctx, "#fffbd0", 3);
  }
  if (o.kind === "galleon") for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * (hw + 5), -hh - 14, 5, 7, 0, 0, 7); paint(ctx, "#fffbd0", 3); }
}

/** A round little ghost that floats off when its ship goes down. */
export function drawSpook(ctx: Ctx, t: number, tint: string) {
  ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(-15, 13); ctx.bezierCurveTo(-18, -26, 18, -26, 15, 13);
  for (let i = 0; i < 4; i++) { const x = 15 - i * 7.5; ctx.quadraticCurveTo(x - 1.9, 19 + Math.sin(t * 9 + i) * 2, x - 3.75, 12); ctx.quadraticCurveTo(x - 5.6, 7, x - 7.5, 13); }
  ctx.closePath(); paint(ctx, tint, 3);
  ctx.fillStyle = INK;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 5.5, -5, 2.6, 3.8, 0, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(0, 3, 3, 2.4, 0, 0, 7); ctx.fill();
}
export const spookTint = (kind: ShipKind) => BUILD[kind].sail;
export const hullTint = (kind: ShipKind) => BUILD[kind].hull;

/** The friendly one: a warm little fishing boat with its light on. */
export function drawFishingBoat(ctx: Ctx, t: number, lit: number, dir: number) {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.save(); ctx.scale(dir < 0 ? -1 : 1, 1);
  ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-6, -66); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = "#e9d9c4"; ctx.lineWidth = 2.6; ctx.stroke();
  const f = Math.sin(t * 5) * 3;
  ctx.beginPath(); ctx.moveTo(-6, -66); ctx.quadraticCurveTo(-18, -66 + f, -30, -58 + f); ctx.lineTo(-6, -52); ctx.closePath(); paint(ctx, "#ffcf4a", 3);
  ctx.beginPath(); ctx.roundRect(-1, -46, 25, 28, 5); paint(ctx, "#fff6ea");
  ctx.beginPath(); ctx.roundRect(-5, -51, 33, 8, 4); paint(ctx, "#ff6a4d");
  ctx.beginPath(); ctx.roundRect(6, -38, 12, 10, 3); paint(ctx, mixHex("#ffd257", "#fffbd0", lit), 2.8);
  // The fisher waves
  ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(-27, -38 + Math.sin(t * (4 + lit * 6)) * 5); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = "#ffcf4a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(-17, -32, 6.5, 0, 7); paint(ctx, "#f3b995", 3);
  ctx.beginPath(); ctx.moveTo(-26, -34); ctx.quadraticCurveTo(-17, -46, -8, -34); ctx.closePath(); paint(ctx, "#ffcf4a", 3);
  ctx.beginPath(); ctx.moveTo(-36, -22); ctx.quadraticCurveTo(0, -14, 40, -26); ctx.quadraticCurveTo(36, 8, 16, 9); ctx.lineTo(-22, 9); ctx.quadraticCurveTo(-35, 4, -36, -22); ctx.closePath(); paint(ctx, "#ff6a4d", 4);
  ctx.beginPath(); ctx.moveTo(-34, -11); ctx.quadraticCurveTo(0, -4, 37, -14); ctx.strokeStyle = "#fff6ea"; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}

export function drawCoin(ctx: Ctx, t: number) {
  const spin = Math.cos(t * 3.2);
  const w = Math.max(0.16, Math.abs(spin));
  ctx.lineJoin = "round";
  ctx.beginPath(); ctx.ellipse(3 * Math.sign(spin || 1) * (1 - w), 0, 14 * w + 2, 14, 0, 0, 7); paint(ctx, "#d98a1c", 3.4);
  ctx.beginPath(); ctx.ellipse(0, 0, 14 * w, 14, 0, 0, 7); ctx.fillStyle = "#ffcf3f"; ctx.fill();
  if (w < 0.3) return;
  ctx.save(); ctx.scale(w, 1);
  ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, 7); ctx.strokeStyle = "#e49a22"; ctx.lineWidth = 2.4; ctx.stroke();
  // Stamped with a little lighthouse
  ctx.beginPath(); ctx.moveTo(-3.6, 6.4); ctx.lineTo(-2, -3); ctx.lineTo(2, -3); ctx.lineTo(3.6, 6.4); ctx.closePath(); ctx.fillStyle = "#a35c0f"; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -5, 2.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-6, -7, 3.4, 1.8, -0.8, 0, 7); ctx.fillStyle = "#fff3b8"; ctx.fill();
  ctx.restore();
}
