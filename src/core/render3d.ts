/**
 * Programowy renderer 3D w docelowej rozdzielczości.
 * Tryb „clean” obraca rysunek metodą znaną z pixel artu: powiększa go regułą EPX, obraca w dużej
 * rozdzielczości i wraca do pikseli, wybierając w każdym polu dominujący kolor. Nie powstają żadne nowe kolory.
 */
import type { Camera, Character, Pixels, Pose } from './types';
import { blank, hexToRgba, outline } from './raster';
import { apply, mul, rotation, solve, translate, type Mat } from './rig';

export type View = Pick<Camera, 'yaw' | 'pitch' | 'zoom' | 'persp' | 'panX' | 'panY' | 'outW' | 'outH'>;
/** Najpierw obrót wokół postaci, potem pochylenie kamery, więc pion zostaje pionem. */
export const viewMatrix = (v: View): Mat => mul(rotation(v.pitch, 0, 0), rotation(0, v.yaw, 0));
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

interface Art { px: Uint32Array; tex: Uint32Array; line: Uint8Array; /** Poniżej tej jasności kolor uchodzi za kontur. */ dim: number; x0: number; x1: number; y0: number; y1: number }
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
  const dim = (sum / n) * 0.55;
  // kontur to ciemny piksel na brzegu części
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    if (px[i] >>> 24 && lum(px[i]) < dim && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !(px[i - 1] >>> 24) || !(px[i + 1] >>> 24) || !(px[i - w] >>> 24) || !(px[i + w] >>> 24))) line[i] = 1;
  }
  const a = { px, tex: epx(epx(px, w, h), w * 2, h * 2), line, dim, x0, x1, y0, y1 };
  cache.set(pixels, a);
  return a;
}

