// Where things sit on screen. The lamp is the centre of the sea: a ship at angle a is drawn exactly
// along the ray the beam takes at angle a, so what looks lit is lit.
import { MAX_ANGLE } from "./sim";

export interface Layout {
  w: number; h: number; cx: number; ly: number; hy: number; rx: number; ry: number; u: number; ground: number; portrait: boolean;
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** menu runs from 0 (play) to 1 (first screen), so the view glides between the two. */
export function makeLayout(w: number, h: number, menu: number): Layout {
  const portrait = w < h * 1.05;
  const u = clamp(Math.min(portrait ? w / 560 : w / 1000, h / 760), 0.5, 1.7);
  const ly = h * (portrait ? lerp(0.68, h < 740 ? 0.41 : 0.47, menu) : lerp(0.66, 0.6, menu));
  return {
    w, h, portrait, u, ly,
    cx: w * (portrait ? 0.5 : lerp(0.5, 0.73, menu)),
    hy: h * (portrait ? lerp(0.27, h < 740 ? 0.31 : 0.3, menu) : lerp(0.29, 0.32, menu)),
    rx: Math.max(portrait ? w * 0.27 : 0, 142 * u),
    ry: 88 * u,
    ground: ly + 158 * u,
  };
}

export function place(l: Layout, a: number, r: number) {
  const t = (a * Math.PI) / 180;
  const sx = Math.sin(t), sy = Math.cos(t);
  const side = (sx < 0 ? l.cx : l.w - l.cx) + 46 * l.u;
  const up = l.ly - l.hy - 6 * l.u;
  const far = ((Math.abs(sx) / side) ** 8 + (sy / up) ** 8) ** (-1 / 8);
  const near = ((sx / l.rx) ** 2 + (sy / l.ry) ** 2) ** -0.5;
  const d = near + (far - near) * Math.max(0, r) ** 0.88;
  const x = l.cx + sx * d, y = l.ly - sy * d;
  const depth = clamp((y - l.hy) / up, 0, 1);
  return { x, y, s: l.u * lerp(0.62, 1.3, depth), d, far };
}

export const angleAt = (l: Layout, x: number, y: number) => {
  // At or below the lamp the side of the pointer decides.
  const dy = Math.max(l.ly - y, 1);
  return clamp((Math.atan2(x - l.cx, dy) * 180) / Math.PI, -MAX_ANGLE, MAX_ANGLE);
};
