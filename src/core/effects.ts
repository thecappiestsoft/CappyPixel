/** Efekty nieniszczące: liczone przy wyświetlaniu i eksporcie, nigdy nie zmieniają zapisanych pikseli. */
import type { Effect, EffectType, Pixels, RGBA } from './types';
import { blank, blendOver, clone, hexToRgba, quantize } from './raster';
import { roundDepth, uid } from './project';

export interface Param { key: string; label: string; min: number; max: number; step?: number; unit?: string; def: number; check?: boolean }
const p = (key: string, label: string, min: number, max: number, def: number, unit = '', step = 1): Param => ({ key, label, min, max, def, unit, step });
export const FX: Record<EffectType, { label: string; color?: string; params: Param[] }> = {
  light: { label: 'Światło', color: '#fff1d0', params: [p('angle', 'Kierunek', -180, 180, -45, '°'), p('height', 'Wysokość', 0, 90, 40, '°'), p('power', 'Siła', 0, 200, 65, '%'), p('ambient', 'Światło otoczenia', 0, 100, 60, '%'), p('steps', 'Liczba odcieni', 2, 8, 4)] },
  shadow: { label: 'Cień', color: '#14161f', params: [p('x', 'Przesunięcie X', -32, 32, 2, ' px'), p('y', 'Przesunięcie Y', -32, 32, 2, ' px'), p('opacity', 'Krycie', 0, 100, 45, '%')] },
  glow: { label: 'Poświata', color: '#ffcf5c', params: [p('size', 'Zasięg', 1, 12, 3, ' px'), p('opacity', 'Krycie', 0, 100, 60, '%')] },
  highlight: { label: 'Rozjaśniona krawędź', color: '#ffffff', params: [p('angle', 'Kierunek', -180, 180, -90, '°'), p('opacity', 'Krycie', 0, 100, 50, '%')] },
  color: { label: 'Korekcja kolorów', params: [p('hue', 'Odcień', -180, 180, 0, '°'), p('sat', 'Nasycenie', 0, 200, 100, '%'), p('bright', 'Jasność', 0, 200, 100, '%'), p('contrast', 'Kontrast', 0, 200, 100, '%')] },
  palette: { label: 'Ograniczona paleta', params: [{ ...p('dither', 'Dithering', 0, 1, 0), check: true }] },
  dither: { label: 'Dithering', params: [p('levels', 'Poziomy na kanał', 2, 8, 4)] },
};
export const newEffect = (type: EffectType, target: string): Effect => ({ id: uid(), type, on: true, target, color: FX[type].color ?? '#ffffff', v: Object.fromEntries(FX[type].params.map((q) => [q.key, q.def])) });

const cap = (v: number) => Math.max(0, Math.min(255, v));
/**
 * Normalne z mapy wysokości: średnia nachyleń z otoczenia 5×5.
 * Duży skok wysokości to granica dwóch części ciała, a nie stok, więc jest pomijany.
 */
