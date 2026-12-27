import type { Character, Pixels, Project } from './core/types';
import { celKey, composite, deserialize, getCel, newCamera, newClip, newFrame, newLayer, newProject, newSegment, roundDepth, serialize, uid } from './core/project';
import { parsePoints } from './core/points';
import * as R from './core/raster';
import { fromTemplate, mergePose, mirrorPose, nearestBone, presetClip, retime, setKey, TEMPLATES } from './core/rig';
import { tr } from './i18n/tr';
import { parsePalette } from './core/export';
import { cutByBones, linkedPixels, refreshSource } from './core/cut';
import { capybaraProject, kapiDrawing } from './core/capybaras';
import { sampleProject } from './core/sample';
import { commit, currentClip, currentPose, get, openProject, redo, renderClip, selectFrame, set, setChar, setClip, setTime, setTool, savePref, settle, srcSize, switchLang, target, toast, undo, type Field, type Tool, type Workspace } from './store';

/* ---- pliki ---- */
export const safeName = (s: string) => s.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'kapixel';
export function download(name: string, data: BlobPart, type = 'application/octet-stream') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => res(i.files?.[0] ?? null); i.oncancel = () => res(null); i.click(); });
}
interface Handle { name: string; getFile(): Promise<File>; createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }> }
interface Pickers { showSaveFilePicker?: (o: object) => Promise<Handle>; showOpenFilePicker?: (o: object) => Promise<Handle[]> }
const fs = window as unknown as Pickers, TYPES = [{ description: 'Projekt CappyPixel', accept: { 'application/x-kapixel': ['.cappypixel', '.kapixel'] } }];
let handle: Handle | null = null;
const aborted = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
const fail = (what: string) => (e: unknown) => { if (!aborted(e)) toast(`${what}: ${e instanceof Error ? e.message : String(e)}`, 'error'); };

export async function save(as = false) {
  settle();
  const p = get().project, data = await serialize(p);
  if (fs.showSaveFilePicker) {
    if (!handle || as) handle = await fs.showSaveFilePicker({ suggestedName: `${safeName(p.name)}.cappypixel`, types: TYPES });
    const w = await handle.createWritable(); await w.write(data); await w.close();
    toast(`Zapisano ${handle.name}`);
  } else { download(`${safeName(p.name)}.cappypixel`, data); toast('Projekt pobrano jako plik.'); }
  if (get().project === p) set({ dirty: false });
}
export async function openFile(f: File, h: Handle | null = null) {
  if (/\.(?:cappypixel|kapixel)$/i.test(f.name)) { openProject(await deserialize(new Uint8Array(await f.arrayBuffer()))); handle = h; go('draw'); toast(`Otwarto ${f.name}`); }
  else if (/\.(hex|gpl|pal)$/i.test(f.name)) await loadPalette(f);
  else if (f.type.startsWith('image/')) await importImage(f, 'project');
  else throw new Error('Nieobsługiwany typ pliku.');
}
async function open() {
  if (fs.showOpenFilePicker) { const [h] = await fs.showOpenFilePicker({ types: TYPES }); await openFile(await h.getFile(), h); }
  else { const f = await pickFile('.cappypixel,.kapixel'); if (f) await openFile(f); }
}
/** Nowy projekt zastępuje bieżący, więc niezapisane zmiany wymagają potwierdzenia. */
const guard = (next: () => void) => {
  if (!get().dirty) return next();
  set({ dialog: { title: 'Porzucić niezapisane zmiany?', text: `Projekt „${get().project.name}” ma zmiany, których nie ma w pliku.`, ok: 'Porzuć zmiany', danger: true, submit: next } });
};
async function readImage(f: File): Promise<{ w: number; h: number; pixels: Pixels }> {
  const b = await createImageBitmap(f, { colorSpaceConversion: 'none' });
  if (b.width > 1024 || b.height > 1024) throw new Error(`Obraz ma ${b.width}×${b.height} px, a limit to 1024×1024.`);
  const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d')!; x.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, pixels: x.getImageData(0, 0, b.width, b.height).data as Pixels };
}
async function importImage(f: File, as: 'project' | 'layer' | 'reference') {
  const i = await readImage(f), name = f.name.replace(/\.\w+$/, '');
  if (as === 'project') return guard(() => { const p = newProject(name, i.w, i.h); p.layers[0].name = name; p.cels[celKey(p.layers[0].id, p.frames[0].id)] = i.pixels; openProject(p, true); handle = null; });
  const s = get(), p = s.project, l = { ...newLayer(name), reference: as === 'reference', opacity: as === 'reference' ? 0.5 : 1, locked: as === 'reference' };
  let px = i.pixels, w = i.w, h = i.h;
  if (as === 'reference' && (w > p.width || h > p.height)) { const k = Math.min(p.width / w, p.height / h), nw = Math.max(1, Math.round(w * k)), nh = Math.max(1, Math.round(h * k)); px = R.scaleNearest(px, w, h, nw, nh); w = nw; h = nh; }
  const placed = R.place(px, w, h, p.width, p.height, Math.floor((p.width - w) / 2), Math.floor((p.height - h) / 2));
  commit('Import obrazu', (q) => { const cels = { ...q.cels }; for (const fr of as === 'reference' ? q.frames : q.frames.filter((x) => x.id === s.frameId)) cels[celKey(l.id, fr.id)] = placed; return { ...q, cels, layers: as === 'reference' ? [l, ...q.layers] : [...q.layers, l] }; });
  if (as === 'layer') { set({ layerId: l.id }); if (i.w > p.width || i.h > p.height) toast('Obraz jest większy od płótna, więc został przycięty.', 'error'); }
}
export async function loadPalette(f: File) { const colors = parsePalette(await f.text()); commit('Import palety', (p) => ({ ...p, palette: { ...p.palette, name: f.name.replace(/\.\w+$/, ''), colors } })); toast(`Wczytano kolory: ${colors.length}`); }

