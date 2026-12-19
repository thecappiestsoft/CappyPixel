/**
 * Programowy renderer wokselowy w docelowej rozdzielczości.
 * Tryb „clean” obraca rysunek metodą znaną z pixel artu: powiększa go regułą EPX, obraca w dużej
 * rozdzielczości i wraca do pikseli, wybierając w każdym polu dominujący kolor. Nie powstają żadne nowe kolory.
 */
import type { Camera, Character, Pixels, Pose } from './types';
import { blank, hexToRgba, outline } from './raster';
import { apply, mul, rotation, solve, translate, type Mat } from './rig';

export type View = Pick<Camera, 'yaw' | 'pitch' | 'zoom' | 'persp' | 'panX' | 'panY' | 'outW' | 'outH'>;
export const viewMatrix = (v: View): Mat => rotation(v.pitch, v.yaw, 0);
export function project(v: View, p: [number, number, number]): [number, number, number] {
  const s = v.zoom / Math.max(0.2, 1 - p[2] * v.persp * 0.01);
  return [v.outW / 2 + v.panX + p[0] * s, v.outH / 2 + v.panY + p[1] * s, p[2]];
}
export interface RenderOpts {
  snapDeg?: number; shade?: boolean; outlineColor?: string | null;
  /** Czysty obrót zamiast zwykłego najbliższego sąsiada. */
  clean?: boolean;
  /** Kontur jednej części nie przecina drugiej w miejscu stawu. */
  joints?: boolean;
  /** Bufor na głębię pikseli, potrzebny do oświetlenia. */
  depth?: Float32Array;
}

interface Art { px: Uint32Array; tex: Uint32Array; line: Uint8Array; x0: number; x1: number; y0: number; y1: number }
const cache = new WeakMap<Pixels, Art>();
const u32 = (p: Pixels) => new Uint32Array(p.buffer, p.byteOffset, p.length / 4);
/** EPX / Scale2x: wygładza schodki, korzystając wyłącznie z kolorów sąsiadów. */
function epx(s: Uint32Array, w: number, h: number): Uint32Array {
  const o = new Uint32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = s[i], a = y ? s[i - w] : 0, b = x < w - 1 ? s[i + 1] : 0, c = x ? s[i - 1] : 0, d = y < h - 1 ? s[i + w] : 0, q = y * 4 * w + x * 2;
    // przezroczysty sąsiad to brzeg części, a nie kolor, więc nie podcina narożników
    o[q] = p && a && c === a && c !== d && a !== b ? a : p; o[q + 1] = p && b && a === b && a !== c && b !== d ? b : p;
    o[q + 2 * w] = p && c && d === c && d !== b && c !== a ? c : p; o[q + 2 * w + 1] = p && d && b === d && b !== a && d !== c ? d : p;
  }
  return o;
}
const lum = (c: number) => 0.299 * (c & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * ((c >> 16) & 255);
function art(pixels: Pixels, w: number, h: number): Art {
  const hit = cache.get(pixels);
  if (hit) return hit;
  const px = u32(pixels), line = new Uint8Array(w * h);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, sum = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = px[y * w + x]; if (c >>> 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum += lum(c); n++; } }
  // kontur to ciemny piksel na brzegu części
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    if (px[i] >>> 24 && lum(px[i]) < (sum / n) * 0.55 && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !(px[i - 1] >>> 24) || !(px[i + 1] >>> 24) || !(px[i - w] >>> 24) || !(px[i + w] >>> 24))) line[i] = 1;
  }
  const a = { px, tex: epx(epx(px, w, h), w * 2, h * 2), line, x0, x1, y0, y1 };
  cache.set(pixels, a);
  return a;
}

