/** Filtry pixel-art dla renderu postaci. Palety powstają z rysunku, więc są takie same w każdej klatce. */
import type { Character, Pixels, RGBA, Style } from './types';
import { clone, hexToRgba, nearest } from './raster';

const pack = (p: ArrayLike<number>, i: number) => (p[i] << 16) | (p[i + 1] << 8) | p[i + 2];
const un = (c: number): RGBA => [c >> 16, (c >> 8) & 255, c & 255, 255];
const lum = (c: ArrayLike<number>) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
interface Info { colors: Map<number, number>; lonely: Set<number> }
const memo = new WeakMap<Character['segments'], Info>();
/** Kolory rysunku oraz te, które występują w nim jako pojedyncze piksele, na przykład błysk w oku. */
export function inspect(ch: Character, w: number, h: number): Info {
  const hit = memo.get(ch.segments);
  if (hit) return hit;
  const colors = new Map<number, number>(), lonely = new Set<number>();
  for (const s of ch.segments) for (let i = 0; i < s.pixels.length; i += 4) if (s.pixels[i + 3]) { const c = pack(s.pixels, i); colors.set(c, (colors.get(c) ?? 0) + 1); if (alone(s.pixels, w, h, i / 4)) lonely.add(c); }
  const r = { colors, lonely };
  memo.set(ch.segments, r);
  return r;
}
function alone(p: Pixels, w: number, h: number, n: number): boolean {
  const x = n % w, y = Math.floor(n / w), c = pack(p, n * 4);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = (Y * w + X) * 4; if ((i || j) && X >= 0 && Y >= 0 && X < w && Y < h && p[q + 3] && pack(p, q) === c) return false; }
  return true;
}
/** Zastępuje zabłąkane piksele najczęstszym kolorem otoczenia. */
export function tidy(p: Pixels, w: number, h: number, keep: Set<number>): Pixels {
  const o = clone(p);
  for (let n = 0; n < w * h; n++) {
    if (!p[n * 4 + 3] || keep.has(pack(p, n * 4)) || !alone(p, w, h, n)) continue;
    const x = n % w, y = Math.floor(n / w), m = new Map<number, number>();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = (Y * w + X) * 4; if ((i || j) && X >= 0 && Y >= 0 && X < w && Y < h && p[q + 3]) m.set(pack(p, q), (m.get(pack(p, q)) ?? 0) + 1); }
    const best = [...m].sort((a, b) => b[1] - a[1])[0];
    if (best) o.set(un(best[0]), n * 4);
  }
  return o;
}
export function toColors(p: Pixels, pal: RGBA[]): Pixels {
  if (!pal.length) return p;
  const o = clone(p), seen = new Map<number, RGBA>();
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const c = pack(p, i); let q = seen.get(c);
    if (!q) seen.set(c, (q = nearest(un(c), pal)));
    o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2];
  }
  return o;
}
export const sourceColors = (ch: Character, w: number, h: number) => [...inspect(ch, w, h).colors.keys()].map(un);
export const STYLES: Record<Style, string> = { none: 'Jak na rysunku', c16: '16 kolorów', c8: '8 kolorów', c4: '4 kolory', handheld: 'Stara konsolka (zielony)', mono: 'Czarno-biały', sepia: 'Sepia' };
const RAMPS: Partial<Record<Style, string[]>> = { handheld: ['#0f2f1a', '#2f5f35', '#86a82c', '#c9dc7a'], mono: ['#101018', '#f4f4f0'], sepia: ['#24160e', '#5b3a24', '#95683f', '#cfa46c', '#f5e2ba'] };
/** Wybiera n kolorów rysunku: najpierw najczęstszy, potem te najbardziej różne i liczne. */
function reduce(colors: Map<number, number>, n: number): RGBA[] {
  const all = [...colors].map(([c, k]) => ({ c: un(c), k })).sort((a, b) => b.k - a.k), out = all.slice(0, 1).map((q) => q.c);
  while (out.length < Math.min(n, all.length)) {
    let best = all[0].c, score = -1;
    for (const q of all) { const d = Math.min(...out.map((p) => 2 * (p[0] - q.c[0]) ** 2 + 4 * (p[1] - q.c[1]) ** 2 + 3 * (p[2] - q.c[2]) ** 2)) * Math.sqrt(q.k); if (d > score) { score = d; best = q.c; } }
    out.push(best);
  }
  return out;
}
export function applyStyle(p: Pixels, style: Style, ch: Character, w: number, h: number): Pixels {
  if (style === 'none') return p;
  const { colors } = inspect(ch, w, h), ramp = RAMPS[style];
  if (!ramp) return toColors(p, reduce(colors, style === 'c16' ? 16 : style === 'c8' ? 8 : 4));
  // odcienie dzielą zakres jasności tego rysunku, więc jasna i ciemna postać są równie czytelne
  const l = [...colors.keys()].map((c) => lum(un(c))), lo = Math.min(...l), hi = Math.max(...l), pal = ramp.map(hexToRgba), o = clone(p);
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const q = pal[Math.max(0, Math.min(pal.length - 1, Math.floor(((lum(p.subarray(i, i + 3)) - lo) / (hi - lo || 1)) * pal.length)))]; o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2]; }
  return o;
}