/* ---- okna dialogowe ---- */
const num = (key: string, label: string, value: number, min = 1, max = 1024): Field => ({ key, label, type: 'number', value, min, max });
const SIZES = [8, 16, 32, 64, 128, 256];
type Vals = { shape: string; points: string; w: number; h: number; size: string; name: string; keep: boolean; mode: string; n: number; dither: boolean; tpl: string };
const ask = (title: string, ok: string, fields: Field[], submit: (v: Vals) => void, text?: string) => set({ dialog: { title, ok, fields, text, submit: submit as never } });
const newDialog = () => ask('Nowy projekt', 'Utwórz', [
  { key: 'name', label: 'Nazwa', type: 'text', value: tr('Bez nazwy') },
  { key: 'size', label: 'Rozmiar płótna', type: 'select', value: '32', options: [...SIZES.map((n): [string, string] => [String(n), `${n} × ${n}`]), ['', 'Własny']] },
  num('w', 'Własna szerokość', 48), num('h', 'Własna wysokość', 48),
], (v) => guard(() => { openProject(newProject(v.name || tr('Bez nazwy'), +v.size || v.w, +v.size || v.h)); handle = null; go('draw'); }));

/* ---- obraz ---- */
function mapCels(p: Project, w: number, h: number, fn: (px: Pixels) => Pixels): Project { const cels: Project['cels'] = {}; for (const k in p.cels) cels[k] = fn(p.cels[k]); return { ...p, width: w, height: h, cels }; }
const resizeDialog = () => { const p = get().project; ask('Skaluj obraz', 'Skaluj', [num('w', 'Szerokość', p.width), num('h', 'Wysokość', p.height), { key: 'keep', label: 'Zachowaj proporcje (według szerokości)', type: 'check', value: true }], (v) => { const h = v.keep ? Math.max(1, Math.round((v.w * p.height) / p.width)) : v.h; commit('Skalowanie obrazu', (q) => mapCels(q, v.w, h, (c) => R.scaleNearest(c, q.width, q.height, v.w, h))); set({ view: null }); }, 'Skalowanie metodą najbliższego sąsiada, bez rozmycia.'); };
const canvasDialog = () => { const p = get().project; ask('Rozmiar płótna', 'Zmień', [num('w', 'Szerokość', p.width), num('h', 'Wysokość', p.height), { key: 'mode', label: 'Położenie obrazu', type: 'select', value: 'c', options: [['c', 'Środek'], ['b', 'Dół, środek'], ['tl', 'Lewy górny róg']] }], (v) => {
  const ox = v.mode === 'tl' ? 0 : Math.floor((v.w - p.width) / 2), oy = v.mode === 'tl' ? 0 : v.mode === 'b' ? v.h - p.height : Math.floor((v.h - p.height) / 2);
  commit('Rozmiar płótna', (q) => mapCels(q, v.w, v.h, (c) => R.place(c, q.width, q.height, v.w, v.h, ox, oy))); set({ view: null });
}); };
function cropTo(b: { x: number; y: number; w: number; h: number } | null, empty: string) { if (!b) return toast(empty, 'error'); commit('Kadrowanie', (q) => mapCels(q, b.w, b.h, (c) => R.place(c, q.width, q.height, b.w, b.h, -b.x, -b.y))); set({ view: null, selection: null }); }
const maskPixels = (m: Uint8Array) => { const o = R.blank(m.length, 1); for (let i = 0; i < m.length; i++) o[i * 4 + 3] = m[i] * 255; return o; };
function cropContent() { const p = get().project, all = R.blank(p.width, p.height); for (const k in p.cels) R.blendOver(all, p.cels[k]); cropTo(R.bounds(all, p.width, p.height), 'Płótno jest puste.'); }
/** Operacja na bieżącej warstwie, ograniczona do zaznaczenia, jeśli jest. */
export function editPixels(label: string, fn: (px: Pixels, w: number, h: number) => Pixels, masked = true) {
  settle();
  const s = get(), t = target(s);
  if (t.blocked) return toast(t.blocked, 'error');
  const o = fn(t.pixels, t.w, t.h);
  if (masked && s.selection) { const m = R.clone(t.pixels); for (let i = 0; i < s.selection.length; i++) if (s.selection[i]) m.set(o.subarray(i * 4, i * 4 + 4), i * 4); return t.write(label, m); }
  t.write(label, o);
}
export function lift(): boolean {
  const s = get(), t = target(s);
  if (s.lifted) return true;
  if (t.blocked) { toast(t.blocked, 'error'); return false; }
  const only = R.clone(t.pixels), base = R.clone(t.pixels);
  for (let i = 0; i < t.w * t.h; i++) (!s.selection || s.selection[i] ? base : only).fill(0, i * 4, i * 4 + 4);
  const b = R.bounds(only, t.w, t.h);
  if (!b) { toast('Tu nie ma pikseli do przesunięcia.', 'error'); return false; }
  set({ lifted: { base, f: { pixels: R.place(only, t.w, t.h, b.w, b.h, -b.x, -b.y), w: b.w, h: b.h, cx: b.x + b.w / 2, cy: b.y + b.h / 2, sw: b.w, sh: b.h, angle: 0 } } });
  return true;
}
const flipSel = (horizontal: boolean) => { if (!lift()) return; const l = get().lifted!; set({ tool: 'move', lifted: { ...l, f: { ...l.f, pixels: R.flip(l.f.pixels, l.f.w, l.f.h, horizontal) } } }); settle(); };
let clipboard: { pixels: Pixels; w: number; h: number; x: number; y: number } | null = null;
function copy(cut = false) {
  settle();
  const s = get(), t = target(s), o = R.clone(t.pixels);
  if (s.selection) for (let i = 0; i < s.selection.length; i++) if (!s.selection[i]) o.fill(0, i * 4, i * 4 + 4);
  const b = R.bounds(o, t.w, t.h);
  if (!b) return toast('Nie ma czego skopiować.', 'error');
  clipboard = { pixels: R.place(o, t.w, t.h, b.w, b.h, -b.x, -b.y), ...b };
  if (cut) editPixels('Wytnij', (_, w, h) => R.blank(w, h));
}
function paste() { if (!clipboard) return toast('Schowek jest pusty.', 'error'); settle(); const t = target(), c = clipboard; if (t.blocked) return toast(t.blocked, 'error'); set({ tool: 'move', selection: new Uint8Array(t.w * t.h), lifted: { base: R.clone(t.pixels), f: { pixels: c.pixels, w: c.w, h: c.h, cx: Math.min(c.x, Math.max(0, t.w - c.w)) + c.w / 2, cy: Math.min(c.y, Math.max(0, t.h - c.h)) + c.h / 2, sw: c.w, sh: c.h, angle: 0 } } }); }

