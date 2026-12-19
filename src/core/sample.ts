/** Przykładowa postać: pikselowy poszukiwacz przygód, od warstw po szkielet i gotowe klipy. */
import type { Bone, IKControl, Pixels, Project } from './types';
import { celKey, composite, newCamera, newLayer, newProject, newSegment, roundDepth, uid } from './project';
import { tr, trName } from '../i18n/tr';
import { blank, clone, hexToRgba, outline } from './raster';
import { presetClip } from './rig';

type Shape = [color: string, x: number, y: number, w: number, h: number, cut?: number];
const W = 64, H = 64;
function draw(shapes: Shape[]): Pixels {
  const p = blank(W, H);
  for (const [c, x, y, w, h, cut = 0] of shapes) {
    const rgb = hexToRgba(c);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (Math.min(i, w - 1 - i) + Math.min(j, h - 1 - j) >= cut) p.set(rgb, ((y + j) * W + x + i) * 4);
  }
  return outline(p, W, H, hexToRgba('#14161f'));
}
const S = { skin: '#dcae82', skinD: '#b98258', hair: '#b5304d', hairL: '#ff5d6c', tun: '#2fa88c', tunL: '#7bd88a', tunD: '#23806c', belt: '#5d3a22', gold: '#ffcf5c', leg: '#2c3145', legL: '#4b5368', boot: '#7a4f31', bootL: '#a3714b' };
interface Part { name: string; role: string; parent: string | null; bone: [number, number, number, number]; z: number; depth: number; px: Shape[]; min?: number; max?: number }
const limbs = (s: 'L' | 'P', leg: number, arm: number, z: number): Part[] => {
  const far = s === 'P', a = far ? S.tunD : S.tun, l = far ? S.leg : S.legL, sk = far ? S.skinD : S.skin, b = far ? S.boot : S.bootL;
  return [
    { name: `Udo.${s}`, role: `legU${s}`, parent: 'hips', bone: [leg + 2, 41, leg + 2, 48], z, depth: 2, px: [[l, leg, 39, 5, 11, 1]] },
    { name: `Łydka.${s}`, role: `legL${s}`, parent: `legU${s}`, bone: [leg + 2, 48, leg + 2, 55], z, depth: 2, px: [[l, leg, 46, 5, 6, 1], [b, leg, 50, 5, 7, 1]], min: -5, max: 150 },
    { name: `Stopa.${s}`, role: `legE${s}`, parent: `legL${s}`, bone: [leg + 2, 55, leg + 7, 57], z, depth: 2, px: [[b, leg, 54, 8, 4, 1]] },
    { name: `Dłoń.${s}`, role: `armE${s}`, parent: `armL${s}`, bone: [arm + 2, 40, arm + 2, 43], z, depth: 2, px: [[sk, arm, 39, 5, 5, 1]] },
    { name: `Przedramię.${s}`, role: `armL${s}`, parent: `armU${s}`, bone: [arm + 2, 34, arm + 2, 40], z, depth: 2, px: [[sk, arm, 32, 4, 9, 1]], min: -150, max: 5 },
    { name: `Ramię.${s}`, role: `armU${s}`, parent: 'chest', bone: [arm + 2, 28, arm + 2, 34], z, depth: 2, px: [[a, arm, 26, 5, 10, 1]] },
  ];
};
const PARTS: Part[] = [
  ...limbs('P', 31, 34, -5),
  { name: 'Biodra', role: 'hips', parent: null, bone: [31, 40, 31, 36], z: 0, depth: 3, px: [[S.leg, 26, 37, 11, 6, 2]] },
  { name: 'Tułów', role: 'chest', parent: 'hips', bone: [31, 38, 31, 25], z: 0, depth: 3, px: [[S.tun, 25, 24, 13, 17, 2], [S.tunL, 27, 26, 3, 9, 1], [S.tunD, 35, 27, 2, 12], [S.belt, 25, 36, 13, 3], [S.gold, 33, 36, 3, 3]] },
  { name: 'Głowa', role: 'head', parent: 'chest', bone: [31, 25, 31, 9], z: 2, depth: 6, px: [[S.skin, 23, 10, 18, 16, 3], [S.skinD, 26, 24, 12, 2, 1], [S.hair, 21, 7, 19, 8, 3], [S.hair, 20, 11, 7, 11, 2], [S.hairL, 26, 8, 9, 2], ['#14161f', 33, 16, 2, 4], ['#14161f', 38, 16, 2, 4], ['#ffffff', 33, 16, 1, 1], ['#ffffff', 38, 16, 1, 1], ['#ff8fa3', 30, 20, 3, 2], ['#8a3a1c', 36, 22, 3, 1]] },
  ...limbs('L', 28, 25, 5),
];
export function sampleProject(): Project {
  const p = newProject(tr('Przygoda'), W, H), ids: Record<string, string> = {}, f = p.frames[0].id;
  p.layers = [];
  for (const q of PARTS) ids[q.role] = uid();
  const bones: Bone[] = ['hips', 'chest', 'head', ...['L', 'P'].flatMap((s) => ['armU', 'armL', 'armE', 'legU', 'legL', 'legE'].map((r) => r + s))].map((role) => {
    const q = PARTS.find((x) => x.role === role)!;
    return { id: ids[role], name: trName(q.name), role, parentId: q.parent ? ids[q.parent] : null, x: q.bone[0], y: q.bone[1], tx: q.bone[2], ty: q.bone[3], min: q.min ?? -180, max: q.max ?? 180 };
  });
  const controls: IKControl[] = ['L', 'P'].flatMap((s): IKControl[] => [{ id: uid(), name: trName(`IK noga.${s}`), boneId: ids[`legL${s}`], bend: 1, pinned: true }, { id: uid(), name: trName(`IK ręka.${s}`), boneId: ids[`armL${s}`], bend: -1, pinned: false }]);
  const segments = PARTS.map((q) => {
    const l = newLayer(trName(q.name)), px = draw(q.px);
    p.layers.push(l); p.cels[celKey(l.id, f)] = px;
    return { ...newSegment(trName(q.name), W, H, clone(px)), boneId: ids[q.role], z: q.z, depth: roundDepth(px, W, H, q.depth) };
  });
  p.character = { source: { w: W, h: H, pixels: composite(p, f) }, bones, controls, segments, clips: [], auto: false, link: null };
  p.character.clips = ['walk', 'idle', 'run', 'jump', 'attack', 'turn'].map((k) => presetClip(k, p.character)!);
  p.camera = newCamera(80, 80);
  return p;
}
