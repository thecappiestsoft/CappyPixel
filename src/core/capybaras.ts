/**
 * Projekt przykładowy: trzy kapibary nad stawem (animacja 2D) i Kapi ze szkieletem (ruch 3D).
 * Sylwetka i kolory pochodzą z kapibary CappyPasta, dlatego kształty są opisane w układzie 42×32 jej oryginału.
 */
import type { AnyPose, Bone, Character, Clip, Ease, IKControl, Pixels, Project } from './types';
import { celKey, newCamera, newClip, newFrame, newLayer, newProject, newSegment, roundDepth, uid } from './project';
import { blank, blendOver, hexToRgba, outline } from './raster';
import { tr, trName } from '../i18n/tr';
import { newEffect } from './effects';
import { renderCharacter } from './render3d';
import { presetClip, sampleClip } from './rig';

type Shape = [color: string, inside: (x: number, y: number) => boolean];
const C = { body: '#b98258', hi: '#cf9c70', sh: '#9a6842', snout: '#a3714b', leg: '#8a5c3b', legFar: '#7a4f31', ear: '#7a4f31', earIn: '#5d3a22', eye: '#2b1a10', line: '#3b2414', blush: '#dc7f78', orange: '#ffa24a', orangeHi: '#ffcf5c', leaf: '#2fa88c' };
const el = (color: string, cx: number, cy: number, rx: number, ry: number): Shape => [color, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1];
const box = (color: string, a: number, b: number, w: number, h: number, r = 0): Shape => [color, (x, y) => { if (x < a || y < b || x >= a + w || y >= b + h) return false; return Math.hypot(Math.max(a + r - x, x - a - w + r, 0), Math.max(b + r - y, y - b - h + r, 0)) <= r || r === 0; }];
const both = ([c, f]: Shape, g: Shape): Shape => [c, (x, y) => f(x, y) && g[1](x, y)];

