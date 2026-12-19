import { describe, expect, it } from 'vitest';
import { kapiDrawing } from '../src/core/capybaras';
import { cutByBones, linkedPixels, refreshSource } from '../src/core/cut';
import { applyStyle, inspect, sourceColors, STYLES, tidy, toColors } from '../src/core/filters';
import { celKey, composite, deserialize, newCamera, newProject, serialize } from '../src/core/project';
import { bounds, clone } from '../src/core/raster';
import { renderCharacter } from '../src/core/render3d';
import { fromTemplate, presetClip, sampleClip, TEMPLATES, validate } from '../src/core/rig';
import type { Character, Pixels, Project, Style } from '../src/core/types';

const W = 64, H = 56, cam = newCamera(W, H);
export function made(key = 'quad'): Project {
  const p = kapiDrawing(), f = p.frames[0].id, pixels = composite(p, f), ch: Character = { source: { w: W, h: H, pixels }, ...fromTemplate(key, bounds(pixels, W, H)!), segments: [], clips: [], auto: true, link: { frameId: f, layerIds: [p.layers[0].id] } };
  return { ...p, character: { ...ch, segments: cutByBones(ch, W, H) } };
}
const colors = (p: Pixels) => { const s = new Set<number>(); for (let i = 0; i < p.length; i += 4) if (p[i + 3]) s.add((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]); return s; };
describe('postać z jednego rysunku', () => {
  it('dla każdego szablonu poza spoczynkowa to dokładnie ten sam rysunek', () => {
    for (const k in TEMPLATES) { const c = made(k).character; for (const clean of [false, true]) expect(renderCharacter({ ...c, controls: [] }, {}, W, H, cam, { clean, joints: true }), `${k} ${clean}`).toEqual(c.source!.pixels); }
  });
  it('podział nie gubi pikseli i nie zgłasza błędów', () => {
    const c = made().character; expect(validate(c, W, H).filter((i) => i.level === 'error')).toEqual([]);
    for (let i = 3; i < c.source!.pixels.length; i += 4) if (c.source!.pixels[i]) expect(c.segments.some((s) => s.pixels[i])).toBe(true);
  });
  it('ruch używa wyłącznie kolorów rysunku', () => {
    const c = made().character, own = colors(c.source!.pixels), k = presetClip('walk', c)!;
    for (let f = 0; f < k.length; f++) for (const q of colors(renderCharacter(c, sampleClip(k, f), W, H, cam, { clean: true, joints: true }))) expect(own.has(q)).toBe(true);
  });
  it('obrócony widok nie sypie pikselami i nie ma dziur', () => {
    const c = made().character, k = presetClip('walk', c)!, keep = inspect(c, W, H).lonely, stray = (p: Pixels) => { const t = tidy(p, 80, 80, keep); let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] !== t[i] || p[i + 1] !== t[i + 1] || p[i + 2] !== t[i + 2]) n++; return n; };
    for (const yaw of [-40, -20, 10, 25, 40]) for (const zoom of [1, 1.75]) {
      const p = renderCharacter(c, sampleClip(k, 2), W, H, { ...cam, outW: 80, outH: 80, yaw, pitch: 10, zoom }, { clean: true, joints: true });
      expect(stray(p), `szum ${yaw} ${zoom}`).toBeLessThan(14);
      let holes = 0; for (let y = 1; y < 79; y++) for (let x = 1; x < 79; x++) { const a = (X: number, Y: number) => p[(Y * 80 + X) * 4 + 3]; if (!a(x, y) && a(x - 1, y) && a(x + 1, y) && a(x, y - 1) && a(x, y + 1)) holes++; }
      expect(holes, `dziury ${yaw} ${zoom}`).toBeLessThan(4);
    }
  });
  it('zmiana rysunku odświeża części, a szkielet zostaje', () => {
    const p = made(), key = celKey(p.layers[0].id, p.frames[0].id), px = clone(p.cels[key]), b = bounds(px, W, H)!;
    expect(linkedPixels(p)).toEqual(p.character.source!.pixels);
    const i = ((b.y + 12) * W + b.x + 15) * 4; px.set([255, 0, 0, 255], i);
    const q = { ...p, cels: { ...p.cels, [key]: px } }, c = refreshSource(q.character, linkedPixels(q)!, W, H);
    expect(c.bones).toBe(p.character.bones); expect(c.segments.some((s) => s.pixels[i] === 255 && s.pixels[i + 1] === 0)).toBe(true);
    expect(refreshSource({ ...q.character, auto: false }, linkedPixels(q)!, W, H).segments.some((s) => s.pixels[i] === 255 && s.pixels[i + 1] === 0)).toBe(true);
  });
  it('projekt w formacie 2 dostaje filtry i powiązanie', async () => {
    const p = newProject('x', 8, 8), old = JSON.parse(JSON.stringify({ ...p, version: 2 }));
    for (const k of ['clean', 'joints', 'ownColors', 'tidy', 'style']) delete old.camera[k]; delete old.character.auto; delete old.character.link;
    expect(await deserialize(await serialize(old))).toEqual(p);
  });
});
describe('filtry', () => {
  const c = made().character, px = c.source!.pixels;
  it('style mają obiecaną liczbę kolorów i nie ruszają kształtu', () => {
    const max: Partial<Record<Style, number>> = { c16: 16, c8: 8, c4: 4, handheld: 4, mono: 2, sepia: 5 };
    for (const s of Object.keys(STYLES) as Style[]) { const o = applyStyle(px, s, c, W, H); expect(colors(o).size, s).toBeLessThanOrEqual(max[s] ?? 99); for (let i = 3; i < o.length; i += 4) expect(o[i]).toBe(px[i]); }
  });
  it('usuwa obcy piksel, ale zostawia błysk w oku', () => {
    const keep = inspect(c, W, H).lonely; expect(tidy(px, W, H, keep)).toEqual(px);
    const b = bounds(px, W, H)!, i = ((b.y + 12) * W + b.x + 15) * 4, o = clone(px); o.set([1, 200, 3, 255], i);
    expect([...tidy(o, W, H, keep).subarray(i, i + 4)]).toEqual([...px.subarray(i, i + 4)]);
  });
  it('kolory z rysunku nie zmieniają samego rysunku', () => expect(toColors(px, sourceColors(c, W, H))).toEqual(px));
});
