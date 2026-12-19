import type { Pixels, RGBA } from './types';

export const blank = (w: number, h: number): Pixels => new Uint8ClampedArray(w * h * 4);
export const clone = (p: Pixels): Pixels => new Uint8ClampedArray(p);
export const hexToRgba = (hex: string): RGBA => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, hex.length === 9 ? parseInt(hex.slice(7, 9), 16) : 255];
};
export const rgbaToHex = (c: ArrayLike<number>): string => '#' + [c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
export const getPx = (p: Pixels, w: number, x: number, y: number): RGBA => { const i = (y * w + x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; };
export const same = (a: ArrayLike<number>, b: ArrayLike<number>) => (a[3] === 0 && b[3] === 0) || (a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]);

export type Plot = (x: number, y: number) => void;

export function line(x0: number, y0: number, x1: number, y1: number, plot: Plot) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    plot(x0, y0);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}
export function rect(x0: number, y0: number, x1: number, y1: number, fill: boolean, plot: Plot) {
  const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(y0, y1), Math.max(y0, y1)];
  for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) if (fill || x === a || x === b || y === c || y === d) plot(x, y);
}
export function ellipse(x0: number, y0: number, x1: number, y1: number, fill: boolean, plot: Plot) {
  const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(y0, y1), Math.max(y0, y1)];
  const cx = (a + b) / 2, cy = (c + d) / 2, rx = (b - a + 1) / 2, ry = (d - c + 1) / 2;
  const inside = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) {
    if (!inside(x, y)) continue;
    if (fill || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) plot(x, y);
  }
}
/** Obszar o podobnym kolorze. contiguous=false zaznacza go na całym płótnie. */
export function floodMask(p: Pixels, w: number, h: number, x: number, y: number, tol = 0, contiguous = true): Uint8Array {
  const out = new Uint8Array(w * h), t = getPx(p, w, x, y);
  const ok = (i: number) => {
    const j = i * 4;
    if (t[3] === 0 || p[j + 3] === 0) return t[3] === p[j + 3];
    return Math.max(Math.abs(p[j] - t[0]), Math.abs(p[j + 1] - t[1]), Math.abs(p[j + 2] - t[2]), Math.abs(p[j + 3] - t[3])) <= tol;
  };
  if (!contiguous) { for (let i = 0; i < out.length; i++) if (ok(i)) out[i] = 1; return out; }
  const st = [y * w + x]; out[st[0]] = 1;
  while (st.length) {
    const i = st.pop()!, cx = i % w;
    for (const n of [cx > 0 ? i - 1 : -1, cx < w - 1 ? i + 1 : -1, i - w, i + w]) if (n >= 0 && n < out.length && !out[n] && ok(n)) { out[n] = 1; st.push(n); }
  }
  return out;
}
export function bounds(p: Pixels, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  let a = w, b = -1, c = h, d = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3]) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
  return b < 0 ? null : { x: a, y: c, w: b - a + 1, h: d - c + 1 };
}
export function blendOver(dst: Pixels, src: Pixels, opacity = 1) {
  for (let i = 0; i < dst.length; i += 4) {
    const sa = (src[i + 3] / 255) * opacity;
    if (sa === 0) continue;
    if (sa === 1) { dst[i] = src[i]; dst[i + 1] = src[i + 1]; dst[i + 2] = src[i + 2]; dst[i + 3] = 255; continue; }
    const da = dst[i + 3] / 255, oa = sa + da * (1 - sa);
    for (let k = 0; k < 3; k++) dst[i + k] = (src[i + k] * sa + dst[i + k] * da * (1 - sa)) / oa;
    dst[i + 3] = oa * 255;
  }
}
/** Zmiana rozmiaru metodą najbliższego sąsiada: nigdy nie tworzy nowych kolorów. */
export function scaleNearest(p: Pixels, w: number, h: number, nw: number, nh: number): Pixels {
  const o = blank(nw, nh);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const s = (Math.floor(((y + 0.5) * h) / nh) * w + Math.floor(((x + 0.5) * w) / nw)) * 4, d = (y * nw + x) * 4;
    for (let k = 0; k < 4; k++) o[d + k] = p[s + k];
  }
  return o;
}
/** Kadrowanie lub powiększenie płótna; (ox, oy) to pozycja starego obrazu w nowym. */
export function place(p: Pixels, w: number, h: number, nw: number, nh: number, ox: number, oy: number): Pixels {
  const o = blank(nw, nh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + ox, Y = y + oy;
    if (X < 0 || Y < 0 || X >= nw || Y >= nh) continue;
    const s = (y * w + x) * 4; o.set(p.subarray(s, s + 4), (Y * nw + X) * 4);
  }
  return o;
}
export function flip(p: Pixels, w: number, h: number, horizontal: boolean): Pixels {
  const o = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4; o.set(p.subarray(s, s + 4), ((horizontal ? y : h - 1 - y) * w + (horizontal ? w - 1 - x : x)) * 4); }
  return o;
}
export function rotate90(p: Pixels, w: number, h: number): Pixels {
  const o = blank(h, w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4; o.set(p.subarray(s, s + 4), (x * h + (h - 1 - y)) * 4); }
  return o;
}
export interface Floating { pixels: Pixels; w: number; h: number; cx: number; cy: number; sw: number; sh: number; angle: number }
/** Rysuje przekształcone zaznaczenie przez odwrotne próbkowanie, bez rozmycia i dziur. */
export function drawFloating(dst: Pixels, w: number, h: number, f: Floating) {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), r = Math.hypot(f.sw, f.sh) / 2 + 1;
  for (let y = Math.max(0, Math.floor(f.cy - r)); y < Math.min(h, f.cy + r); y++) for (let x = Math.max(0, Math.floor(f.cx - r)); x < Math.min(w, f.cx + r); x++) {
    const dx = x + 0.5 - f.cx, dy = y + 0.5 - f.cy;
    const u = Math.floor(((dx * c + dy * s) / f.sw + 0.5) * f.w + 1e-6), v = Math.floor(((-dx * s + dy * c) / f.sh + 0.5) * f.h + 1e-6);
    if (u < 0 || v < 0 || u >= f.w || v >= f.h) continue;
    const i = (v * f.w + u) * 4;
    if (f.pixels[i + 3]) dst.set(f.pixels.subarray(i, i + 4), (y * w + x) * 4);
  }
}
export function replaceColor(p: Pixels, from: RGBA, to: RGBA, mask?: Uint8Array | null): Pixels {
  const o = clone(p);
  for (let i = 0; i < p.length; i += 4) if ((!mask || mask[i / 4]) && same(p.subarray(i, i + 4), from)) o.set(to, i);
  return o;
}
export function outline(p: Pixels, w: number, h: number, color: RGBA): Pixels {
  const o = clone(p);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (p[i + 3]) continue;
    if ((x > 0 && p[i - 1]) || (x < w - 1 && p[i + 7]) || (y > 0 && p[i - w * 4 + 3]) || (y < h - 1 && p[i + w * 4 + 3])) o.set(color, i);
  }
  return o;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const ditherOn = (x: number, y: number, level = 0.5) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < level;
