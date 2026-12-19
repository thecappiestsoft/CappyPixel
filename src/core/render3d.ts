/** Programowy renderer wokselowy w docelowej rozdzielczości: najbliższy sąsiad, bufor Z, zero wygładzania. */
import type { Camera, Character, Pixels, Pose } from './types';
import { blank, hexToRgba, outline } from './raster';
import { apply, mul, rotation, solve, translate, type Mat } from './rig';

export type View = Pick<Camera, 'yaw' | 'pitch' | 'zoom' | 'persp' | 'panX' | 'panY' | 'outW' | 'outH'>;
export const viewMatrix = (v: View): Mat => rotation(v.pitch, v.yaw, 0);
export function project(v: View, p: [number, number, number]): [number, number, number] {
  const s = v.zoom / Math.max(0.2, 1 - p[2] * v.persp * 0.01);
  return [v.outW / 2 + v.panX + p[0] * s, v.outH / 2 + v.panY + p[1] * s, p[2]];
}
export interface RenderOpts { snapDeg?: number; shade?: boolean; outlineColor?: string | null; /** Bufor na głębię pikseli, potrzebny do oświetlenia. */ depth?: Float32Array }

export function renderCharacter(ch: Character, pose: Pose, w: number, h: number, v: View, o: RenderOpts = {}): Pixels {
  const W = v.outW, H = v.outH, out = blank(W, H), zb = (o.depth ?? new Float32Array(W * H)).fill(-1e9);
  const { world } = solve(ch, pose, w, h, o.snapDeg), cam = viewMatrix(v), P = v.persp * 0.01, cx = W / 2 + v.panX, cy = H / 2 + v.panY;
  for (const s of ch.segments) {
    if (!s.visible) continue;
    const b = ch.bones.find((q) => q.id === s.boneId);
    const M = mul(cam, b && world[b.id] ? mul(world[b.id], translate(-b.x, -b.y, s.z)) : translate(-w / 2, -h / 2, s.z));
    let x0 = w, x1 = -1, y0 = h, y1 = -1, D = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.pixels[(y * w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); D = Math.max(D, s.depth[y * w + x]); }
    if (x1 < 0) continue;
    const put = (X: number, Y: number, z: number, i: number, dark: boolean) => {
      const n = Y * W + X;
      if (z < zb[n]) return;
      zb[n] = z;
      const k = dark && o.shade ? 0.78 : 1, j = i * 4, q = n * 4;
      out[q] = s.pixels[j] * k; out[q + 1] = s.pixels[j + 1] * k; out[q + 2] = s.pixels[j + 2] * k; out[q + 3] = 255;
    };
    const facing = Math.abs(M[10]);
    // 1. Płaszczyzny równoległe do sprite'a: odwrotne próbkowanie, więc obrót nie robi dziur
    if (facing > 0.08) for (let k = -D; k <= D; k++) {
      const ox = M[2] * k + M[3], oy = M[6] * k + M[7], oz = M[10] * k + M[11], Z = v.zoom;
      // homografia (u, v, 1) -> (X*q, Y*q, q), gdzie q = 1 - z*P
      const g = -M[8] * P, hh = -M[9] * P, q0 = 1 - oz * P;
      const a = M[0] * Z + cx * g, bb = M[1] * Z + cx * hh, c = ox * Z + cx * q0, d = M[4] * Z + cy * g, e = M[5] * Z + cy * hh, f = oy * Z + cy * q0;
      const A = e * q0 - f * hh, B = c * hh - bb * q0, C = bb * f - c * e, Dd = f * g - d * q0, E = a * q0 - c * g, F = c * d - a * f, G = d * hh - e * g, Hh = bb * g - a * hh, I = a * e - bb * d;
      let mx = 1e9, Mx = -1e9, my = 1e9, My = -1e9;
      for (const [u, t] of [[x0, y0], [x1 + 1, y0], [x0, y1 + 1], [x1 + 1, y1 + 1]]) {
        const q = Math.max(0.2, g * u + hh * t + q0), X = (a * u + bb * t + c) / q, Y = (d * u + e * t + f) / q;
        mx = Math.min(mx, X); Mx = Math.max(Mx, X); my = Math.min(my, Y); My = Math.max(My, Y);
      }
      for (let Y = Math.max(0, Math.floor(my)); Y < Math.min(H, Math.ceil(My)); Y++) for (let X = Math.max(0, Math.floor(mx)); X < Math.min(W, Math.ceil(Mx)); X++) {
        const px = X + 0.5, py = Y + 0.5, t = G * px + Hh * py + I, uu = (A * px + B * py + C) / t, vv = (Dd * px + E * py + F) / t, u = Math.floor(uu + 1e-7), r = Math.floor(vv + 1e-7);
        if (u < x0 || u > x1 || r < y0 || r > y1) continue;
        const i = r * w + u;
        if (!s.pixels[i * 4 + 3] || s.depth[i] < Math.abs(k)) continue;
        put(X, Y, M[8] * uu + M[9] * vv + oz, i, false);
      }
    }
    // 2. Boki bryły: punkty na krawędziach wokseli, widoczne dopiero po obróceniu
    if (facing < 0.995) {
      const step = 1 / Math.max(2, Math.ceil(v.zoom * 2));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (!s.pixels[i * 4 + 3]) continue;
        const dp = s.depth[i], nb = (X: number, Y: number) => (X < 0 || Y < 0 || X >= w || Y >= h || !s.pixels[(Y * w + X) * 4 + 3] ? -1 : s.depth[Y * w + X]);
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
            if (X >= 0 && Y >= 0 && X < W && Y < H) put(X, Y, q[2] - 0.6, ci, true);
          }
        }
      }
    }
  }
  return o.outlineColor ? outline(out, W, H, hexToRgba(o.outlineColor)) : out;
}