interface Options { w: number; h: number; x: number; y: number; scale: number; fruit?: boolean }
/** Kapibara ze szkieletem w dowolnym rozmiarze: kształty są próbkowane do pikseli, a nie skalowane. */
export function capybara({ w, h, x: ox, y: oy, scale: s, fruit }: Options): Character {
  const draw = (shapes: Shape[], line = true): Pixels => {
    const p = blank(w, h);
    for (const [c, f] of shapes) { const rgb = hexToRgba(c); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f((x + 0.5 - ox) / s, (y + 0.5 - oy) / s)) p.set(rgb, (y * w + x) * 4); }
    return line ? outline(p, w, h, hexToRgba(C.line)) : p;
  };
  // tułów dostaje kontur jako całość, dopiero potem dzieli się na dwie zachodzące części
  const trunk = draw([el(C.body, 18, 19, 16, 10), both([C.sh, (_x, y) => y > 25.5], el(C.sh, 18, 19, 16, 10)), el(C.hi, 13, 13.5, 8, 2.6)]);
  const part = (from: number, to: number) => { const o = blank(w, h); for (let y = 0; y < h; y++) for (let x = Math.max(0, Math.floor(ox + from * s)); x < Math.min(w, ox + to * s); x++) o.set(trunk.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (y * w + x) * 4); return o; };
  const head: Shape[] = [el(C.ear, 23, 6, 3.4, 3), el(C.earIn, 23, 6.4, 1.6, 1.4), el(C.body, 27, 13, 9, 8), box(C.snout, 28, 8, 13.5, 13, 5), el(C.blush, 30.5, 17, 2, 1.7), el(C.eye, 29.2, 11.4, 1.8, 2), el('#ffffff', 30, 10.6, 0.75, 0.75), el(C.line, 38.8, 12.4, 1, 1.5), box(C.line, 34.5, 17, 4, 1)];
  if (fruit) head.push(el(C.orange, 28.5, 1.8, 4, 3.6), el(C.orangeHi, 27.3, 0.8, 1.3, 1.1), el(C.leaf, 30.2, -2, 2, 1.1));
  // kontur z tyłu głowy przechodzi w kolor futra tam, gdzie głowa leży na tułowiu
  const neck = (px: Pixels) => { const line = hexToRgba(C.line), fur = hexToRgba(C.body); for (let y = 0; y < h; y++) for (let x = 0; x < ox + 27 * s; x++) { const i = (y * w + x) * 4; if (px[i + 3] && px[i] === line[0] && px[i + 1] === line[1] && trunk[i + 3] && trunk[i] !== line[0] && (y - oy) / s > 9) px.set(fur, i); } return px; };
  const parts: { name: string; role: string; parent: string | null; bone: [number, number, number, number]; z: number; depth: number; px: Pixels }[] = [];
  const leg = (kind: 'arm' | 'leg', side: 'L' | 'P', x: number) => {
    const near = side === 'L', c = near ? C.leg : C.legFar, n = kind === 'arm' ? 'Przednia' : 'Tylna', top = `${kind}U${side}`, low = `${kind}L${side}`, z = (near ? 5 : -5) * s;
    parts.push({ name: `${n} góra.${side}`, role: top, parent: kind === 'arm' ? 'chest' : 'hips', bone: [x + 2.5, 24, x + 2.5, 29], z, depth: 2, px: draw([box(c, x, 21.5, 5, 9.5, 2)]) },
      { name: `${n} dół.${side}`, role: low, parent: top, bone: [x + 2.5, 29, x + 2.5, 33], z, depth: 2, px: draw([box(c, x, 27.5, 5, 6.5, 1.5)]) },
      { name: `${n} łapa.${side}`, role: `${kind}E${side}`, parent: low, bone: [x + 2.5, 33, x + 6, 34], z, depth: 2, px: draw([box(near ? C.legFar : C.earIn, x, 32, 6.5, 2.8, 1.2)]) });
  };
  leg('leg', 'P', 10); leg('arm', 'P', 26);
  parts.push({ name: 'Miednica', role: 'hips', parent: null, bone: [13, 20, 18, 19], z: 0, depth: 7, px: part(-2, 21) }, { name: 'Grzbiet', role: 'chest', parent: 'hips', bone: [18, 19, 26, 16], z: 0, depth: 7, px: part(15, 40) });
  leg('leg', 'L', 5); leg('arm', 'L', 21);
  parts.push({ name: 'Głowa', role: 'head', parent: 'chest', bone: [25, 15, 38, 14], z: 3 * s, depth: 6, px: neck(draw(head)) });
  const ids = Object.fromEntries(parts.map((q) => [q.role, uid()]));
  const order = ['hips', 'chest', 'head', ...['L', 'P'].flatMap((d) => ['armU', 'armL', 'armE', 'legU', 'legL', 'legE'].map((r) => r + d))];
  const bones = order.map((role): Bone => { const q = parts.find((v) => v.role === role)!, [x, y, tx, ty] = q.bone; return { id: ids[role], name: trName(q.name), role, parentId: q.parent ? ids[q.parent] : null, x: ox + x * s, y: oy + y * s, tx: ox + tx * s, ty: oy + ty * s, min: -180, max: 180 }; });
  const controls = ['L', 'P'].flatMap((d): IKControl[] => [{ id: uid(), name: trName(`IK tylna.${d}`), boneId: ids[`legL${d}`], bend: 1, pinned: true }, { id: uid(), name: trName(`IK przednia.${d}`), boneId: ids[`armL${d}`], bend: 1, pinned: true }]);
  const segments = parts.map((q) => ({ ...newSegment(trName(q.name), w, h, q.px), boneId: ids[q.role], z: q.z, depth: roundDepth(q.px, w, h, Math.max(1, Math.round(q.depth * s))) }));
  const ch: Character = { source: null, segments, bones, controls, clips: [], auto: false, link: null };
  ch.source = { w, h, pixels: blank(w, h) };
  for (const q of segments) blendOver(ch.source.pixels, q.pixels);
  ch.clips = [...['walk', 'run', 'idle'].map((k) => presetClip(k, ch)!), graze(ch, s), hop(ch, s), presetClip('turn', ch)!];
  return ch;
}
type Keys = [frame: number, v: AnyPose, ease?: Ease][];
function clip(ch: Character, name: string, length: number, loop: boolean, keys: Record<string, Keys>, fk = false): Clip {
  const c = { ...newClip(tr(name), 'kapibara', length), loop };
  for (const role in keys) c.tracks[ch.bones.find((b) => b.role === role)!.id] = keys[role].map(([frame, v, ease]) => ({ frame, v, ease: ease ?? 'inOut' }));
  if (fk) for (const k of ch.controls) c.tracks[k.id] = [{ frame: 0, ease: 'linear', v: { mix: 0 } }];
  return c;
}
/** Łapy trzyma IK, więc kapibara pochyla się, a stopy stoją w miejscu. */
const graze = (ch: Character, s: number) => clip(ch, 'Skubanie trawy', 24, true, {
  chest: [[0, { rz: 0 }], [6, { rz: 9 }], [18, { rz: 9 }], [24, { rz: 0 }]],
  head: [[0, { rz: 0, y: 0 }], [6, { rz: 30, y: 3 * s }], [9, { rz: 25, y: 3 * s }], [12, { rz: 30, y: 3 * s }], [15, { rz: 25, y: 3 * s }], [18, { rz: 30, y: 3 * s }], [24, { rz: 0, y: 0 }]],
});
const hop = (ch: Character, s: number) => {
  const legs = Object.fromEntries(['L', 'P'].flatMap((d): [string, Keys][] => [
    [`legU${d}`, [[0, { rz: 0 }], [3, { rz: -25 }], [6, { rz: 40 }], [10, { rz: -20 }], [14, { rz: 0 }]]], [`legL${d}`, [[0, { rz: 0 }], [3, { rz: 45 }], [6, { rz: 5 }], [10, { rz: 30 }], [14, { rz: 0 }]]],
    [`armU${d}`, [[0, { rz: 0 }], [3, { rz: 20 }], [6, { rz: -45 }], [10, { rz: -15 }], [14, { rz: 0 }]]]]));
  return clip(ch, 'Radosny podskok', 14, false, { hips: [[0, { y: 0, rz: 0 }], [3, { y: 3 * s, rz: 0 }, 'out'], [7, { y: -10 * s, rz: -10 }, 'in'], [11, { y: 2 * s, rz: 4 }], [14, { y: 0, rz: 0 }]], head: [[0, { rz: 0 }], [7, { rz: -12 }], [14, { rz: 0 }]], ...legs }, true);
};

