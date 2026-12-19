import { describe, expect, it } from 'vitest';
import { sampleProject } from '../src/core/sample';
import { capybaraProject } from '../src/core/capybaras';
import { celKey, composite, deserialize, newProject, serialize } from '../src/core/project';
import { apply, fromTemplate, invert, mirrorBranch, mul, presetClip, PRESETS, retime, rotation, sampleClip, setKey, solve, TEMPLATES, translate, validate, wouldCycle } from '../src/core/rig';
import { renderCharacter } from '../src/core/render3d';
import { blank, bounds, drawFloating, flip, floodMask, hexToRgba, quantize, rotate90, scaleNearest } from '../src/core/raster';
import { crc32, drawSheet, encodeGIF, encodePNG, gpl, metadata, parsePalette, zip, type Shot } from '../src/core/export';
import { applyEffects, FX, newEffect } from '../src/core/effects';
import type { EffectType, Pixels } from '../src/core/types';

const noise = (w: number, h: number, opaque = false): Pixels => {
  const p = blank(w, h); let s = 7;
  for (let i = 0; i < p.length; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; p[i] = s >> 16; }
  if (opaque) for (let i = 3; i < p.length; i += 4) p[i] = 255;
  return p;
};
const prof = { columns: 2, padding: 3, margin: 5, scale: 2, cellW: 0, cellH: 0 };
const u32 = (d: Uint8Array, i: number, le = false) => new DataView(d.buffer, d.byteOffset).getUint32(i, le);

