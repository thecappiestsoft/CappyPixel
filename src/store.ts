import { create } from 'zustand';
import type { AnyPose, Camera, Character, Clip, Layer, Pixels, Pose, Project } from './core/types';
import { celKey, getCel, newProject, uid } from './core/project';
import { blank, clone, drawFloating, hash, hexToRgba, outline, quantize, type Floating } from './core/raster';
import { setLang, tr, type Lang } from './i18n/tr';
import { cutByBones } from './core/cut';
import { applyEffects } from './core/effects';
import { applyStyle, inspect, sourceColors, tidy, toColors } from './core/filters';
import { renderCharacter, type View } from './core/render3d';
import { mergePose, sampleClip, setKey } from './core/rig';

export type Tool = 'pencil' | 'eraser' | 'line' | 'rect' | 'ellipse' | 'fill' | 'picker' | 'marquee' | 'wand' | 'move' | 'hand';
export type RigTool = 'select' | 'bone' | 'segRect' | 'segLasso' | 'segBrush' | 'segErase' | 'depth';
export type Workspace = 'draw' | 'animate' | 'rig' | 'motion' | 'export';
export interface Field { key: string; label: string; type: 'number' | 'text' | 'select' | 'check'; value: string | number | boolean; min?: number; max?: number; options?: [string, string][]; hint?: string }
export interface Dialog { title: string; text?: string; fields?: Field[]; ok: string; danger?: boolean; submit: (v: Record<string, never>) => void }
export interface Lifted { f: Floating; base: Pixels }

export interface State {
  project: Project; docId: string; dirty: boolean; saved: 'ok' | 'saving' | 'error';
  past: { label: string; project: Project }[]; future: { label: string; project: Project }[];
  workspace: Workspace; theme: 'dark' | 'light'; lang: Lang;
  tool: Tool; color: string; color2: string; alpha: number; brush: number;
  filled: boolean; pixelPerfect: boolean; dither: boolean; symX: boolean; symY: boolean; tolerance: number; contiguous: boolean;
  layerId: string; frameId: string; selection: Uint8Array | null; lifted: Lifted | null;
  view: { zoom: number; x: number; y: number } | null; cursor: [number, number] | null;
  grid: boolean; showFx: boolean; bg: 'checker' | 'solid'; bgColor: string;
  onion: { on: boolean; prev: number; next: number; opacity: number };
  playing: '2d' | 'rig' | null;
  rigTool: RigTool; rigBrush: number; depthValue: number; segId: string | null; rigSel: string | null; showSegments: boolean;
  clipId: string | null; time: number; pose: Pose; autoKey: boolean; overlay: boolean; dragMode: 'pose' | 'orbit'; free: { on: boolean; yaw: number; pitch: number };
  keySel: { id: string; frame: number } | null; poseClip: Pose | null;
  edit: { clipId: string; frame: number } | null;
  exportSource: '2d' | 'clips'; exportClips: string[] | null;
  dialog: Dialog | null; palette: boolean; shortcuts: boolean;
  /** Przewodnik: wybrana ścieżka i krok. start = ekran startowy. */
  guide: 'character' | 'frames' | null; guideStep: number; start: boolean; moreTools: boolean;
  /** Skróty zmienione przez użytkownika: id polecenia → kombinacja, pusty tekst = brak skrótu. */
  keymap: Record<string, string>; toasts: { id: string; text: string; kind: 'ok' | 'error' }[];
}

const pref = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(`kapixel.${k}`); return v === null ? d : (JSON.parse(v) as T); } catch { return d; } };
export const savePref = (k: string, v: unknown) => { try { localStorage.setItem(`kapixel.${k}`, JSON.stringify(v)); } catch { /* prywatne okno */ } };
export const loadPref = pref;
const startLang = pref<Lang>('lang', typeof navigator !== 'undefined' && !/^pl/i.test(navigator.language) ? 'en' : 'pl');
setLang(startLang);
const first = newProject(tr('Bez nazwy'), 32, 32);
export function switchLang(lang: Lang) { setLang(lang); savePref('lang', lang); document.documentElement.lang = lang; set({ lang }); }

export const useStore = create<State>()(() => ({
  project: first, docId: uid(), dirty: false, saved: 'ok', past: [], future: [], workspace: 'draw', theme: pref<'dark' | 'light'>('theme', 'dark'), lang: startLang,
  tool: 'pencil', color: '#2fa88c', color2: '#ffffff', alpha: 255, brush: 1, filled: false, pixelPerfect: true, dither: false, symX: false, symY: false, tolerance: 0, contiguous: true,
  layerId: first.layers[0].id, frameId: first.frames[0].id, selection: null, lifted: null, view: null, cursor: null, grid: true, showFx: true, bg: 'checker', bgColor: '#3a3f4b',
  onion: { on: false, prev: 1, next: 1, opacity: 0.35 }, playing: null,
  rigTool: 'select', rigBrush: 2, depthValue: 2, segId: null, rigSel: null, showSegments: true,
  clipId: null, time: 0, pose: {}, autoKey: true, overlay: true, dragMode: 'pose', free: { on: false, yaw: 30, pitch: 12 }, keySel: null, poseClip: null,
  edit: null, exportSource: '2d', exportClips: null, dialog: null, palette: false, shortcuts: false, guide: null, guideStep: 0, start: !pref('hint', 0), moreTools: false, keymap: pref<Record<string, string>>('keymap', {}), toasts: [],
}));
export const get = useStore.getState;
export const set = useStore.setState;