interface Buffers { W: number; color: Uint32Array; z: Float32Array; line: Uint8Array }
interface Joint { x: number; y: number; r: number }
function raster(ch: Character, pose: Pose, w: number, h: number, v: View, o: RenderOpts): Buffers {
  const W = v.outW, H = v.outH, color = new Uint32Array(W * H), zb = new Float32Array(W * H).fill(-1e9), own = new Int16Array(W * H).fill(-1), lineB = new Uint8Array(W * H), spare = new Uint8Array(W * H);
  const { world } = solve(ch, pose, w, h, o.snapDeg), cam = viewMatrix(v), P = v.persp * 0.01, cx = W / 2 + v.panX, cy = H / 2 + v.panY, N = ch.segments.length;
  const joints: (Joint | undefined)[] = [];
  if (o.joints) ch.segments.forEach((s, i) => ch.segments.forEach((t, j) => {
    const b = ch.bones.find((q) => q.id === s.boneId);
    if (!b?.parentId || t.boneId !== b.parentId || !world[b.id]) return;
    const a = art(s.pixels, w, h), p = project(v, apply(cam, ...apply(world[b.id], 0, 0, 0)));
    joints[i * N + j] = joints[j * N + i] = { x: p[0], y: p[1], r: (Math.min(a.x1 - a.x0, a.y1 - a.y0) / 2 + 1.5) * v.zoom };
  }));
  ch.segments.forEach((s, si) => {
    if (!s.visible) return;
    const A = art(s.pixels, w, h), { x0, x1, y0, y1 } = A;
    if (x1 < 0) return;
    const b = ch.bones.find((q) => q.id === s.boneId);
    const M = mul(cam, b && world[b.id] ? mul(world[b.id], translate(-b.x, -b.y, s.z)) : translate(-w / 2, -h / 2, s.z));
    let D = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (A.px[y * w + x] >>> 24) D = Math.max(D, s.depth[y * w + x]);
    const put = (X: number, Y: number, z: number, i: number, c: number, side: boolean) => {
      const n = Y * W + X, un = s.under?.[i] ?? 0, ln = un ? 0 : A.line[i], prev = own[n];
      let win = z >= zb[n];
      if (prev >= 0 && un !== spare[n]) win = !un; // zapas nigdy nie zasłania prawdziwego rysunku
      else if (prev >= 0 && prev !== si && ln !== lineB[n]) { const q = joints[prev * N + si]; if (q && (X + 0.5 - q.x) ** 2 + (Y + 0.5 - q.y) ** 2 < q.r * q.r) win = !ln; }
      if (!win) return;
      zb[n] = z; own[n] = si; lineB[n] = ln; spare[n] = un;
      color[n] = side && o.shade ? ((0xff << 24) | (((c >> 16) & 255) * 0.78 << 16) | (((c >> 8) & 255) * 0.78 << 8) | ((c & 255) * 0.78)) >>> 0 : (c | 0xff000000) >>> 0;
    };
    const facing = Math.abs(M[10]), flat = facing > 0.9999 && P === 0, tex = o.clean ? A.tex : A.px, T = o.clean ? 4 : 1;
    // 1. Płaszczyzny równoległe do rysunku: odwrotne próbkowanie, więc obrót nie robi dziur
    if (facing > 0.08) for (let k = flat ? 0 : -D; k <= (flat ? 0 : D); k++) {
      const ox = M[2] * k + M[3], oy = M[6] * k + M[7], oz = M[10] * k + M[11], Z = v.zoom;
      // homografia (u, v, 1) -> (X*q, Y*q, q), gdzie q = 1 - z*P
      const g = -M[8] * P, hh = -M[9] * P, q0 = 1 - oz * P;
      const a = M[0] * Z + cx * g, bb = M[1] * Z + cx * hh, c = ox * Z + cx * q0, d = M[4] * Z + cy * g, e = M[5] * Z + cy * hh, f = oy * Z + cy * q0;
      const AA = e * q0 - f * hh, B = c * hh - bb * q0, C = bb * f - c * e, Dd = f * g - d * q0, E = a * q0 - c * g, F = c * d - a * f, G = d * hh - e * g, Hh = bb * g - a * hh, I = a * e - bb * d;
      let mx = 1e9, Mx = -1e9, my = 1e9, My = -1e9;
      for (const [u, t] of [[x0, y0], [x1 + 1, y0], [x0, y1 + 1], [x1 + 1, y1 + 1]]) {
        const q = Math.max(0.2, g * u + hh * t + q0), X = (a * u + bb * t + c) / q, Y = (d * u + e * t + f) / q;
        mx = Math.min(mx, X); Mx = Math.max(Mx, X); my = Math.min(my, Y); My = Math.max(My, Y);
      }
      for (let Y = Math.max(0, Math.floor(my)); Y < Math.min(H, Math.ceil(My)); Y++) for (let X = Math.max(0, Math.floor(mx)); X < Math.min(W, Math.ceil(Mx)); X++) {
        const px = X + 0.5, py = Y + 0.5, t = G * px + Hh * py + I, uu = (AA * px + B * py + C) / t + 1e-7, vv = (Dd * px + E * py + F) / t + 1e-7, u = Math.floor(uu), r = Math.floor(vv);
        if (u < x0 || u > x1 || r < y0 || r > y1) continue;
        const i = r * w + u, col = T === 1 ? tex[i] : tex[Math.floor(vv * T) * w * T + Math.floor(uu * T)];
        if (!(col >>> 24) || (!flat && s.depth[i] < Math.abs(k))) continue;
        // na wprost o kolejności decyduje pozycja części, a nie jej grubość
        put(X, Y, M[8] * uu + M[9] * vv + oz + (flat ? s.depth[i] * 0.001 : 0), i, col, false);
      }
    }
    // 2. Boki bryły: punkty na krawędziach wokseli, widoczne dopiero po obróceniu
    if (facing < 0.995) {
      const step = 1 / Math.max(2, Math.ceil(v.zoom * 1.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (!(A.px[i] >>> 24)) continue;
        const dp = s.depth[i], nb = (X: number, Y: number) => (X < 0 || Y < 0 || X >= w || Y >= h || !(A.px[Y * w + X] >>> 24) ? -1 : s.depth[Y * w + X]);
        const low = Math.min(nb(x - 1, y), nb(x + 1, y), nb(x, y - 1), nb(x, y + 1));
        if (low >= dp) continue;
        // bok bierze kolor z grubszego sąsiada od środka, inaczej byłby cały w kolorze konturu
        let ci = i, cd = dp;
        for (const [X, Y] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]]) { const d = nb(X, Y); if (d > cd) { cd = d; ci = Y * w + X; } }
        for (let k = -dp - 0.5 + step / 2; k < dp + 0.5; k += step) {
          if (Math.abs(k) < low) continue;
          for (let aa = step / 2; aa < 1; aa += step) for (let c = step / 2; c < 1; c += step) {
            if (aa > step && aa < 1 - step && c > step && c < 1 - step) continue;
            const q = apply(M, x + aa, y + c, k), sc = v.zoom / Math.max(0.2, 1 - q[2] * P), X = Math.floor(cx + q[0] * sc), Y = Math.floor(cy + q[1] * sc);
            if (X >= 0 && Y >= 0 && X < W && Y < H) put(X, Y, q[2] - 0.6, ci, A.px[ci], true);
          }
        }
      }
    }
  });
  return { W, color, z: zb, line: lineB };
}