describe('projekt', () => {
  it('zapis i odczyt nie gubi danych', async () => {
    const p = sampleProject();
    p.character.clips[0].overrides[3] = { w: 2, h: 2, pixels: noise(2, 2), baseHash: 'x' };
    expect(await deserialize(await serialize(p))).toEqual(p);
  });
  it('odrzuca zły plik i nowszą wersję', async () => {
    await expect(deserialize(new Uint8Array([1, 2, 3]))).rejects.toThrow('uszkodzony');
    await expect(deserialize(await serialize({ ...newProject('a', 8, 8), version: 99 }))).rejects.toThrow('nowszej');
  });
  it('warstwa referencyjna nie trafia do obrazu wynikowego', () => {
    const p = newProject('a', 2, 2);
    p.layers[0].reference = true; p.cels[celKey(p.layers[0].id, p.frames[0].id)] = noise(2, 2, true);
    expect(composite(p, p.frames[0].id).every((v) => v === 0)).toBe(true);
  });
});
describe('projekt z kapibarami', () => {
  const p = capybaraProject();
  it('zapisuje się, a szkielet nie ma błędów', async () => { expect(validate(p.character, 64, 56)).toEqual([]); expect(await deserialize(await serialize(p))).toEqual(p); });
  it('żadna klatka klipu nie jest pusta ani ucięta', () => { for (const c of p.character.clips) for (let f = 0; f < c.length; f++) { const b = bounds(renderCharacter(p.character, sampleClip(c, f), 64, 56, p.camera), 80, 72)!; expect(b.x > 0 && b.y > 0 && b.x + b.w < 80 && b.y + b.h < 72, `${c.name} ${f}`).toBe(true); } });
});
describe('efekty', () => {
  const pal = ['#000000', '#ff0000', '#ffffff'].map(hexToRgba), src = () => { const p = blank(16, 16); for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) p.set([100, 150, 200, 255], (y * 16 + x) * 4); return p; };
  it('żaden efekt nie zmienia oryginału, a wyłączony nic nie robi', () => { for (const t of Object.keys(FX) as EffectType[]) { const p = src(), e = newEffect(t, '*'); applyEffects(p, 16, 16, [e], pal); expect(p).toEqual(src()); expect(applyEffects(p, 16, 16, [{ ...e, on: false }], pal)).toBe(p); } });
  it('neutralna korekcja kolorów zachowuje kolory', () => expect(applyEffects(src(), 16, 16, [newEffect('color', '*')], pal)).toEqual(src()));
  it('światło z lewej rozjaśnia lewą stronę', () => { const e = newEffect('light', '*'); e.v.angle = 180; const o = applyEffects(src(), 16, 16, [e], pal), at = (x: number) => o[(8 * 16 + x) * 4]; expect(at(4)).toBeGreaterThan(at(11)); });
  it('cień i poświata leżą pod rysunkiem', () => { for (const t of ['shadow', 'glow'] as const) { const o = applyEffects(src(), 16, 16, [newEffect(t, '*')], pal); expect([...o.subarray((8 * 16 + 8) * 4, (8 * 16 + 8) * 4 + 4)]).toEqual([100, 150, 200, 255]); expect(o[(12 * 16 + 12) * 4 + 3]).toBeGreaterThan(0); } });
  it('efekt warstwy działa tylko na nią i tylko na żądanie', () => { const p = newProject('a', 16, 16), k = celKey(p.layers[0].id, p.frames[0].id); p.cels[k] = src(); p.effects = [newEffect('shadow', p.layers[0].id)]; expect(composite(p, p.frames[0].id)).toEqual(src()); expect(composite(p, p.frames[0].id, { effects: true })).not.toEqual(src()); });
  it('projekt w formacie 1 otwiera się po migracji', async () => { const p = newProject('stary', 4, 4), old: Record<string, unknown> = { ...p, version: 1 }; delete old.effects; expect(await deserialize(await serialize(old as never))).toEqual(p); });
});
describe('raster', () => {
  it('4 obroty i 2 odbicia wracają do oryginału', () => {
    const p = noise(5, 3); let q: Pixels = p, w = 5, h = 3;
    for (let i = 0; i < 4; i++) { q = rotate90(q, w, h); [w, h] = [h, w]; }
    expect(q).toEqual(p); expect(flip(flip(p, 5, 3, true), 5, 3, true)).toEqual(p);
  });
  it('nieprzekształcone zaznaczenie wraca co do piksela', () => { const p = noise(7, 6, true), o = blank(7, 6); drawFloating(o, 7, 6, { pixels: p, w: 7, h: 6, cx: 3.5, cy: 3, sw: 7, sh: 6, angle: 0 }); expect(o).toEqual(p); });
  it('skalowanie nie rozmywa', () => { const p = noise(4, 4); expect(scaleNearest(scaleNearest(p, 4, 4, 12, 12), 12, 12, 4, 4)).toEqual(p); });
  it('wypełnienie zatrzymuje się na krawędzi', () => { const p = blank(3, 1); p.set([1, 1, 1, 255], 4); expect([...floodMask(p, 3, 1, 0, 0)]).toEqual([1, 0, 0]); expect([...floodMask(p, 3, 1, 0, 0, 0, false)]).toEqual([1, 0, 1]); });
  it('kwantyzacja używa tylko palety', () => {
    const pal = ['#000000', '#ff0000', '#ffffff'].map(hexToRgba), q = quantize(noise(8, 8, true), 8, pal, true);
    for (let i = 0; i < q.length; i += 4) expect(pal.some((c) => c[0] === q[i] && c[1] === q[i + 1] && c[2] === q[i + 2])).toBe(true);
  });
});
describe('szkielet', () => {
  const p = sampleProject(), ch = p.character, by = (r: string) => ch.bones.find((b) => b.role === r)!;
  const foot = (pose: object) => { const lo = by('legLL'), { world } = solve(ch, pose as never, 64, 64); return apply(world[lo.id], lo.tx - lo.x, lo.ty - lo.y, 0); };
  it('macierz odwrotna', () => { const m = mul(translate(3, 4, 5), rotation(20, 40, 60)); mul(m, invert(m)).forEach((v, i) => expect(v).toBeCloseTo([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0][i])); });
  it('poza spoczynkowa odtwarza sprite co do piksela', () => {
    const still = { ...ch, controls: [], segments: ch.segments.map((s, i) => ({ ...s, z: i, depth: new Uint8Array(64 * 64) })) };
    expect(renderCharacter(still, {}, 64, 64, { ...p.camera, outW: 64, outH: 64 })).toEqual(ch.source!.pixels);
  });
  it('IK w spoczynku nie rusza postaci, a cel jest osiągany', () => {
    const rest = solve(ch, {}, 64, 64).local;
    for (const id in rest) expect(Math.abs(rest[id].rz)).toBeLessThan(1);
    const t = foot({ [ch.controls.find((c) => c.name === 'IK noga.L')!.id]: { x: 1, y: 19, mix: 1 } });
    expect(t[0]).toBeCloseTo(1, 1); expect(t[1]).toBeCloseTo(19, 1);
  });
  it('przypięta stopa zostaje w miejscu, gdy biodra opadają, a kolano zgina się poprawnie', () => {
    const pose = { [by('hips').id]: { y: 4 } };
    expect(foot(pose)[1]).toBeCloseTo(foot({})[1], 1); expect(foot(pose)[0]).toBeCloseTo(foot({})[0], 1);
    expect(solve(ch, pose, 64, 64).local[by('legLL').id].rz).toBeGreaterThan(5);
  });
  it('przykład nie ma błędów, a cykl jest wykrywany', () => {
    expect(validate(ch, 64, 64)).toEqual([]);
    expect(wouldCycle(ch.bones, by('hips').id, by('head').id)).toBe(true);
    const bad = { ...ch, bones: ch.bones.map((b) => (b.role === 'hips' ? { ...b, parentId: by('head').id } : b)) };
    expect(validate(bad, 64, 64).some((i) => i.text.includes('cyklu'))).toBe(true); expect(() => solve(bad, {}, 64, 64)).not.toThrow();
  });
  it('wszystkie szablony i ruchy działają', () => {
    for (const t in TEMPLATES) {
      const c = { ...ch, ...fromTemplate(t, { x: 4, y: 4, w: 40, h: 50 }), segments: [], clips: [] };
      expect(validate(c, 64, 64).filter((i) => i.level === 'error')).toEqual([]);
      for (const k in PRESETS) { const clip = presetClip(k, c)!; for (let f = 0; f < clip.length; f++) for (const m of Object.values(solve(c, sampleClip(clip, f), 64, 64).world)) expect(m.every(Number.isFinite)).toBe(true); }
    }
  });
  it('zapętlone klipy kończą się pozą początkową', () => { for (const k of ['walk', 'run', 'idle', 'wave']) { const c = presetClip(k, ch)!; for (const id in c.tracks) expect(sampleClip(c, c.length)[id]).toEqual(sampleClip(c, 0)[id]); } });
  it('lustro, klucze i zmiana tempa', () => {
    expect(mirrorBranch(ch.bones, by('armUL').id, 32).map((b) => b.name)).toEqual(['Ramię.P', 'Przedramię.P', 'Dłoń.P']);
    expect(setKey(setKey([], 4, { rz: 1 }), 4, { rx: 2 })).toEqual([{ frame: 4, ease: 'inOut', v: { rz: 1, rx: 2 } }]);
    expect(retime(ch.clips[0], 24).tracks[by('legUL').id].map((k) => k.frame)).toEqual([0, 12, 24]);
  });
});
describe('render 3D', () => {
  const p = sampleProject(), v = p.camera;
  it('sylwetka nie ma dziur przy obrocie w głąb', () => {
    const head = { ...p.character, segments: p.character.segments.filter((s) => s.name === 'Głowa').map((s) => ({ ...s, boneId: null })) };
    for (const yaw of [0, 15, 30, 45, 60, 75, 90, 135, 180]) {
      const r = renderCharacter(head, {}, 64, 64, { ...v, yaw, outW: 64, outH: 64 }), a = (X: number, Y: number) => r[(Y * 64 + X) * 4 + 3];
      let holes = 0;
      for (let y = 1; y < 63; y++) for (let x = 1; x < 63; x++) if (!a(x, y) && a(x - 1, y) && a(x + 1, y) && a(x, y - 1) && a(x, y + 1)) holes++;
      expect(holes, `yaw ${yaw}`).toBe(0); expect(bounds(r, 64, 64)!.w).toBeGreaterThan(6);
    }
  });
  it('bez cieniowania nie powstają nowe kolory', () => {
    const set = new Set<number>(), id = (a: Pixels, i: number) => (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
    for (const s of p.character.segments) for (let i = 0; i < s.pixels.length; i += 4) if (s.pixels[i + 3]) set.add(id(s.pixels, i));
    const r = renderCharacter(p.character, sampleClip(p.character.clips[0], 3), 64, 64, { ...v, yaw: 30, persp: 0.5 });
    for (let i = 0; i < r.length; i += 4) if (r[i + 3]) expect(set.has(id(r, i))).toBe(true);
  });
  it('rzut 80×80 mieści się w budżecie klatki', () => {
    const t = performance.now();
    for (let i = 0; i < 20; i++) renderCharacter(p.character, sampleClip(p.character.clips[0], i % 12), 64, 64, { ...v, yaw: 35, pitch: 10 });
    expect((performance.now() - t) / 20).toBeLessThan(40);
  });
});
describe('eksport', () => {
  const shots: Shot[] = [0, 1, 2].map((i) => ({ name: `a_${i}`, clip: i < 2 ? 'a' : 'b', index: i % 2, duration: 100, w: 6, h: 4, pixels: noise(6, 4) }));
  it('PNG zachowuje także półprzezroczyste piksele', async () => {
    const d = await encodePNG(shots[0].pixels, 6, 4), n = u32(d, 33), got: number[] = [];
    const raw = new Uint8Array(await new Response(new Blob([d.slice(41, 41 + n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    for (let y = 0; y < 4; y++) got.push(...raw.subarray(y * 25 + 1, y * 25 + 25));
    expect(got).toEqual([...shots[0].pixels]); expect(u32(d, 41 + n)).toBe(crc32(d.subarray(37, 41 + n)));
  });
  it('arkusz zgadza się z metadanymi co do piksela', () => {
    const { sheet, pixels } = drawSheet(shots, prof);
    expect([sheet.w, sheet.h]).toEqual([37, 29]);
    const m = metadata('x', sheet, 2, { b: false });
    expect(m.clips).toEqual({ a: { from: 0, to: 1, loop: true }, b: { from: 2, to: 2, loop: false } });
    m.frames.forEach((f, i) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) { const a = ((f.frame.y + y) * sheet.w + f.frame.x + x) * 4, b = ((y >> 1) * 6 + (x >> 1)) * 4; expect([...pixels.subarray(a, a + 4)]).toEqual([...shots[i].pixels.subarray(b, b + 4)]); } });
  });
  it('za mała komórka przycina, ale nie psuje sąsiadów', () => {
    const { sheet, pixels } = drawSheet(shots, { ...prof, scale: 1, padding: 0, margin: 0, cellW: 4, cellH: 4 });
    expect(sheet.w).toBe(8); expect([...pixels.subarray(16, 20)]).toEqual([...shots[1].pixels.subarray(4, 8)]);
  });
  it('GIF da się odczytać i ma te same piksele', () => {
    const p = noise(40, 40, true);
    for (let i = 0; i < p.length; i += 4) { p[i] &= 0xe0; p[i + 1] &= 0xc0; p[i + 2] &= 0xe0; }
    p.set([0, 0, 0, 0], 0);
    const { data } = encodeGIF([{ ...shots[0], w: 40, h: 40, pixels: p }], 2, true), start = 13 + 19 + 8, bits = (data[start + 9] & 7) + 1, pal = start + 10, bytes: number[] = [];
    let i = pal + 3 * (1 << bits); const min = data[i++];
    while (data[i]) { bytes.push(...data.subarray(i + 1, i + 1 + data[i])); i += data[i] + 1; }
    expect(data[i + 1]).toBe(0x3b);
    // niezależny dekoder LZW
    const clear = 1 << min, out: number[] = []; let size = 0, dict: number[][] = [], pos = 0, prev: number[] | null = null;
    const reset = () => { dict = Array.from({ length: clear + 2 }, (_, k) => [k]); size = min + 1; prev = null; }; reset();
    for (;;) {
      let c = 0; for (let b = 0; b < size; b++, pos++) c |= ((bytes[pos >> 3] >> (pos & 7)) & 1) << b;
      if (c === clear) { reset(); continue; }
      if (c === clear + 1 || pos > bytes.length * 8) break;
      const q: number[] | null = prev, e: number[] = dict[c] ?? [...q!, q![0]];
      out.push(...e);
      if (q && dict.length < 4096) { dict.push([...q, e[0]]); if (dict.length === 1 << size && size < 12) size++; }
      prev = e;
    }
    expect(out.length).toBe(6400);
    out.forEach((c, n) => { const s = ((Math.floor(n / 80) >> 1) * 40 + ((n % 80) >> 1)) * 4; if (p[s + 3]) expect([...data.subarray(pal + c * 3, pal + c * 3 + 3)]).toEqual([...p.subarray(s, s + 3)]); else expect(c).toBe(0); });
  });
  it('palety', () => { const c = ['#112233', '#abcdef']; expect(parsePalette(gpl('x', c))).toEqual(c); expect(parsePalette('112233\nABCDEF')).toEqual(c); expect(parsePalette('JASC-PAL\n0100\n2\n17 34 51\n171 205 239')).toEqual(c); expect(() => parsePalette('nic')).toThrow(); });
  it('ZIP ma poprawny katalog', () => { const z = zip([{ name: 'ą.txt', data: new Uint8Array([1, 2]) }]); expect(u32(z, z.length - 22, true)).toBe(0x06054b50); expect(u32(z, u32(z, z.length - 6, true), true)).toBe(0x02014b50); });
});
