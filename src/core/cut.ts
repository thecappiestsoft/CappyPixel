/** Podział rysunku na części ciała według kości i powiązanie postaci z rysunkiem w edytorze. */
import type { Character, Pixels, Project, Segment } from './types';
import { blank, blendOver, bounds } from './raster';
import { celKey, newSegment, roundDepth } from './project';

/** Tułów i głowa są grube, więc „sięgają” dalej niż kończyny. */
const reach = (role: string | null) => (role === 'hips' || role === 'chest' ? 0.5 : role === 'head' ? 0.6 : 1);
export function cutByBones(ch: Character, w: number, h: number): Segment[] {
  const src = ch.source!.pixels, box = bounds(src, w, h), label = new Int16Array(w * h).fill(-1);
  if (!box) return [];
  for (let i = 0; i < label.length; i++) {
    if (!src[i * 4 + 3]) continue;
    const x = (i % w) + 0.5, y = Math.floor(i / w) + 0.5;
    let bd = Infinity;
    ch.bones.forEach((b, n) => { const vx = b.tx - b.x, vy = b.ty - b.y, t = Math.max(0, Math.min(1, ((x - b.x) * vx + (y - b.y) * vy) / (vx * vx + vy * vy || 1))), d = Math.hypot(b.x + vx * t - x, b.y + vy * t - y) * reach(b.role); if (d < bd) { bd = d; label[i] = n; } });
  }
  const parts = ch.bones.map((b) => { const old = ch.segments.find((s) => s.boneId === b.id); return { b, old, z: old?.z ?? (/[.]L$/.test(b.name) ? 4 : /[.][PR]$/.test(b.name) ? -4 : b.role === 'head' ? 1 : 0), px: blank(w, h), under: new Uint8Array(w * h) }; });
  label.forEach((n, i) => { if (n >= 0) parts[n].px.set(src.subarray(i * 4, i * 4 + 4), i * 4); });
  const spare = Math.max(3, Math.round(Math.min(box.w, box.h) * 0.14)), dark = darkness(src);
  parts.forEach((c, ci) => {
    const pi = ch.bones.findIndex((q) => q.id === c.b.parentId), p = parts[pi];
    if (!p) return;
    const back = c.z < p.z || (c.z === p.z && ci < pi) ? ci : pi, front = back === ci ? pi : ci, B = parts[back];
    // zapas rośnie od granicy w głąb przedniej części i bierze kolor najbliższego piksela tylnej (bez konturu)
    let edge: [number, number][] = [];
    for (let i = 0; i < label.length; i++) if (label[i] === back && !dark(i)) edge.push([i, i * 4]);
    const seen = new Set<number>(edge.map((e) => e[0]));
    for (let step = 0; step < spare + 1 && edge.length; step++) {
      const next: typeof edge = [];
      for (const [i, from] of edge) for (const j of [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= label.length || seen.has(j) || (label[j] !== front && label[j] !== back)) continue;
        seen.add(j); next.push([j, from]);
        if (label[j] === front && !B.px[j * 4 + 3]) { B.px.set(src.subarray(from, from + 4), j * 4); B.under[j] = 1; }
      }
      edge = next;
    }
  });
  // części leżące obok siebie dostają wspólną bryłę: osobne miałyby na łączeniu widoczny uskok
  const group = (z: number) => (z > 2 ? 1 : z < -2 ? -1 : 0), bulk = new Map([-1, 0, 1].map((g) => { const o = blank(w, h); for (const q of parts) if (group(q.z) === g) blendOver(o, q.px); return [g, roundDepth(o, w, h, g ? 2 : 4)]; }));
  return parts.filter((q) => bounds(q.px, w, h)).map((q) => ({ ...newSegment(q.b.name, w, h, q.px), ...(q.old ? { id: q.old.id, visible: q.old.visible } : {}), boneId: q.b.id, z: q.z, depth: bulk.get(group(q.z))!.map((d, i) => (q.px[i * 4 + 3] ? d : 0)), under: q.under }));
}
function darkness(p: Pixels) {
  const l = (i: number) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; let sum = 0, n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { sum += l(i); n++; }
  return (i: number) => l(i * 4) < (sum / n) * 0.55;
}
/** Aktualny wygląd rysunku, z którego powstała postać, albo null, gdy nie ma już do czego wrócić. */
export function linkedPixels(p: Project): Pixels | null {
  const k = p.character.link, s = p.character.source;
  if (!k || !s || s.w !== p.width || s.h !== p.height || !p.frames.some((f) => f.id === k.frameId)) return null;
  const layers = p.layers.filter((l) => k.layerIds.includes(l.id));
  if (!layers.length) return null;
  const o = blank(p.width, p.height);
  for (const l of layers) { const c = p.cels[celKey(l.id, k.frameId)]; if (c) blendOver(o, c, l.opacity); }
  return o;
}
/** Nowy rysunek, ten sam szkielet: części są wycinane od nowa albo odświeżane w swoich maskach. */
export function refreshSource(ch: Character, pixels: Pixels, w: number, h: number): Character {
  const next = { ...ch, source: { w, h, pixels } };
  if (ch.auto) return { ...next, segments: cutByBones(next, w, h) };
  return { ...next, segments: ch.segments.map((s) => { const px = blank(w, h); for (let i = 0; i < px.length; i += 4) if (s.pixels[i + 3]) px.set((s.under?.[i / 4] ? s.pixels : pixels).subarray(i, i + 4), i); return { ...s, pixels: px }; }) };
}