function light(px: Pixels, w: number, h: number, e: Effect, height: ArrayLike<number>): Pixels {
  const o = clone(px), rgb = hexToRgba(e.color), a = (e.v.angle * Math.PI) / 180, b = (e.v.height * Math.PI) / 180, L = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)], n = Math.max(2, e.v.steps);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!px[i * 4 + 3]) continue;
    const z = height[i]; let gx = 0, gy = 0, sum = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy, j = Y * w + X, solid = X >= 0 && Y >= 0 && X < w && Y < h && px[j * 4 + 3] > 0, step = solid ? height[j] - z : -2, d = Math.abs(step) > 2.5 ? 0 : step, q = 1 / (dx * dx + dy * dy);
      gx += d * dx * q; gy += d * dy * q; sum += q;
    }
    gx = (gx * 2) / sum; gy = (gy * 2) / sum;
    const dot = Math.max(0, (-gx * L[0] - gy * L[1] + L[2]) / Math.hypot(gx, gy, 1)), k = e.v.ambient / 100 + (Math.round(dot * (n - 1)) / (n - 1)) * (e.v.power / 100);
    for (let c = 0; c < 3; c++) o[i * 4 + c] = cap(px[i * 4 + c] * k * (rgb[c] / 255));
  }
  return o;
}
function shadow(px: Pixels, w: number, h: number, e: Effect): Pixels {
  const o = blank(w, h), c = hexToRgba(e.color);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x - e.v.x, Y = y - e.v.y;
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const a = px[(Y * w + X) * 4 + 3];
    if (a) o.set([c[0], c[1], c[2], (a * e.v.opacity) / 100], (y * w + x) * 4);
  }
  blendOver(o, px);
  return o;
}
/** Poświata ma skokowe pierścienie zamiast rozmycia, żeby pozostała pikselowa. */
function glow(px: Pixels, w: number, h: number, e: Effect): Pixels {
  const o = blank(w, h), c = hexToRgba(e.color), r = e.v.size;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] === 255) continue;
    let d = Infinity;
    for (let Y = Math.max(0, y - r); Y <= Math.min(h - 1, y + r); Y++) for (let X = Math.max(0, x - r); X <= Math.min(w - 1, x + r); X++) if (px[(Y * w + X) * 4 + 3]) d = Math.min(d, Math.hypot(X - x, Y - y));
    if (d < r + 0.5) o.set([c[0], c[1], c[2], (255 * (e.v.opacity / 100) * (r + 1 - Math.round(d))) / r], (y * w + x) * 4);
  }
  blendOver(o, px);
  return o;
}
function highlight(px: Pixels, w: number, h: number, e: Effect): Pixels {
  const o = clone(px), c = hexToRgba(e.color), a = (e.v.angle * Math.PI) / 180, dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a)), k = e.v.opacity / 100;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, X = x + dx, Y = y + dy;
    if (!px[i + 3] || (X >= 0 && Y >= 0 && X < w && Y < h && px[(Y * w + X) * 4 + 3])) continue;
    for (let q = 0; q < 3; q++) o[i + q] = px[i + q] + (c[q] - px[i + q]) * k;
  }
  return o;
}
function color(px: Pixels, e: Effect): Pixels {
  const o = clone(px), a = (e.v.hue * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), S = e.v.sat / 100, B = e.v.bright / 100, K = e.v.contrast / 100;
  // obrót odcienia wokół osi szarości
  const m = [c + (1 - c) / 3, (1 - c) / 3 - s * Math.sqrt(1 / 3), (1 - c) / 3 + s * Math.sqrt(1 / 3)];
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const [r, g, b] = px.subarray(i, i + 3), v = [r * m[0] + g * m[1] + b * m[2], r * m[2] + g * m[0] + b * m[1], r * m[1] + g * m[2] + b * m[0]], l = 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2];
    for (let q = 0; q < 3; q++) o[i + q] = cap(((l + (v[q] - l) * S) * B - 127.5) * K + 127.5);
  }
  return o;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dither(px: Pixels, w: number, e: Effect): Pixels {
  const o = clone(px), n = e.v.levels - 1;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const k = i / 4, t = (BAYER[(Math.floor(k / w) & 3) * 4 + ((k % w) & 3)] + 0.5) / 16;
    for (let q = 0; q < 3; q++) o[i + q] = (Math.min(n, Math.floor((px[i + q] / 255) * n + t)) * 255) / n;
  }
  return o;
}
/** height: mapa wysokości z renderu 3D; bez niej bryła jest szacowana z kształtu rysunku. */
export function applyEffects(px: Pixels, w: number, h: number, list: Effect[], palette: RGBA[], height?: ArrayLike<number>): Pixels {
  for (const e of list) {
    if (!e.on) continue;
    if (e.type === 'light') px = light(px, w, h, e, height ?? roundDepth(px, w, h, 8));
    else if (e.type === 'shadow') px = shadow(px, w, h, e);
    else if (e.type === 'glow') px = glow(px, w, h, e);
    else if (e.type === 'highlight') px = highlight(px, w, h, e);
    else if (e.type === 'color') px = color(px, e);
    else if (e.type === 'palette') px = quantize(px, w, palette, !!e.v.dither);
    else px = dither(px, w, e);
  }
  return px;
}