export function nearest(c: ArrayLike<number>, pal: RGBA[]): RGBA {
  let best = pal[0], bd = Infinity;
  for (const q of pal) { const d = 2 * (c[0] - q[0]) ** 2 + 4 * (c[1] - q[1]) ** 2 + 3 * (c[2] - q[2]) ** 2; if (d < bd) { bd = d; best = q; } }
  return best;
}
export function quantize(p: Pixels, w: number, pal: RGBA[], dither: boolean): Pixels {
  if (!pal.length) return p;
  const o = clone(p);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const n = i / 4, d = dither ? ((BAYER[(Math.floor(n / w) & 3) * 4 + ((n % w) & 3)] + 0.5) / 16 - 0.5) * 48 : 0;
    const q = nearest([p[i] + d, p[i + 1] + d, p[i + 2] + d], pal);
    o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2];
  }
  return o;
}
/** Usuwa schodkowe narożniki z linii 1 px (tzw. doubles). */
export function pixelPerfect(points: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length; i++) {
    const a = out[out.length - 1], b = points[i], c = points[i + 1];
    if (a && c && (a[0] === b[0] || a[1] === b[1]) && (c[0] === b[0] || c[1] === b[1]) && a[0] !== c[0] && a[1] !== c[1]) continue;
    out.push(b);
  }
  return out;
}
export function hash(p: ArrayLike<number>): string {
  let h = 2166136261;
  for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619);
  return (h >>> 0).toString(36) + p.length.toString(36);
}