const W = 128, H = 80, FRAMES = 24, SHORE = 54;
export function capybaraProject(): Project {
  const p = newProject(tr('Kapibary nad stawem'), W, H);
  p.frames = Array.from({ length: FRAMES }, () => newFrame(90));
  const names = ['Niebo i trawa', 'Duża kapibara', 'Maluch', 'Staw', 'Kąpiel', 'Fale'], layers = names.map((n) => newLayer(tr(n)));
  p.layers = layers;
  const put = (layer: number, frame: number, px: Pixels) => { p.cels[celKey(layers[layer].id, p.frames[frame].id)] = px; };
  const paint = (fn: (x: number, y: number) => string | null) => { const o = blank(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(x, y); if (c) o.set(hexToRgba(c), (y * W + x) * 4); } return o; };
  const disc = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const cloud = (x: number, y: number, cx: number, cy: number) => y <= cy && (disc(x, y, cx, cy, 6, 4) || disc(x, y, cx + 7, cy, 7, 6) || disc(x, y, cx + 14, cy, 5, 3));
  const sky = paint((x, y) => {
    if (y >= 33 + Math.round(Math.sin(x / 13) * 1.5)) { if (y < 36) return '#7bd88a'; return (x * 7 + y * 13) % 29 === 0 ? '#c9f2a5' : (x * 5 + y * 11) % 23 === 0 ? '#2fa88c' : '#5cc47f'; }
    if (disc(x, y, 108, 13, 7)) return '#ffcf5c';
    if (cloud(x, y, 14, 14) || cloud(x, y, 66, 10)) return '#ffffff';
    return y >= 26 + Math.round(Math.sin(x / 9) * 4) ? '#7bc9a6' : y < 12 ? '#8fd3f7' : y < 22 ? '#a9e0fa' : '#c8edfb';
  });
  const shore = (x: number) => SHORE + Math.round(Math.sin(x / 11) * 1.5);
  const pond = paint((x, y) => (y < shore(x) ? null : y === shore(x) ? '#dcae82' : y === shore(x) + 1 ? '#a3714b' : y < 68 ? '#2fa3c4' : '#2787b0'));
  const big = capybara({ w: W, h: H, x: 6, y: 16, scale: 1 }), kid = capybara({ w: 48, h: 40, x: 12, y: 12, scale: 0.6 }), bather = capybara({ w: W, h: H, x: 74, y: 44, scale: 0.95, fruit: true });
  const view = (w: number, h: number) => newCamera(w, h), look = { clean: true, joints: true }, eat = big.clips.find((c) => c.name === tr('Skubanie trawy'))!, walk = kid.clips[0];
  for (let f = 0; f < FRAMES; f++) {
    put(0, f, sky); put(3, f, pond);
    put(1, f, renderCharacter(big, sampleClip(eat, f), W, H, view(W, H), look));
    // maluch przechodzi całą scenę w jednej pętli: wchodzi z lewej i wychodzi z prawej
    const small = renderCharacter(kid, sampleClip(walk, f % walk.length), 48, 40, view(48, 40), look), at = Math.round(-40 + (f * (W + 40)) / FRAMES), o = blank(W, H);
    for (let y = 0; y < 40; y++) for (let x = 0; x < 48; x++) { const X = x + at, Y = y + 19, i = (y * 48 + x) * 4; if (X >= 0 && X < W && small[i + 3]) o.set(small.subarray(i, i + 4), (Y * W + X) * 4); }
    put(2, f, o);
    const a = (f / FRAMES) * 2 * Math.PI, bob = Math.round(Math.sin(a)), swim = renderCharacter(bather, { [bather.bones[0].id]: { y: bob }, [bather.bones[2].id]: { rz: Math.round(Math.sin(a) * 2) } }, W, H, view(W, H), look), line = 66;
    swim.fill(0, line * W * 4); put(4, f, swim);
    const step = Math.floor(f / 3) % 4; // fale mają okres 4 kroków, więc pętla się domyka
    put(5, f, paint((x, y) => {
      const ring = Math.abs(Math.hypot((x - 93) / 24, (y - line) / 4) - 0.85 - step * 0.09) < 0.06 && y >= line;
      if (ring || (y === line && x > 75 && x < 113 && (x + step) % 4 < 3)) return '#c8edfb';
      return y > shore(x) + 3 && (y * 5 + Math.floor((x + step * 4) / 4) * 3) % 16 === 0 && y % 3 === 0 && !(y < line && x > 72 && x < 118) ? '#6fd0e6' : null;
    }));
  }
  p.character = capybara({ w: 64, h: 56, x: 10, y: 14, scale: 1 });
  p.camera = newCamera(80, 72);
  p.effects = [{ ...newEffect('shadow', layers[1].id), v: { x: 3, y: 2, opacity: 30 } }];
  return p;
}
/** Sam rysunek Kapi na jednej warstwie: punkt wyjścia do przejścia całego procesu. */
export function kapiDrawing(): Project {
  const w = 64, h = 56, p = newProject(tr('Kapi krok po kroku'), w, h), l = newLayer('Kapi');
  p.layers = [l];
  p.cels[celKey(l.id, p.frames[0].id)] = renderCharacter(capybara({ w, h, x: 10, y: 14, scale: 1 }), {}, w, h, newCamera(w, h), { joints: true }); // bez linii między częściami, jak w zwykłym rysunku
  return p;
}