export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  const id = uid();
  set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'error' ? 7000 : 3200);
}

/** Po cofnięciu lub usunięciu wskaźniki mogą prowadzić donikąd, więc je naprawiamy. */
function fix(p: Project, s: State): Partial<State> {
  const clip = p.character.clips.find((c) => c.id === s.clipId);
  const ids = new Set([...p.character.bones, ...p.character.controls].map((b) => b.id));
  return {
    layerId: p.layers.some((l) => l.id === s.layerId) ? s.layerId : p.layers[p.layers.length - 1].id,
    frameId: p.frames.some((f) => f.id === s.frameId) ? s.frameId : p.frames[Math.min(p.frames.length - 1, Math.max(0, s.project.frames.findIndex((f) => f.id === s.frameId) - 1))].id,
    segId: p.character.segments.some((x) => x.id === s.segId) ? s.segId : null,
    rigSel: s.rigSel && ids.has(s.rigSel) ? s.rigSel : null,
    clipId: clip?.id ?? p.character.clips[0]?.id ?? null, time: clip ? Math.min(s.time, clip.length - 1) : 0,
    edit: s.edit && p.character.clips.find((c) => c.id === s.edit!.clipId)?.overrides[s.edit.frame] ? s.edit : null,
    selection: s.selection && p.width === s.project.width && p.height === s.project.height ? s.selection : null,
  };
}
let lastKey = '', lastAt = 0;
/** Jedyna droga zmiany projektu. Seria zmian z tym samym kluczem staje się jednym krokiem historii. */
export function commit(label: string, fn: (p: Project) => Project, coalesce = '') {
  const s = get(), p = fn(s.project);
  if (p === s.project) return;
  const now = Date.now(), join = coalesce !== '' && coalesce === lastKey && now - lastAt < 900 && s.past.length > 0;
  lastKey = coalesce; lastAt = now;
  set({ project: p, past: join ? s.past : [...s.past.slice(-119), { label, project: s.project }], future: [], dirty: true, ...fix(p, s) });
}
export const setChar = (label: string, fn: (c: Character) => Character, key = '') => commit(label, (p) => ({ ...p, character: fn(p.character) }), key);
export const setClip = (label: string, fn: (c: Clip) => Clip, key = '') => setChar(label, (c) => ({ ...c, clips: c.clips.map((x) => (x.id === get().clipId ? fn(x) : x)) }), key);
export const setCamera = (v: Partial<Camera>) => commit('Kamera', (p) => ({ ...p, camera: { ...p.camera, ...v } }), 'camera');
export const patchLayer = (id: string, v: Partial<Layer>, label = 'Warstwa') => commit(label, (p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? { ...l, ...v } : l)) }), `layer${id}${Object.keys(v)}`);

export function undo() {
  const s = get();
  if (s.lifted) { set({ lifted: null }); return; }
  const last = s.past[s.past.length - 1];
  if (!last) return;
  lastKey = '';
  set({ project: last.project, past: s.past.slice(0, -1), future: [{ label: last.label, project: s.project }, ...s.future], dirty: true, ...fix(last.project, s), ...(last.label === 'Przekształcenie' ? { selection: null } : {}) });
}
export function redo() {
  const s = get(), n = s.future[0];
  if (!n) return;
  lastKey = '';
  set({ project: n.project, past: [...s.past, { label: n.label, project: s.project }], future: s.future.slice(1), dirty: true, lifted: null, ...fix(n.project, s) });
}
export function jumpHistory(i: number) { while (get().past.length > i && !get().lifted) undo(); while (get().past.length < i && get().future.length) redo(); }

export function openProject(p: Project, dirty = false) {
  // części wycinane automatycznie liczymy od nowa, żeby starsze projekty korzystały z poprawek podziału
  if (p.character.auto && p.character.source) p = { ...p, character: { ...p.character, segments: cutByBones(p.character, p.character.source.w, p.character.source.h) } };
  lastKey = '';
  set((s) => ({ project: p, docId: uid(), past: [], future: [], dirty, lifted: null, selection: null, view: null, edit: null, playing: null, pose: {}, time: 0, keySel: null, exportClips: null,
    layerId: p.layers[p.layers.length - 1].id, frameId: p.frames[0].id, segId: null, rigSel: null, clipId: p.character.clips[0]?.id ?? null, free: { ...s.free, on: false } }));
}