/* ---- warstwy i klatki ---- */
export function addLayer() { settle(); const l = newLayer(tr(`Warstwa ${get().project.layers.length + 1}`)), at = get().layerId; commit('Nowa warstwa', (p) => { const i = p.layers.findIndex((x) => x.id === at), a = [...p.layers]; a.splice(i + 1, 0, { ...l, groupId: p.layers[i].groupId }); return { ...p, layers: a }; }); set({ layerId: l.id }); }
export function duplicateLayer() { settle(); const s = get(), id = uid(); commit('Duplikat warstwy', (p) => { const i = p.layers.findIndex((x) => x.id === s.layerId), a = [...p.layers], cels = { ...p.cels }; a.splice(i + 1, 0, { ...a[i], id, name: `${a[i].name} kopia` }); for (const f of p.frames) { const c = p.cels[celKey(s.layerId, f.id)]; if (c) cels[celKey(id, f.id)] = c; } return { ...p, layers: a, cels }; }); set({ layerId: id }); }
export function removeLayer() { settle(); const s = get(); if (s.project.layers.length < 2) return toast('Projekt musi mieć co najmniej jedną warstwę.', 'error'); commit('Usunięcie warstwy', (p) => ({ ...p, layers: p.layers.filter((l) => l.id !== s.layerId), cels: Object.fromEntries(Object.entries(p.cels).filter(([k]) => !k.startsWith(`${s.layerId}:`))) })); }
export function moveLayer(id: string, to: number) { commit('Kolejność warstw', (p) => { const i = p.layers.findIndex((l) => l.id === id), a = [...p.layers], [l] = a.splice(i, 1); if (to < 0 || to > a.length || to === i) return p; a.splice(to, 0, l); return { ...p, layers: a }; }); }
export function mergeDown() { settle(); const s = get(), i = s.project.layers.findIndex((l) => l.id === s.layerId); if (i < 1) return toast('Pod tą warstwą nie ma innej.', 'error'); const lo = s.project.layers[i - 1], up = s.project.layers[i]; if (lo.locked || up.locked) return toast('Jedna z warstw jest zablokowana.', 'error'); commit('Scalenie warstw', (p) => { const cels = { ...p.cels }; for (const f of p.frames) { const o = R.blank(p.width, p.height); R.blendOver(o, getCel(p, lo.id, f.id), lo.opacity); R.blendOver(o, getCel(p, up.id, f.id), up.opacity); cels[celKey(lo.id, f.id)] = o; delete cels[celKey(up.id, f.id)]; } return { ...p, cels, layers: p.layers.filter((l) => l.id !== up.id).map((l) => (l.id === lo.id ? { ...l, opacity: 1 } : l)) }; }); set({ layerId: lo.id }); }
export function addGroup() { const s = get(), g = { id: uid(), name: tr(`Grupa ${s.project.groups.length + 1}`), visible: true, collapsed: false }; commit('Nowa grupa', (p) => ({ ...p, groups: [...p.groups, g], layers: p.layers.map((l) => (l.id === s.layerId ? { ...l, groupId: g.id } : l)) })); }
export function addFrame(dup: boolean) { settle(); const s = get(), f = newFrame(s.project.frames.find((x) => x.id === s.frameId)!.duration); commit(dup ? 'Duplikat klatki' : 'Nowa klatka', (p) => { const i = p.frames.findIndex((x) => x.id === s.frameId), a = [...p.frames], cels = { ...p.cels }; a.splice(i + 1, 0, f); for (const l of p.layers) { const c = p.cels[celKey(l.id, s.frameId)]; if (c && (dup || l.reference)) cels[celKey(l.id, f.id)] = c; } return { ...p, frames: a, cels, range: null }; }); set({ frameId: f.id }); }
export function removeFrame() { settle(); const s = get(); if (s.project.frames.length < 2) return toast('Animacja musi mieć co najmniej jedną klatkę.', 'error'); commit('Usunięcie klatki', (p) => ({ ...p, range: null, frames: p.frames.filter((f) => f.id !== s.frameId), cels: Object.fromEntries(Object.entries(p.cels).filter(([k]) => !k.endsWith(`:${s.frameId}`))) })); }
export function moveFrame(id: string, d: number) { commit('Przesunięcie klatki', (p) => { const i = p.frames.findIndex((f) => f.id === id), a = [...p.frames], [f] = a.splice(i, 1); if (i + d < 0 || i + d > a.length) return p; a.splice(i + d, 0, f); return { ...p, frames: a }; }); }
export function stepFrame(d: number) { const s = get(); if (s.workspace === 'motion') { const c = currentClip(s); if (c) setTime((s.time + d + c.length) % c.length); return; } const a = s.project.frames, i = a.findIndex((f) => f.id === s.frameId); selectFrame(a[(i + d + a.length) % a.length].id); }

