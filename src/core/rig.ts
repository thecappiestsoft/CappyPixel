/**
 * Szkielet: układ ma środek w (0,0) sprite'a, X w prawo, Y w dół, Z do widza.
 * Macierze 3x4 zapisane wierszami: [a b c tx, d e f ty, g h i tz].
 */
import type { AnyPose, Bone, BonePose, Character, Clip, Ease, IKControl, IKPose, Key, Pose } from './types';
import { tr, trName } from '../i18n/tr';
import { boneLen, uid } from './project';

export type Mat = number[];
export const D2R = Math.PI / 180;
export const REST: BonePose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1 };
export const translate = (x: number, y: number, z: number): Mat => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export function mul(a: Mat, b: Mat): Mat {
  const o = new Array<number>(12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
  return o;
}
export const apply = (m: Mat, x: number, y: number, z: number): [number, number, number] => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export function invert(m: Mat): Mat {
  const [a, b, c, x, d, e, f, y, g, h, i, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C);
  const r = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
  return [r[0], r[1], r[2], -(r[0] * x + r[1] * y + r[2] * z), r[3], r[4], r[5], -(r[3] * x + r[4] * y + r[5] * z), r[6], r[7], r[8], -(r[6] * x + r[7] * y + r[8] * z)];
}
export function rotation(rx: number, ry: number, rz: number): Mat {
  const cx = Math.cos(rx * D2R), sx = Math.sin(rx * D2R), cy = Math.cos(ry * D2R), sy = Math.sin(ry * D2R), cz = Math.cos(rz * D2R), sz = Math.sin(rz * D2R);
  // Ry * Rx * Rz
  return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, 0, cx * sz, cx * cz, -sx, 0, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx, 0];
}
export const easeFn: Record<Ease, (t: number) => number> = {
  step: () => 0, linear: (t) => t, in: (t) => t * t, out: (t) => 1 - (1 - t) ** 2, inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  back: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
const defaults: Record<string, number> = { ...REST, mix: 1 };

export function sampleTrack(keys: Key[], t: number): AnyPose {
  if (!keys.length) return {};
  if (t <= keys[0].frame) return { ...keys[0].v };
  const last = keys[keys.length - 1];
  if (t >= last.frame) return { ...last.v };
  let i = 0;
  while (keys[i + 1].frame <= t) i++;
  const a = keys[i], b = keys[i + 1], k = easeFn[a.ease]((t - a.frame) / (b.frame - a.frame)), o: Record<string, number> = {};
  for (const n of new Set([...Object.keys(a.v), ...Object.keys(b.v)])) {
    const va = (a.v as Record<string, number>)[n] ?? defaults[n] ?? 0, vb = (b.v as Record<string, number>)[n] ?? defaults[n] ?? 0;
    o[n] = va + (vb - va) * k;
  }
  return o;
}
export function sampleClip(clip: Clip | null | undefined, t: number): Pose {
  const o: Pose = {};
  if (clip) for (const id in clip.tracks) o[id] = sampleTrack(clip.tracks[id], t);
  return o;
}
export const mergePose = (a: Pose, b: Pose): Pose => { const o = { ...a }; for (const k in b) o[k] = { ...o[k], ...b[k] }; return o; };
export const bonePose = (p: Pose, id: string): BonePose => ({ ...REST, ...p[id] });

/** Kości od rodziców do dzieci; kości w cyklu są pomijane, żeby program się nie zapętlił. */
export function ordered(bones: Bone[]): Bone[] {
  const ids = new Set(bones.map((b) => b.id)), done = new Set<string>(), out: Bone[] = [];
  for (let go = true; go;) {
    go = false;
    for (const b of bones) if (!done.has(b.id) && (!b.parentId || !ids.has(b.parentId) || done.has(b.parentId))) { done.add(b.id); out.push(b); go = true; }
  }
  return out;
}
/** Czy ustawienie parentId jako rodzica kości id zamknie pętlę (id jest przodkiem parentId)? */
export const wouldCycle = (bones: Bone[], id: string, parentId: string | null) => {
  for (let p: string | null | undefined = parentId, n = 0; p && n++ <= bones.length; p = bones.find((b) => b.id === p)?.parentId) if (p === id) return true;
  return false;
};
export const ikRest = (c: Character, k: IKControl, w: number, h: number): IKPose => {
  const b = c.bones.find((q) => q.id === k.boneId);
  return { x: (b?.tx ?? 0) - w / 2, y: (b?.ty ?? 0) - h / 2, mix: 1 };
};
const wrapDeg = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Rozwiązuje pozę: FK, potem IK dwóch kości, potem ograniczenia kątów. Zwraca macierze świata. */
export function solve(ch: Character, pose: Pose, w: number, h: number, snapDeg = 0): { world: Record<string, Mat>; local: Record<string, BonePose> } {
  const list = ordered(ch.bones), by = new Map(list.map((b) => [b.id, b])), local: Record<string, BonePose> = {}, world: Record<string, Mat> = {};
  for (const b of list) local[b.id] = bonePose(pose, b.id);
  const finish = (b: Bone) => {
    const l = local[b.id];
    l.rz = Math.min(b.max, Math.max(b.min, l.rz));
    const r = snapDeg > 0 ? Math.round(l.rz / snapDeg) * snapDeg : l.rz, p = b.parentId ? by.get(b.parentId) : undefined;
    const m = rotation(l.rx, l.ry, r);
    for (const i of [0, 4, 8]) { m[i] *= l.sx; m[i + 1] *= l.sy; }
    const lm = mul(translate(b.x - (p ? p.x : w / 2) + l.x, b.y - (p ? p.y : h / 2) + l.y, l.z), m);
    world[b.id] = p ? mul(world[p.id], lm) : lm;
  };
  const chains = new Map<string, IKControl>();
  for (const k of ch.controls) {
    const lo = by.get(k.boneId), up = lo?.parentId ? by.get(lo.parentId) : undefined;
    if (lo && up) chains.set(up.id, k);
  }
  for (const b of list) {
    const k = chains.get(b.id);
    if (k) {
      const ik = { ...ikRest(ch, k, w, h), ...pose[k.id] } as IKPose, lo = by.get(k.boneId)!, par = b.parentId ? by.get(b.parentId) : undefined;
      if (ik.mix > 0) {
        // przypięty cel stoi w miejscu świata, nieprzypięty jedzie razem z kością główną
        const root = list[0];
        let tx = ik.x, ty = ik.y;
        if (!k.pinned && root.id !== b.id) { const q = local[root.id]; tx += q.x; ty += q.y; }
        const z0 = par ? apply(world[par.id], 0, 0, 0)[2] : 0, T = par ? apply(invert(world[par.id]), tx, ty, z0) : [tx, ty, 0];
        const l = local[b.id], hx = b.x - (par ? par.x : w / 2) + l.x, hy = b.y - (par ? par.y : h / 2) + l.y;
        const L1 = Math.hypot(lo.x - b.x, lo.y - b.y) || 0.01, L2 = boneLen(lo) || 0.01, dx = T[0] - hx, dy = T[1] - hy, full = Math.hypot(dx, dy) || 1;
        const d = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, full));
        const a1 = Math.atan2(dy, dx) - k.bend * Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
        const ex = hx + Math.cos(a1) * L1, ey = hy + Math.sin(a1) * L1;
        const a2 = Math.atan2(hy + (dy * d) / full - ey, hx + (dx * d) / full - ex);
        const r1 = (a1 - Math.atan2(lo.y - b.y, lo.x - b.x)) / D2R, r2 = (a2 - Math.atan2(lo.ty - lo.y, lo.tx - lo.x)) / D2R - r1;
        l.rz += wrapDeg(r1 - l.rz) * ik.mix;
        const m = local[lo.id];
        m.rz += wrapDeg(r2 - m.rz) * ik.mix;
      }
    }
    finish(b);
  }
  return { world, local };
}