/* ---- cel rysowania: zwykła warstwa albo poprawka klatki klipu ---- */
export interface Target { w: number; h: number; pixels: Pixels; blocked: string | null; write: (label: string, px: Pixels) => void }
export function target(s: State = get()): Target {
  const p = s.project;
  if (s.edit) {
    const { clipId, frame } = s.edit, o = p.character.clips.find((c) => c.id === clipId)?.overrides[frame];
    if (o) return { w: o.w, h: o.h, pixels: o.pixels, blocked: null, write: (label, px) => setChar(label, (c) => ({ ...c, clips: c.clips.map((x) => (x.id === clipId ? { ...x, overrides: { ...x.overrides, [frame]: { ...x.overrides[frame], pixels: px } } } : x)) })) };
  }
  const l = p.layers.find((x) => x.id === s.layerId)!, g = p.groups.find((x) => x.id === l.groupId);
  return { w: p.width, h: p.height, pixels: getCel(p, l.id, s.frameId), blocked: l.locked ? `Warstwa „${l.name}” jest zablokowana.` : !l.visible || g?.visible === false ? `Warstwa „${l.name}” jest ukryta.` : null,
    write: (label, px) => commit(label, (q) => ({ ...q, cels: { ...q.cels, [celKey(l.id, s.frameId)]: px } })) };
}
export const liftedPixels = (l: Lifted, w: number, h: number) => { const o = clone(l.base); drawFloating(o, w, h, l.f); return o; };
/** Zatwierdza przekształcane zaznaczenie i przenosi ramkę zaznaczenia na nowe miejsce. */
export function settle() {
  const s = get();
  if (!s.lifted) return;
  const t = target(s), px = liftedPixels(s.lifted, t.w, t.h), only = blank(t.w, t.h), had = !!s.selection;
  drawFloating(only, t.w, t.h, s.lifted.f);
  set({ lifted: null });
  if (hash(px) !== hash(t.pixels)) t.write('Przekształcenie', px);
  if (had) { const m = new Uint8Array(t.w * t.h); for (let i = 0; i < m.length; i++) m[i] = only[i * 4 + 3] ? 1 : 0; set({ selection: m }); }
}
export const setTool = (tool: Tool) => { settle(); set({ tool }); };
export const selectLayer = (layerId: string) => { settle(); set({ layerId }); };
export const selectFrame = (frameId: string) => { settle(); set({ frameId }); };

/* ---- szkielet ---- */
export const currentClip = (s: State = get()) => s.project.character.clips.find((c) => c.id === s.clipId) ?? null;
export const currentPose = (s: State = get()): Pose => mergePose(sampleClip(currentClip(s), s.time), s.pose);
export const srcSize = (p: Project): [number, number] => [p.character.source?.w ?? p.width, p.character.source?.h ?? p.height];
export function renderPose(p: Project, pose: Pose, view: View = p.camera): Pixels {
  const c = p.camera, [w, h] = srcSize(p);
  const W = view.outW, H = view.outH, pal = p.palette.colors.map(hexToRgba), fx = p.effects.filter((e) => e.on && e.target === 'character'), depth = new Float32Array(W * H);
  let px = renderCharacter(p.character, pose, w, h, view, { snapDeg: c.snapDeg, shade: c.shade, depth, clean: c.clean, joints: c.joints });
  // światło przed konturem, żeby kontur zachował swój kolor; reszta po nim, żeby obejmowała całą sylwetkę
  px = applyEffects(px, W, H, fx.filter((e) => e.type === 'light'), pal, depth);
  if (c.ownColors) px = toColors(px, sourceColors(p.character, w, h));
  if (c.tidy) px = tidy(px, W, H, inspect(p.character, w, h).lonely);
  if (c.outline) px = outline(px, W, H, hexToRgba(c.outlineColor));
  px = applyEffects(px, W, H, fx.filter((e) => e.type !== 'light'), pal);
  px = applyStyle(px, c.style, p.character, w, h);
  return p.palette.locked ? quantize(px, W, pal, false) : px;
}
const frames = new WeakMap<Clip['tracks'], { deps: unknown[]; list: Map<number, Pixels> }>();
/** Klatka klipu. Gotowe klatki są zapamiętywane, więc odtwarzanie nie liczy ich od nowa. */
export function renderClip(p: Project, clip: Clip, frame: number): Pixels {
  const c = p.character, deps = [c.segments, c.bones, c.controls, p.camera, p.effects, p.palette];
  let e = frames.get(clip.tracks);
  if (!e || e.deps.some((d, i) => d !== deps[i])) frames.set(clip.tracks, (e = { deps, list: new Map() }));
  let px = e.list.get(frame);
  if (!px) e.list.set(frame, (px = renderPose(p, sampleClip(clip, frame))));
  return px;
}
/** Zmienia pozę: z automatycznymi kluczami zapisuje w klipie, bez nich tylko podgląda. */
export function applyPose(changes: Record<string, AnyPose>, label = 'Poza') {
  const s = get();
  if (s.autoKey && currentClip(s)) setClip(label, (c) => { const tracks = { ...c.tracks }; for (const id in changes) tracks[id] = setKey(tracks[id], s.time, { ...s.pose[id], ...changes[id] }); return { ...c, tracks }; }, `pose${Object.keys(changes)}${s.time}`);
  else set({ pose: mergePose(s.pose, changes) });
}
export const setTime = (time: number) => set({ time, pose: {} });