const relief = new WeakMap<Uint8Array, Float32Array>();
/** Wygładzona grubość: mapa głębi ma pełne piksele, a jej schodki pod kątem wyglądałyby jak szum. */
function smooth(s: Character['segments'][0], A: Art, w: number, h: number): Float32Array {
  const hit = relief.get(s.depth);
  if (hit) return hit;
  let a = Float32Array.from(s.depth);
  for (let n = 0; n < 3; n++) {
    const b = new Float32Array(a.length);
    for (let y = A.y0; y <= A.y1; y++) for (let x = A.x0; x <= A.x1; x++) {
      if (!(A.px[y * w + x] >>> 24)) continue;
      let sum = 0, c = 0;
      for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) if (A.px[j * w + i] >>> 24) { sum += a[j * w + i]; c++; }
      b[y * w + x] = sum / c;
    }
    a = b;
  }
  relief.set(s.depth, a);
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
    const put = (X: number, Y: number, z: number, i: number, c: number, side: boolean) => {
      const n = Y * W + X, un = s.under?.[i] ?? 0, ln = un || side ? 0 : A.line[i], prev = own[n];
      let win = z >= zb[n];
      if (prev >= 0 && un !== spare[n]) win = !un; // zapas nigdy nie zasłania prawdziwego rysunku
      else if (prev >= 0 && prev !== si && ln !== lineB[n]) { const q = joints[prev * N + si]; if (q && (X + 0.5 - q.x) ** 2 + (Y + 0.5 - q.y) ** 2 < q.r * q.r) win = !ln; }
      if (!win) return;
      zb[n] = z; own[n] = si; lineB[n] = ln; spare[n] = un;
      color[n] = side && o.shade ? ((0xff << 24) | (((c >> 16) & 255) * 0.78 << 16) | (((c >> 8) & 255) * 0.78 << 8) | ((c & 255) * 0.78)) >>> 0 : (c | 0xff000000) >>> 0;
    };
    const flat = Math.abs(M[10]) > 0.9999 && P === 0, tex = o.clean ? A.tex : A.px, T = o.clean ? 4 : 1;
    // 1. Widok na wprost: odwrotne próbkowanie płaszczyzny, więc obrót nie robi dziur
    if (flat) {
      const k = 0;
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
        if (!(col >>> 24)) continue;
        // na wprost o kolejności decyduje pozycja części, a nie jej grubość
        put(X, Y, M[8] * uu + M[9] * vv + oz + s.depth[i] * 0.001, i, col, false);
      }
    }
    // 2. Widok pod kątem: rysunek leży na gładkiej siatce, która jest szczelna z każdej strony
    else {
      const hs = smooth(s, A, w, h), gw = x1 - x0 + 2, gh = y1 - y0 + 2, V = new Float32Array(gw * gh * 6), solid = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && A.px[y * w + x] >>> 24 > 0;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        let sum = 0, n = 0;
        for (const [i, j] of [[x0 + x - 1, y0 + y - 1], [x0 + x, y0 + y - 1], [x0 + x - 1, y0 + y], [x0 + x, y0 + y]]) if (solid(i, j)) { sum += hs[j * w + i]; n++; }
        if (!n) continue;
        for (const side of [0, 1]) { const q = apply(M, x0 + x, y0 + y, (side ? -1 : 1) * (sum / n)), f = v.zoom / Math.max(0.2, 1 - q[2] * P), k = (y * gw + x) * 6 + side * 3; V[k] = cx + q[0] * f; V[k + 1] = cy + q[1] * f; V[k + 2] = q[2]; }
      }
      const tri = (a: number, b: number, c: number, uv: number[], i: number, wall: number) => {
        const ax = V[a], ay = V[a + 1], bx = V[b], by = V[b + 1], dx = V[c], dy = V[c + 1], area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
        if (Math.abs(area) < 1e-6) return;
        // powierzchnia prawie równoległa do wzroku to bok bryły
        const e1 = [(bx - ax) / v.zoom, (by - ay) / v.zoom, V[b + 2] - V[a + 2]], e2 = [(dx - ax) / v.zoom, (dy - ay) / v.zoom, V[c + 2] - V[a + 2]];
        const dark = wall >= 0 || Math.abs(area) / v.zoom ** 2 < 0.3 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], area / v.zoom ** 2);
        for (let Y = Math.max(0, Math.floor(Math.min(ay, by, dy))); Y <= Math.min(H - 1, Math.max(ay, by, dy)); Y++) for (let X = Math.max(0, Math.floor(Math.min(ax, bx, dx))); X <= Math.min(W - 1, Math.max(ax, bx, dx)); X++) {
          const px = X + 0.5, py = Y + 0.5, g = ((px - ax) * (dy - ay) - (dx - ax) * (py - ay)) / area, t = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
          if (g < -1e-4 || t < -1e-4 || g + t > 1.0001) continue;
          const z = V[a + 2] + (V[b + 2] - V[a + 2]) * g + (V[c + 2] - V[a + 2]) * t;
          if (wall >= 0) { put(X, Y, z - 0.01, wall, A.px[wall], true); continue; }
          const fx = Math.min(T - 1, Math.floor((uv[0] + (uv[2] - uv[0]) * g + (uv[4] - uv[0]) * t) * T)), fy = Math.min(T - 1, Math.floor((uv[1] + (uv[3] - uv[1]) * g + (uv[5] - uv[1]) * t) * T)), col = tex[((i / w) | 0) * T * w * T + Math.max(0, fy) * w * T + (i % w) * T + Math.max(0, fx)];
          put(X, Y, z, i, col >>> 24 ? col : A.px[i], dark);
        }
      };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!solid(x, y)) continue;
        const i = y * w + x, g = (X: number, Y: number) => ((Y - y0) * gw + X - x0) * 6, a = g(x, y), b = g(x + 1, y), c = g(x, y + 1), d = g(x + 1, y + 1);
        for (const k of [0, 3]) { tri(a + k, b + k, c + k, [0, 0, 1, 0, 0, 1], i, -1); tri(d + k, c + k, b + k, [1, 1, 0, 1, 1, 0], i, -1); }
        for (const [X, Y, p, q] of [[x - 1, y, a, c], [x + 1, y, b, d], [x, y - 1, a, b], [x, y + 1, c, d]]) {
          if (solid(X, Y)) continue;
          // ścianka na brzegu bierze pierwszy jasny kolor z wnętrza; kontur rozciągnięty na bok byłby grubym pasem
          let ci = i;
          for (let n = 1; n < 6 && solid(x + (x - X) * n, y + (y - Y) * n); n++) { const q = (y + (y - Y) * n) * w + x + (x - X) * n; if (lum(A.px[q]) >= A.dim && A.px[q] !== A.px[i]) { ci = q; break; } }
          tri(p, q, p + 3, [], i, ci); tri(q + 3, p + 3, q, [], i, ci);
        }
      }
    }
  });
  return { W, color, z: zb, line: lineB };
}

export function renderCharacter(ch: Character, pose: Pose, w: number, h: number, v: View, o: RenderOpts = {}): Pixels {
  const W = v.outW, H = v.outH, out = blank(W, H), dst = u32(out);
  const k = o.clean ? 4 : 1;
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