/* ---- postać ---- */
/** Rysunek z edytora jako źródło postaci, bez warstw-szkiców i efektów. */
function currentDrawing() {
  settle();
  const s = get(), p = s.project, pixels = composite(p, s.frameId);
  if (!R.bounds(pixels, p.width, p.height)) { toast('Płótno jest puste. Najpierw narysuj postać.', 'error'); return null; }
  return { source: { w: p.width, h: p.height, pixels }, link: { frameId: s.frameId, layerIds: p.layers.filter((l) => !l.reference && l.visible).map((l) => l.id) } };
}
const confirmReplace = (when: boolean, title: string, text: string, ok: string, submit: () => void) => { if (when) set({ dialog: { title, text, ok, danger: true, submit } }); else submit(); };
/** Cała droga od rysunku do postaci jednym poleceniem: źródło, kości i podział na części. */
export function makeCharacter(key: string) {
  const d = currentDrawing();
  if (!d) return;
  confirmReplace(get().project.character.bones.length > 0, 'Zastąpić postać?', 'Obecny szkielet, części i klipy zostaną zastąpione. Możesz to cofnąć.', 'Zastąp postać', () => {
    const { w, h, pixels } = d.source;
    commit('Nowa postać', (p) => { const ch: Character = { ...d, ...fromTemplate(key, R.bounds(pixels, w, h)!), segments: [], clips: [], auto: true }; return { ...p, character: { ...ch, segments: cutByBones(ch, w, h) }, camera: newCamera(Math.ceil(w * 1.25), Math.ceil(h * 1.25)) }; });
    set({ rigTool: 'select', segId: null, rigSel: null, guideStep: 2 }); go('rig');
  });
}
export function grabSource() {
  const d = currentDrawing();
  if (!d) return;
  const c = get().project.character, resized = !!c.source && (c.source.w !== d.source.w || c.source.h !== d.source.h);
  confirmReplace(resized && c.bones.length > 0, 'Zastąpić postać?', 'Płótno ma inny rozmiar niż obecna postać, więc segmenty, szkielet i klipy zostaną usunięte.', 'Zastąp postać', () => {
    commit('Sprite źródłowy', (p) => c.source && !resized ? { ...p, character: { ...refreshSource(p.character, d.source.pixels, d.source.w, d.source.h), link: d.link } } : { ...p, character: { ...d, segments: [], bones: [], controls: [], clips: [], auto: false }, camera: newCamera(Math.ceil(p.width * 1.25), Math.ceil(p.height * 1.25)) });
    toast('Sprite z edytora jest teraz źródłem postaci. Rysunek w edytorze pozostaje bez zmian.');
  });
}
export function refreshCharacter() {
  const px = linkedPixels(get().project), [w, h] = srcSize(get().project);
  if (!px) return;
  setChar('Aktualizacja postaci', (c) => refreshSource(c, px, w, h));
  toast('Postać ma już nowy wygląd. Szkielet i ruchy zostały bez zmian.');
}
/** Po zmianie kości wycina części od nowa, o ile użytkownik nie poprawiał ich ręcznie. */
export const recut = (c: Character): Character => { const [w, h] = srcSize(get().project); return c.auto && c.source ? { ...c, segments: cutByBones(c, w, h) } : c; };
/** Wstawia klip jako nową warstwę animacji 2D, w tym samym miejscu, w którym stoi rysunek. */
export function insertClip() {
  settle();
  const s = get(), c = currentClip(s);
  if (!c) return toast('Najpierw dodaj klip.', 'error');
  const l = newLayer(c.name), link = s.project.character.link, ms = Math.round(1000 / c.fps);
  commit('Klip w animacji 2D', (p) => {
    const one = p.frames.length === 1, cels = { ...p.cels }, frames = one ? Array.from({ length: c.length }, (_, i) => (i ? newFrame(ms) : { ...p.frames[0], duration: ms })) : p.frames;
    if (one) for (const q of p.layers) { const px = p.cels[celKey(q.id, p.frames[0].id)]; if (px) for (const f of frames) cels[celKey(q.id, f.id)] = px; }
    frames.forEach((f, i) => { const q = clipShot(p, c.id, i % c.length); cels[celKey(l.id, f.id)] = R.place(q.pixels, q.w, q.h, p.width, p.height, Math.floor((p.width - q.w) / 2), Math.floor((p.height - q.h) / 2)); });
    return { ...p, frames, cels, range: one ? null : p.range, layers: [...p.layers.map((q) => (link?.layerIds.includes(q.id) ? { ...q, visible: false } : q)), l] };
  });
  set({ layerId: l.id }); go('animate'); set({ playing: '2d' });
  toast(link ? 'Klip jest na nowej warstwie. Warstwy z rysunkiem postaci ukryłem, żeby się nie nakładały.' : 'Klip jest na nowej warstwie.');
}
const needSource = () => { if (get().project.character.source) return true; toast('Najpierw pobierz sprite z edytora.', 'error'); return false; };
export function segmentsFromLayers() {
  settle();
  const s = get(), p = s.project, src = p.character.source;
  if (!needSource()) return;
  if (src!.w !== p.width || src!.h !== p.height) return toast('Rozmiar płótna różni się od źródła postaci. Pobierz sprite ponownie.', 'error');
  const made = p.layers.filter((l) => !l.reference && l.visible && R.bounds(getCel(p, l.id, s.frameId), p.width, p.height)).map((l, i) => { const px = R.clone(getCel(p, l.id, s.frameId)), b = R.bounds(px, p.width, p.height)!; return { ...newSegment(l.name, p.width, p.height, px), z: i, boneId: p.character.bones.find((q) => q.name === l.name)?.id ?? nearestBone(p.character.bones, b.x + b.w / 2, b.y + b.h / 2)?.id ?? null }; });
  setChar('Segmenty z warstw', (c) => ({ ...c, auto: false, segments: [...c.segments, ...made] })); toast(`Nowe segmenty: ${made.length}`);
}
/** Pomocniczy podział: każdy piksel trafia do najbliższej kości, z zakładką przy stawach. */
export function segmentsFromBones() {
  const c = get().project.character;
  if (!needSource()) return;
  if (!c.bones.length) return toast('Najpierw dodaj szkielet, na przykład z szablonu.', 'error');
  confirmReplace(c.segments.length > 0 && !c.auto, 'Zastąpić segmenty?', 'Automatyczny podział usunie obecne segmenty i utworzy nowe. Możesz to cofnąć.', 'Zastąp segmenty', () => setChar('Podział według kości', (ch) => recut({ ...ch, auto: true })));
}
export function addTemplate(key: string) {
  const c = get().project.character;
  if (!c.source) return makeCharacter(key);
  const [w, h] = srcSize(get().project), b = R.bounds(c.source.pixels, w, h)!;
  confirmReplace(c.bones.length > 0, 'Zastąpić szkielet?', 'Obecny szkielet i klipy zostaną usunięte. Możesz to cofnąć.', 'Zastąp szkielet', () => {
    setChar(`Szkielet: ${TEMPLATES[key].label}`, (ch) => { const r = fromTemplate(key, b); return recut({ ...ch, ...r, clips: [], auto: ch.auto || !ch.segments.length, segments: ch.segments.map((q) => ({ ...q, boneId: r.bones.find((x) => x.name === q.name)?.id ?? null })) }); });
    set({ rigTool: 'select' }); toast('Dopasuj stawy, przeciągając ich punkty na rysunku.');
  });
}
export const autoDepth = (max: number, id?: string) => setChar('Głębia', (c) => { const [w, h] = srcSize(get().project); return { ...c, segments: c.segments.map((s) => (id && s.id !== id ? s : { ...s, depth: max ? roundDepth(s.pixels, w, h, max) : new Uint8Array(w * h) })) }; });
export function addClip(key?: string) {
  const ch = get().project.character, c = key ? presetClip(key, ch) : newClip(tr(`Klip ${ch.clips.length + 1}`));
  if (!c) return toast('Ten ruch wymaga kości z szablonu (Humanoid, Chibi lub Czworonóg).', 'error');
  let n = 2; const base = c.name; while (ch.clips.some((x) => x.name === c.name)) c.name = `${base} ${n++}`;
  setChar('Nowy klip', (x: Character) => ({ ...x, clips: [...x.clips, c] })); set({ clipId: c.id, time: 0, pose: {}, keySel: null });
}
export function keyPose() { const s = get(), pose = currentPose(s); if (!currentClip(s)) return toast('Najpierw dodaj klip.', 'error'); setClip('Klucz pozy', (c) => { const tracks = { ...c.tracks }, ids = Object.keys(s.pose).length ? Object.keys(s.pose) : s.rigSel ? [s.rigSel] : s.project.character.bones.map((b) => b.id); for (const id of ids) tracks[id] = setKey(tracks[id], s.time, pose[id] ?? {}); return { ...c, tracks }; }); set({ pose: {} }); }
export function removeKey() { const k = get().keySel; if (!k) return; setClip('Usunięcie klucza', (c) => { const keys = (c.tracks[k.id] ?? []).filter((x) => x.frame !== k.frame), tracks = { ...c.tracks, [k.id]: keys }; if (!keys.length) delete tracks[k.id]; return { ...c, tracks }; }); set({ keySel: null }); }
function pastePose(mirror: boolean) { const s = get(); if (!s.poseClip) return toast('Najpierw skopiuj pozę.', 'error'); const pose = mirror ? mirrorPose(s.poseClip, s.project.character) : s.poseClip; if (!currentClip(s)) return set({ pose: mergePose(s.pose, pose) }); setClip(mirror ? 'Lustrzana poza' : 'Wklejenie pozy', (c) => { const tracks = { ...c.tracks }; for (const id in pose) tracks[id] = setKey(tracks[id], s.time, pose[id]); return { ...c, tracks }; }); }
/** Przenosi klatkę klipu do edytora pikseli; poprawka jest osobna i nie zmienia szkieletu. */
export function editClipFrame() {
  const s = get(), c = currentClip(s);
  if (!c) return toast('Najpierw dodaj klip.', 'error');
  if (!c.overrides[s.time]) { const px = renderClip(s.project, c, s.time), { outW: w, outH: h } = s.project.camera; setClip('Poprawka klatki', (x) => ({ ...x, overrides: { ...x.overrides, [s.time]: { w, h, pixels: px, baseHash: R.hash(px) } } })); }
  set({ edit: { clipId: c.id, frame: s.time }, playing: null, pose: {}, selection: null, lifted: null, view: null, tool: 'pencil' }); go('draw');
}
export function finishEdit() { settle(); set({ edit: null, selection: null, view: null }); go('motion'); }
export function dropOverride(frame: number) { setClip('Usunięcie poprawki', (c) => { const o = { ...c.overrides }; delete o[frame]; return { ...c, overrides: o }; }); }
export function keepOverride(frame: number) { const s = get(), c = currentClip(s)!; const h = R.hash(renderClip(s.project, c, frame)); setClip('Zachowanie poprawki', (x) => ({ ...x, overrides: { ...x.overrides, [frame]: { ...x.overrides[frame], baseHash: h } } })); }