export function renderCharacter(ch: Character, pose: Pose, w: number, h: number, v: View, o: RenderOpts = {}): Pixels {
  const W = v.outW, H = v.outH, out = blank(W, H), dst = u32(out);
  // widok na wprost jest tani, więc dostaje gęstsze próbkowanie
  const k = o.clean ? (v.yaw === 0 && v.pitch === 0 && v.persp === 0 ? 4 : 2) : 1;
  const b = raster(ch, pose, w, h, k === 1 ? v : { ...v, outW: W * k, outH: H * k, zoom: v.zoom * k, panX: v.panX * k, panY: v.panY * k }, o);
  if (k === 1) { dst.set(b.color); o.depth?.set(b.z); }
  else {
    const cols = new Uint32Array(k * k), sc = new Float32Array(k * k), mid = Math.floor(k / 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0, full = 0, z = -1e9;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const q = (y * k + j) * b.W + x * k + i, c = b.color[q];
        if (!(c >>> 24)) continue;
        full++; z = Math.max(z, b.z[q]);
        let m = 0;
        while (m < n && cols[m] !== c) m++;
        if (m === n) { cols[n] = c; sc[n++] = 0; }
        // lekka przewaga konturu utrzymuje ciągłe linie, a środek pola rozstrzyga remisy
        sc[m] += (b.line[q] ? 1.25 : 1) + (i === mid && j === mid ? 1.5 : 0);
      }
      if (full * 2 < k * k) continue;
      let best = 0;
      for (let m = 1; m < n; m++) if (sc[m] > sc[best]) best = m;
      dst[y * W + x] = cols[best];
      if (o.depth) o.depth[y * W + x] = z;
    }
  }
  return o.outlineColor ? outline(out, W, H, hexToRgba(o.outlineColor)) : out;
}