/* ---- kontrola poprawności ---- */
export interface Issue { level: 'error' | 'warn'; text: string; target?: string }
export function validate(ch: Character, w: number, h: number): Issue[] {
  const o: Issue[] = [], ids = new Set(ch.bones.map((b) => b.id)), ok = new Set(ordered(ch.bones).map((b) => b.id));
  for (const b of ch.bones) {
    if (!ok.has(b.id)) o.push({ level: 'error', text: `Kość „${b.name}” jest w cyklu hierarchii.`, target: b.id });
    if (b.parentId && !ids.has(b.parentId)) o.push({ level: 'error', text: `Kość „${b.name}” ma nieistniejącego rodzica.`, target: b.id });
    if (boneLen(b) < 0.5) o.push({ level: 'warn', text: `Kość „${b.name}” ma zerową długość.`, target: b.id });
    if (b.min > b.max) o.push({ level: 'error', text: `Kość „${b.name}” ma odwrócony zakres kąta.`, target: b.id });
  }
  for (const k of ch.controls) {
    const b = ch.bones.find((q) => q.id === k.boneId);
    if (!b || !b.parentId || !ids.has(b.parentId)) o.push({ level: 'error', text: `Kontroler „${k.name}” nie ma łańcucha dwóch kości.`, target: k.id });
  }
  const near = (s: Character['segments'][0], x: number, y: number, r: number) => {
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < w && j < h && s.pixels[(j * w + i) * 4 + 3]) return true;
    return false;
  };
  for (const s of ch.segments) {
    if (!s.pixels.some((v, i) => i % 4 === 3 && v > 0)) { o.push({ level: 'warn', text: `Segment „${s.name}” jest pusty.`, target: s.id }); continue; }
    const b = ch.bones.find((q) => q.id === s.boneId);
    if (!b) { o.push({ level: 'error', text: `Segment „${s.name}” nie jest przypisany do kości.`, target: s.id }); continue; }
    const p = ch.segments.filter((q) => q.boneId && q.boneId === b.parentId);
    if (p.length && (!near(s, b.x, b.y, 2) || !p.some((q) => near(q, b.x, b.y, 2)))) o.push({ level: 'warn', text: `Możliwa szczelina przy stawie „${b.name}”: segmenty nie zachodzą na punkt obrotu.`, target: b.id });
  }
  return o;
}