/* ---- polecenia: jedno źródło dla menu, skrótów i wyszukiwarki ---- */
let goImpl: (w: Workspace) => void = (w) => set({ workspace: w });
export const onWorkspace = (fn: (w: Workspace) => void) => { goImpl = fn; };
export const go = (w: Workspace) => goImpl(w);
export interface Command { id: string; group: string; label: string; keys?: string; run: () => unknown }
const C = (group: string, id: string, label: string, run: () => unknown, keys?: string): Command => ({ id, group, label, run, keys });
export const TOOLS: { id: Tool; label: string; key: string; hint: string }[] = [
  { id: 'pencil', label: 'Ołówek', key: 'B', hint: 'Rysuje piksele. Prawy przycisk używa drugiego koloru.' }, { id: 'eraser', label: 'Gumka', key: 'E', hint: 'Usuwa piksele do przezroczystości.' },
  { id: 'line', label: 'Linia', key: 'L', hint: 'Shift blokuje kąt co 45°.' }, { id: 'rect', label: 'Prostokąt', key: 'R', hint: 'Shift rysuje kwadrat.' }, { id: 'ellipse', label: 'Elipsa', key: 'O', hint: 'Shift rysuje koło.' },
  { id: 'fill', label: 'Wypełnij', key: 'G', hint: 'Wypełnia obszar jednego koloru.' }, { id: 'picker', label: 'Pipeta', key: 'I', hint: 'Pobiera kolor z obrazu. Z innym narzędziem przytrzymaj Alt.' },
  { id: 'marquee', label: 'Zaznacz', key: 'M', hint: 'Zaznacza prostokąt. Shift dodaje, Ctrl odejmuje.' }, { id: 'wand', label: 'Różdżka', key: 'W', hint: 'Zaznacza obszar podobnego koloru. Shift dodaje, Ctrl odejmuje.' },
  { id: 'move', label: 'Przekształć', key: 'V', hint: 'Przesuwa, skaluje i obraca. Enter zatwierdza, Esc anuluje.' }, { id: 'hand', label: 'Przesuń', key: 'H', hint: 'Przesuwa widok. Z innym narzędziem przytrzymaj spację.' },
];
const rep = (horizontal: boolean) => commit(horizontal ? 'Odbicie w poziomie' : 'Odbicie w pionie', (p) => mapCels(p, p.width, p.height, (c) => R.flip(c, p.width, p.height, horizontal)));
/** Rysowanie z klawiatury po współrzędnych: jedna linijka tekstu zamiast prowadzenia wskaźnika (2.1.1). */
let shape = 'line', points = '';
export function drawByPoints() {
  const s = get(), t = target(s); if (t.blocked) return toast(t.blocked, 'error');
  ask('Rysuj po współrzędnych', 'Narysuj', [
    { key: 'shape', label: 'Kształt', type: 'select', value: shape, options: [['line', 'Linia przez punkty'], ['dots', 'Pojedyncze piksele'], ['rect', 'Prostokąt'], ['rectf', 'Prostokąt wypełniony'], ['ellipse', 'Elipsa'], ['ellipsef', 'Elipsa wypełniona'], ['fill', 'Wypełnij obszar'], ['erase', 'Gumka przez punkty']] },
    { key: 'points', label: 'Punkty', type: 'text', value: points },
  ], (v) => {
    shape = v.shape; points = v.points; const g = parsePoints(points);
    if (!g) { toast('Nie rozumiem punktów. Przykład: 2,3 10,3', 'error'); return drawByPoints(); }
    const f = shape.replace(/f$/, ''); if ((f === 'rect' || f === 'ellipse') && g.some((q) => q.length !== 2)) { toast('Ta figura potrzebuje dwóch punktów: dwóch przeciwnych rogów.', 'error'); return drawByPoints(); }
    let n = 0;
    editPixels('Rysowanie po współrzędnych', (px, w, h) => {
      const o = R.clone(px), c = R.hexToRgba(get().color), { brush, symX, symY, tolerance, contiguous, alpha } = get(); c[3] = alpha; if (shape === 'erase') c.fill(0);
      const one = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < w && y < h) { o.set(c, (y * w + x) * 4); n++; } };
      const dot = (x: number, y: number, b = 1) => { const k = Math.floor((b - 1) / 2); for (let j = 0; j < b; j++) for (let i = 0; i < b; i++) { const X = x - k + i, Y = y - k + j; one(X, Y); if (symX) one(w - 1 - X, Y); if (symY) one(X, h - 1 - Y); if (symX && symY) one(w - 1 - X, h - 1 - Y); } };
      for (const q of g) {
        if (f === 'rect' || f === 'ellipse') R[f](...q[0], ...q[1], shape !== f, (x, y) => dot(x, y));
        else if (f === 'fill') for (const [x, y] of q) { if (x >= 0 && y >= 0 && x < w && y < h) R.floodMask(o, w, h, x, y, tolerance, contiguous).forEach((m, i) => { if (m) one(i % w, Math.floor(i / w)); }); }
        else if (f === 'dots' || q.length === 1) q.forEach(([x, y]) => dot(x, y, brush));
        else for (let i = 1; i < q.length; i++) R.line(...q[i - 1], ...q[i], (x, y) => dot(x, y, brush));
      }
      return o;
    });
    if (n) toast('Narysowano.'); else toast('Te punkty leżą poza płótnem.', 'error');
  }, `Płótno ma ${t.w} na ${t.h} pikseli, liczymy od 0. Wpisz punkty: w poziomie, przecinek, w pionie, na przykład 2,3 10,3 10,8. Średnik zaczyna nową figurę. Kolor i grubość są takie jak przy ołówku.`);
}
export const COMMANDS: Command[] = [
  C('Plik', 'new', 'Nowy projekt…', newDialog, 'Ctrl+Alt+N'), C('Plik', 'open', 'Otwórz projekt…', () => guard(() => void open().catch(fail('Nie udało się otworzyć pliku'))), 'Ctrl+O'),
  C('Plik', 'start', 'Ekran startowy', () => set({ start: true })),
  C('Plik', 'steps', 'Projekt przykładowy: Kapi krok po kroku', () => guard(() => { openProject(kapiDrawing()); handle = null; go('draw'); set({ guide: 'character', guideStep: 0 }); })),
  C('Plik', 'sample', 'Projekt przykładowy: kapibary', () => guard(() => { openProject(capybaraProject()); handle = null; go('animate'); set({ playing: '2d', guide: null }); toast('Kapi ze szkieletem czeka w trybach Szkielet i Ruch 3D.'); })),
  C('Plik', 'sample2', 'Projekt przykładowy: poszukiwacz przygód', () => guard(() => { openProject(sampleProject()); handle = null; go('motion'); set({ guide: null }); })),
  C('Plik', 'save', 'Zapisz', () => save().catch(fail('Nie udało się zapisać')), 'Ctrl+S'), C('Plik', 'saveas', 'Zapisz jako…', () => save(true).catch(fail('Nie udało się zapisać')), 'Ctrl+Shift+S'),
  C('Plik', 'import', 'Importuj obraz jako projekt…', () => pickFile('image/*').then((f) => f && importImage(f, 'project')).catch(fail('Nie udało się wczytać obrazu'))),
  C('Plik', 'importl', 'Importuj obraz jako warstwę…', () => pickFile('image/*').then((f) => f && importImage(f, 'layer')).catch(fail('Nie udało się wczytać obrazu'))),
  C('Plik', 'importr', 'Importuj obraz jako szkic…', () => pickFile('image/*').then((f) => f && importImage(f, 'reference')).catch(fail('Nie udało się wczytać obrazu'))),
  C('Plik', 'rename', 'Zmień nazwę projektu…', () => ask('Nazwa projektu', 'Zmień', [{ key: 'name', label: 'Nazwa', type: 'text', value: get().project.name }], (v) => v.name.trim() && commit('Nazwa projektu', (p) => ({ ...p, name: v.name.trim() })))),
  C('Plik', 'export', 'Eksport…', () => go('export'), 'Ctrl+E'),
  C('Edycja', 'undo', 'Cofnij', undo, 'Ctrl+Z'), C('Edycja', 'redo', 'Ponów', redo, 'Ctrl+Y'), C('Edycja', 'redo2', 'Ponów (drugi skrót)', redo, 'Ctrl+Shift+Z'),
  C('Edycja', 'cut', 'Wytnij', () => copy(true), 'Ctrl+X'), C('Edycja', 'copy', 'Kopiuj', () => copy(), 'Ctrl+C'), C('Edycja', 'paste', 'Wklej', paste, 'Ctrl+V'),
  C('Edycja', 'clear', 'Wyczyść', () => (!['draw', 'animate'].includes(get().workspace) ? removeKey() : editPixels('Wyczyszczenie', (_, w, h) => R.blank(w, h))), 'Delete'),
  C('Edycja', 'all', 'Zaznacz wszystko', () => { settle(); const t = target(); set({ selection: new Uint8Array(t.w * t.h).fill(1) }); }, 'Ctrl+A'), C('Edycja', 'none', 'Usuń zaznaczenie', () => { settle(); set({ selection: null }); }, 'Ctrl+D'),
  C('Edycja', 'inv', 'Odwróć zaznaczenie', () => { settle(); const t = target(), m = get().selection ?? new Uint8Array(t.w * t.h); set({ selection: m.map((v) => 1 - v) }); }, 'Ctrl+Shift+I'),
  C('Edycja', 'flipsh', 'Odbij zaznaczenie w poziomie', () => flipSel(true), 'Shift+H'), C('Edycja', 'flipsv', 'Odbij zaznaczenie w pionie', () => flipSel(false), 'Shift+V'),
  C('Obraz', 'resize', 'Skaluj obraz…', resizeDialog), C('Obraz', 'canvas', 'Rozmiar płótna…', canvasDialog),
  C('Obraz', 'crop', 'Kadruj do zaznaczenia', () => { settle(); const m = get().selection, p = get().project; if (get().edit) return toast('Zakończ najpierw poprawianie klatki.', 'error'); cropTo(m ? R.bounds(maskPixels(m), p.width, p.height) : null, 'Najpierw zaznacz obszar.'); }),
  C('Obraz', 'trim', 'Przytnij do zawartości', cropContent),
  C('Obraz', 'fliph', 'Odbij obraz w poziomie', () => rep(true)), C('Obraz', 'flipv', 'Odbij obraz w pionie', () => rep(false)),
  C('Obraz', 'rot', 'Obróć płótno o 90°', () => { commit('Obrót płótna', (p) => mapCels(p, p.height, p.width, (c) => R.rotate90(c, p.width, p.height))); set({ view: null }); }),
  C('Obraz', 'outline', 'Dodaj kontur kolorem głównym', () => editPixels('Kontur', (px, w, h) => R.outline(px, w, h, R.hexToRgba(get().color)), false)),
  C('Obraz', 'replace', 'Zamień kolor główny na drugi', () => editPixels('Zamiana koloru', (px) => R.replaceColor(px, R.hexToRgba(get().color), R.hexToRgba(get().color2)))),
  C('Obraz', 'quant', 'Ogranicz warstwę do palety…', () => ask('Ogranicz do palety', 'Zastosuj', [{ key: 'dither', label: 'Dithering', type: 'check', value: false }], (v) => editPixels('Ograniczenie palety', (px, w) => R.quantize(px, w, get().project.palette.colors.map(R.hexToRgba), v.dither)), `Każdy piksel warstwy dostanie najbliższy kolor z palety „${get().project.palette.name}”.`)),
  C('Widok', 'fit', 'Dopasuj do okna', () => set({ view: null }), 'Ctrl+0'), C('Widok', 'grid', 'Siatka pikseli', () => set((s) => ({ grid: !s.grid })), 'Shift+G'), C('Widok', 'onion', 'Onion skin', () => set((s) => ({ onion: { ...s.onion, on: !s.onion.on } })), 'Shift+O'),
  C('Widok', 'full', 'Pełny ekran', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()), 'F11'), C('Widok', 'theme', 'Jasny lub ciemny motyw', () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' }))),
  C('Widok', 'lang', 'Język: polski lub angielski', () => switchLang(get().lang === 'pl' ? 'en' : 'pl')), C('Widok', 'keys', 'Skróty klawiszowe…', () => set({ shortcuts: true })), C('Widok', 'cmd', 'Wyszukaj polecenie…', () => set({ palette: true }), 'Ctrl+K'),
  C('Tryb', 'w1', 'Rysowanie', () => go('draw'), 'Alt+1'), C('Tryb', 'w2', 'Animacja', () => go('animate'), 'Alt+2'), C('Tryb', 'w3', 'Szkielet', () => go('rig'), 'Alt+3'), C('Tryb', 'w4', 'Ruch 3D', () => go('motion'), 'Alt+4'), C('Tryb', 'w5', 'Eksport', () => go('export'), 'Alt+5'),
  C('Animacja', 'play', 'Odtwórz lub zatrzymaj', () => { settle(); set((s) => ({ playing: s.playing ? null : s.workspace === 'motion' || s.workspace === 'rig' ? 'rig' : '2d', pose: {} })); }, 'Enter'),
  C('Animacja', 'prev', 'Poprzednia klatka', () => stepFrame(-1), ','), C('Animacja', 'next', 'Następna klatka', () => stepFrame(1), '.'),
  C('Animacja', 'addf', 'Nowa klatka', () => addFrame(false), 'Alt+N'), C('Animacja', 'dupf', 'Duplikuj klatkę', () => addFrame(true), 'Alt+D'), C('Animacja', 'delf', 'Usuń klatkę', removeFrame),
  C('Animacja', 'key', 'Dodaj klucz pozy', keyPose, 'K'), C('Animacja', 'cpose', 'Kopiuj pozę', () => { set({ poseClip: currentPose() }); toast('Skopiowano pozę.'); }), C('Animacja', 'ppose', 'Wklej pozę', () => pastePose(false)), C('Animacja', 'mpose', 'Wklej lustrzaną pozę', () => pastePose(true)),
  C('Animacja', 'retime', 'Zmień tempo klipu…', () => { const c = currentClip(); if (!c) return toast('Najpierw dodaj klip.', 'error'); ask('Zmień tempo klipu', 'Przelicz', [num('n', 'Nowa liczba klatek', c.length, 1, 240)], (v) => { setClip('Zmiana tempa', (x) => retime(x, v.n)); setTime(0); }, 'Klucze zostaną proporcjonalnie rozsunięte lub ściśnięte. Poprawki klatek zostają pod swoimi numerami.'); }),
  C('Animacja', 'editf', 'Dopracuj piksele klatki klipu', editClipFrame),
  C('Postać', 'insert', 'Wstaw klip do animacji 2D', insertClip), C('Postać', 'refresh', 'Zaktualizuj postać z rysunku', refreshCharacter), C('Postać', 'src', 'Pobierz sprite z edytora', grabSource), C('Postać', 'segl', 'Utwórz segmenty z warstw', segmentsFromLayers), C('Postać', 'segb', 'Podziel sprite według kości', segmentsFromBones),
  ...Object.entries(TEMPLATES).map(([k, t]) => C('Postać', `tpl${k}`, `Szkielet: ${t.label}`, () => addTemplate(k))),
  C('Pomoc', 'help', 'Instrukcja', () => window.open('./pomoc/index.html', '_blank'), 'F1'), C('Pomoc', 'guide1', 'Przewodnik: ożyw postać', () => set({ guide: 'character', guideStep: 0 })), C('Pomoc', 'guide2', 'Przewodnik: animacja klatka po klatce', () => set({ guide: 'frames', guideStep: 0 })),
  ...TOOLS.map((t) => C('Narzędzie', t.id, t.label, () => setTool(t.id), t.key)), C('Narzędzie', 'points', 'Rysuj po współrzędnych…', drawByPoints, 'Shift+P'),
  C('Narzędzie', 'swap', 'Zamień kolory miejscami', () => set((s) => ({ color: s.color2, color2: s.color })), 'X'), C('Narzędzie', 'b-', 'Mniejszy pędzel', () => set((s) => ({ brush: Math.max(1, s.brush - 1) })), '['), C('Narzędzie', 'b+', 'Większy pędzel', () => set((s) => ({ brush: Math.min(32, s.brush + 1) })), ']'),
];
export const cmd = (id: string) => COMMANDS.find((c) => c.id === id)!;
/** Obowiązujący skrót polecenia: własny użytkownika albo domyślny. */
export const rawKeys = (id: string) => get().keymap[id] ?? cmd(id).keys ?? '';
const MAC = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);
export const keysOf = (id: string) => (MAC ? rawKeys(id).replace('Ctrl+', '⌘').replace('Alt+', '⌥').replace('Shift+', '⇧') : rawKeys(id));
export const setKeymap = (keymap: Record<string, string>) => { set({ keymap }); savePref('keymap', keymap); };
const WHILE_TYPING = ['save', 'saveas', 'open', 'cmd', 'export', 'w1', 'w2', 'w3', 'w4', 'w5'];
export function keyName(e: KeyboardEvent) { const k = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5)  : e.key === 'Backspace' ? 'Delete' : e.key.length === 1 ? e.key.toUpperCase() : e.key; return `${e.ctrlKey || e.metaKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${k}`; }
export function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement, s = get();
  if (s.dialog || s.palette || s.shortcuts || s.start) return;
  const n = keyName(e), typing = t.matches?.('input:not([type=range]):not([type=checkbox]),textarea,select');
  const c = COMMANDS.find((x) => rawKeys(x.id) === n);
  if (typing && !(c && WHILE_TYPING.includes(c.id) && /Ctrl|Alt/.test(n))) return;
  if (n === 'Escape') { if (s.lifted) set({ lifted: null }); else if (s.selection) set({ selection: null }); else if (Object.keys(s.pose).length) set({ pose: {} }); return; }
  if (n === 'Enter' && s.lifted) { e.preventDefault(); return settle(); }
  if (n === 'Enter' && t.matches?.('button,[role=button]')) return;
  if (s.lifted && /^Arrow/.test(e.key)) { e.preventDefault(); const d = e.shiftKey ? 8 : 1, f = s.lifted.f; return set({ lifted: { ...s.lifted, f: { ...f, cx: f.cx + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0), cy: f.cy + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0) } } }); }
  if (c) { e.preventDefault(); c.run(); }
}
export const clipShot = (p: Project, clipId: string, f: number) => { const c = p.character.clips.find((x) => x.id === clipId)!, o = c.overrides[f]; return o ? { w: o.w, h: o.h, pixels: o.pixels } : { w: p.camera.outW, h: p.camera.outH, pixels: renderClip(p, c, f) }; };