/* ---- szablony ---- */
type T = [role: string, name: string, parent: string | null, x: number, y: number, tx: number, ty: number];
const limb = (n: string, names: [string, string, string], parent: string, side: string, p: number[]): T[] => [
  [`${n}U${side}`, `${names[0]}.${side}`, parent, p[0], p[1], p[2], p[3]],
  [`${n}L${side}`, `${names[1]}.${side}`, `${n}U${side}`, p[2], p[3], p[4], p[5]],
  [`${n}E${side}`, `${names[2]}.${side}`, `${n}L${side}`, p[4], p[5], p[6], p[7]],
];
const human = (neck: number, hip: number, aw: number): T[] => [
  ['hips', 'Biodra', null, 0.5, hip, 0.5, hip - 0.08], ['chest', 'Tułów', 'hips', 0.5, hip - 0.06, 0.5, neck], ['head', 'Głowa', 'chest', 0.5, neck, 0.5, 0.04],
  ...(['L', 'P'] as const).flatMap((s): T[] => {
    const d = s === 'L' ? 1 : -1, X = (v: number) => 0.5 + v * d;
    return [
      ...limb('arm', ['Ramię', 'Przedramię', 'Dłoń'], 'chest', s, [X(aw * 0.6), neck + 0.05, X(aw), neck + 0.18, X(aw * 1.25), neck + 0.3, X(aw * 1.35), neck + 0.36]),
      ...limb('leg', ['Udo', 'Łydka', 'Stopa'], 'hips', s, [X(0.08), hip, X(0.09), hip + (0.95 - hip) * 0.5, X(0.09), 0.95, X(0.09) + 0.11, 0.97]),
    ];
  }),
];
export const TEMPLATES: Record<string, { label: string; bones: T[] }> = {
  humanoid: { label: 'Humanoid', bones: human(0.28, 0.56, 0.22) },
  chibi: { label: 'Chibi', bones: human(0.5, 0.74, 0.24) },
  quad: { label: 'Czworonóg', bones: [
    ['hips', 'Miednica', null, 0.28, 0.48, 0.42, 0.46], ['chest', 'Grzbiet', 'hips', 0.42, 0.46, 0.6, 0.4], ['head', 'Głowa', 'chest', 0.62, 0.36, 0.9, 0.34], ['tail', 'Ogon', 'hips', 0.2, 0.42, 0.02, 0.5],
    ...(['L', 'P'] as const).flatMap((s): T[] => {
      const f = s === 'L' ? 0.56 : 0.69, b = s === 'L' ? 0.18 : 0.31; // bliższe nogi stoją trochę z tyłu
      return [
        ...limb('arm', ['Przednia góra', 'Przednia dół', 'Przednia łapa'], 'chest', s, [f, 0.63, f, 0.78, f, 0.91, f + 0.07, 0.95]),
        ...limb('leg', ['Tylna góra', 'Tylna dół', 'Tylna łapa'], 'hips', s, [b, 0.63, b, 0.78, b, 0.91, b + 0.07, 0.95]),
      ];
    }),
  ] },
};
export function fromTemplate(key: string, b: { x: number; y: number; w: number; h: number }): { bones: Bone[]; controls: IKControl[] } {
  const ids: Record<string, string> = {}, quad = key === 'quad', r = (v: number) => Math.round(v * 2) / 2;
  const bones = TEMPLATES[key].bones.map(([role, name, parent, x, y, tx, ty]): Bone => {
    ids[role] = uid();
    return { id: ids[role], name: trName(name), role, parentId: parent ? ids[parent] : null, x: r(b.x + x * b.w), y: r(b.y + y * b.h), tx: r(b.x + tx * b.w), ty: r(b.y + ty * b.h), min: -180, max: 180 };
  });
  const controls = ['L', 'P'].flatMap((s): IKControl[] => [
    { id: uid(), name: trName(`${quad ? 'IK tylna' : 'IK noga'}.${s}`), boneId: ids[`legL${s}`], bend: 1, pinned: true },
    { id: uid(), name: trName(`${quad ? 'IK przednia' : 'IK ręka'}.${s}`), boneId: ids[`armL${s}`], bend: -1, pinned: quad },
  ]);
  return { bones, controls };
}
/** Lustrzana kopia gałęzi: L ↔ P względem pionowej osi. */
export function mirrorBranch(bones: Bone[], rootId: string, axis: number): Bone[] {
  const sub = ordered(bones).filter((b) => b.id === rootId || wouldCycle(bones, rootId, b.id)), ids: Record<string, string> = {};
  const right = tr('Plik') === 'Plik' && !bones.some((b) => /[.]R$/.test(b.name)) ? 'P' : 'R'; // prawa strona: P po polsku, R po angielsku
  const swap = (s: string) => (/[.]L$/.test(s) ? s.replace(/L$/, right) : /[.][PR]$/.test(s) ? s.replace(/.$/, 'L') : tr(`${s} (lustro)`));
  const swapRole = (s: string | null) => (s && /^(arm|leg).[LP]$/.test(s) ? s.slice(0, -1) + (s.endsWith('L') ? 'P' : 'L') : null);
  return sub.map((b) => {
    ids[b.id] = uid();
    return { ...b, id: ids[b.id], name: swap(b.name), role: swapRole(b.role), parentId: b.id === rootId ? b.parentId : ids[b.parentId!], x: 2 * axis - b.x, tx: 2 * axis - b.tx, min: -b.max, max: -b.min };
  });
}
export function nearestBone(bones: Bone[], x: number, y: number): Bone | null {
  let best: Bone | null = null, bd = Infinity;
  for (const b of bones) {
    const vx = b.tx - b.x, vy = b.ty - b.y, t = Math.max(0, Math.min(1, ((x - b.x) * vx + (y - b.y) * vy) / (vx * vx + vy * vy || 1))), d = Math.hypot(b.x + vx * t - x, b.y + vy * t - y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

/* ---- biblioteka ruchów: klucze powstają z ról kości, potem można je dowolnie zmieniać ---- */
type KeySpec = [frame: number, v: AnyPose, ease?: Ease];
type Keys = Record<string, KeySpec[]>;
const rz = (f: number, a: number, e?: Ease): KeySpec => [f, { rz: a }, e];
/** Postać patrzy w prawo: ujemny kąt to noga lub ręka do przodu. */
const gait = (n: number, leg: number, knee: number, arm: number, bob: number, lean: number, elbow: number): Keys => {
  const q = n / 4, o: Keys = {
    hips: [0, 1, 2, 3, 4].map((i): KeySpec => [i * q, { y: i % 2 ? -bob : bob * 0.4 }]),
    chest: [rz(0, lean), rz(2 * q, lean + 2), rz(n, lean)], head: [rz(0, -lean * 0.6), rz(2 * q, -lean * 0.6 - 2), rz(n, -lean * 0.6)], tail: [rz(0, -8), rz(2 * q, 8), rz(n, -8)],
  };
  for (const [s, d] of [['L', 1], ['P', -1]] as const) {
    o[`legU${s}`] = [rz(0, -leg * d), rz(2 * q, leg * d), rz(n, -leg * d)];
    o[`legL${s}`] = d > 0 ? [rz(0, 2), rz(q, 4), rz(2 * q, knee * 0.4), rz(3 * q, knee), rz(n, 2)] : [rz(0, knee * 0.4), rz(q, knee), rz(2 * q, 2), rz(3 * q, 4), rz(n, knee * 0.4)];
    o[`legE${s}`] = d > 0 ? [rz(0, -10), rz(q, 0), rz(2 * q, 15), rz(n, -10)] : [rz(0, 15), rz(2 * q, -10), rz(3 * q, 0), rz(n, 15)];
    o[`armU${s}`] = [rz(0, arm * d), rz(2 * q, -arm * d), rz(n, arm * d)];
    o[`armL${s}`] = [rz(0, -elbow), rz(2 * q, -elbow - 10), rz(n, -elbow)];
  }
  return o;
};
const jump: Keys = { hips: [[0, { y: 0 }], [3, { y: 5 }, 'out'], [8, { y: -12 }, 'in'], [13, { y: 4 }], [16, { y: 0 }]] };
for (const s of ['L', 'P']) {
  jump[`legU${s}`] = [rz(0, 0), rz(3, -42), rz(6, 8), rz(9, -25), rz(13, -36), rz(16, 0)];
  jump[`legL${s}`] = [rz(0, 0), rz(3, 80), rz(6, 5), rz(9, 50), rz(13, 68), rz(16, 0)];
  jump[`armU${s}`] = [rz(0, 0), rz(3, 40), rz(8, -110), rz(13, 10), rz(16, 0)];
}
export const PRESETS: Record<string, { label: string; length: number; fps: number; loop: boolean; keys: Keys }> = {
  idle: { label: 'Bezczynność', length: 16, fps: 8, loop: true, keys: { chest: [[0, { y: 0 }], [8, { y: 1 }], [16, { y: 0 }]], head: [rz(0, 0), rz(8, 3), rz(16, 0)], armUL: [rz(0, 2), rz(8, -4), rz(16, 2)], armUP: [rz(0, -2), rz(8, 4), rz(16, -2)], tail: [rz(0, 0), rz(8, 12), rz(16, 0)] } },
  walk: { label: 'Chód', length: 12, fps: 12, loop: true, keys: gait(12, 24, 38, 22, 1, 2, 12) },
  run: { label: 'Bieg', length: 8, fps: 14, loop: true, keys: gait(8, 42, 80, 45, 2, 12, 70) },
  jump: { label: 'Skok', length: 16, fps: 12, loop: false, keys: jump },
  attack: { label: 'Atak', length: 12, fps: 14, loop: false, keys: { chest: [rz(0, 0), rz(4, -12, 'in'), rz(6, 16, 'out'), rz(12, 0)], armUL: [rz(0, 0), rz(4, 70, 'in'), rz(6, -95, 'out'), rz(8, -90), rz(12, 0)], armLL: [rz(0, 0), rz(4, -90), rz(6, -5), rz(12, 0)], armUP: [rz(0, 0), rz(6, 35), rz(12, 0)], legUL: [rz(0, 0), rz(6, -26), rz(12, 0)], legLL: [rz(0, 0), rz(6, 22), rz(12, 0)], legUP: [rz(0, 0), rz(6, 22), rz(12, 0)] } },
  hit: { label: 'Trafienie', length: 10, fps: 14, loop: false, keys: { hips: [[0, { x: 0 }, 'out'], [3, { x: -4 }], [10, { x: 0 }]], chest: [rz(0, 0, 'out'), rz(3, -20), rz(10, 0)], head: [rz(0, 0, 'out'), rz(3, -16), rz(10, 0)], armUL: [rz(0, 0), rz(3, -45), rz(10, 0)], armUP: [rz(0, 0), rz(3, -30), rz(10, 0)] } },
  turn: { label: 'Obrót 3D', length: 16, fps: 12, loop: true, keys: { hips: [[0, { ry: 0 }, 'linear'], [16, { ry: 360 }, 'linear']] } },
  wave: { label: 'Machanie', length: 16, fps: 12, loop: true, keys: { armUL: [rz(0, -135), rz(16, -135)], armLL: [rz(0, -15), rz(4, -60), rz(8, -15), rz(12, -60), rz(16, -15)], head: [rz(0, 4), rz(8, -4), rz(16, 4)] } },
};
export function presetClip(key: string, ch: Character): Clip | null {
  const p = PRESETS[key], tracks: Record<string, Key[]> = {};
  for (const b of ch.bones) {
    const k = b.role ? p.keys[b.role] : undefined;
    if (k) tracks[b.id] = k.map(([frame, v, ease]) => ({ frame, v, ease: ease ?? 'inOut' }));
  }
  if (!Object.keys(tracks).length) return null;
  // ruch jest zapisany w FK, więc kontrolery IK są na czas klipu wyłączone
  for (const c of ch.controls) tracks[c.id] = [{ frame: 0, ease: 'linear', v: { mix: 0 } }];
  return { id: uid(), name: tr(p.label), category: key, length: p.length, fps: p.fps, loop: p.loop, tracks, overrides: {} };
}

/* ---- edycja kluczy ---- */
export const setKey = (keys: Key[] = [], frame: number, v: AnyPose, ease?: Ease): Key[] => {
  const old = keys.find((k) => k.frame === frame);
  return [...keys.filter((k) => k.frame !== frame), { frame, ease: ease ?? old?.ease ?? 'inOut', v: { ...old?.v, ...v } }].sort((a, b) => a.frame - b.frame);
};
export function retime(c: Clip, length: number): Clip {
  const f = length / c.length, tracks: Record<string, Key[]> = {};
  for (const id in c.tracks) {
    const m = new Map<number, Key>();
    for (const k of c.tracks[id]) m.set(Math.round(k.frame * f), { ...k, frame: Math.round(k.frame * f) });
    tracks[id] = [...m.values()].sort((a, b) => a.frame - b.frame);
  }
  return { ...c, length, tracks };
}
export function mirrorPose(pose: Pose, ch: Character): Pose {
  const o: Pose = {};
  for (const b of ch.bones) {
    const m = /^(.*)[.]([LPR])$/.exec(b.name), pair = m ? (m[2] === 'L' ? [`${m[1]}.P`, `${m[1]}.R`] : [`${m[1]}.L`]) : [], t = ch.bones.find((q) => pair.includes(q.name)) ?? b;
    if (pose[b.id]) o[t.id] = { ...pose[b.id] };
  }
  return o;
}
