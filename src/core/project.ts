import type { Bone, Camera, Clip, Frame, Layer, Pixels, Project, Segment } from './types';
import { blank, blendOver, hexToRgba } from './raster';
import { tr } from '../i18n/tr';
import { applyEffects } from './effects';

export const VERSION = 3;
export const uid = () => Math.random().toString(36).slice(2, 10);
export const celKey = (layerId: string, frameId: string) => `${layerId}:${frameId}`;
export const DEFAULT_COLORS = ['#14161f', '#2c3145', '#4b5368', '#7f8aa3', '#b8c2d6', '#ffffff', '#3b2414', '#5d3a22', '#7a4f31', '#a3714b', '#b98258', '#dcae82', '#f7dcc0', '#6b1f3a', '#b5304d', '#ff5d6c', '#ff8fa3', '#8a3a1c', '#e0662f', '#ffa24a', '#ffcf5c', '#fff1a8', '#1c4a3a', '#23806c', '#2fa88c', '#7bd88a', '#c9f2a5', '#1f3a7a', '#2f6fd6', '#4fc3f7', '#4a2f8a', '#7c6cf2'];

export const newLayer = (name: string): Layer => ({ id: uid(), name, visible: true, locked: false, opacity: 1, reference: false, groupId: null });
export const newFrame = (duration = 100): Frame => ({ id: uid(), duration });
export const newCamera = (w: number, h: number): Camera => ({ yaw: 0, pitch: 0, zoom: 1, persp: 0, panX: 0, panY: 0, mode: '2.5d', outW: w, outH: h, snapDeg: 0, outline: false, outlineColor: '#14161f', shade: true, clean: true, joints: true, ownColors: true, tidy: true, style: 'none' });
export const newClip = (name: string, category = 'własny', length = 24): Clip => ({ id: uid(), name, category, length, fps: 12, loop: true, tracks: {}, overrides: {} });

export function newProject(name: string, width: number, height: number): Project {
  return {
    version: VERSION, name, width, height, groups: [], layers: [newLayer(tr('Warstwa 1'))], frames: [newFrame()], cels: {},
    palette: { name: 'CappyPixel 32', colors: [...DEFAULT_COLORS], locked: false }, loop: true, range: null,
    character: { source: null, segments: [], bones: [], controls: [], clips: [], auto: false, link: null },
    camera: newCamera(width, height), effects: [], exportProfile: { columns: 0, padding: 0, margin: 0, scale: 1, cellW: 0, cellH: 0 },
  };
}
export const getCel = (p: Project, layerId: string, frameId: string): Pixels => p.cels[celKey(layerId, frameId)] ?? blank(p.width, p.height);
export const layerShown = (p: Project, l: Layer) => l.visible && (!l.groupId || (p.groups.find((g) => g.id === l.groupId)?.visible ?? true));

export function composite(p: Project, frameId: string, opts: { reference?: boolean; draft?: { layerId: string; pixels: Pixels } | null; effects?: boolean } = {}): Pixels {
  const fx = opts.effects ? p.effects.filter((e) => e.on) : [], pal = fx.length ? p.palette.colors.map(hexToRgba) : [], whole = fx.filter((e) => e.target === '*');
  let out = blank(p.width, p.height);
  const refs = whole.length && opts.reference ? blank(p.width, p.height) : null; // szkic nie podlega efektom całego obrazu
  for (const l of p.layers) {
    if (!layerShown(p, l) || (l.reference && !opts.reference)) continue;
    const px = opts.draft?.layerId === l.id ? opts.draft.pixels : p.cels[celKey(l.id, frameId)];
    const own = fx.filter((e) => e.target === l.id);
    if (px) blendOver(refs && l.reference ? refs : out, own.length ? applyEffects(px, p.width, p.height, own, pal) : px, l.opacity);
  }
  if (whole.length) out = applyEffects(out, p.width, p.height, whole, pal);
  if (refs) { blendOver(refs, out); return refs; }
  return out;
}

/* ---- zapis i odczyt ---- */
const toB64 = (a: Uint8Array | Uint8ClampedArray) => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const fromB64 = (s: string) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const pipe = async (data: BlobPart, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, BufferSource>) as unknown as BodyInit).arrayBuffer());

export async function serialize(p: Project): Promise<Uint8Array<ArrayBuffer>> {
  const json = JSON.stringify({ format: 'kapixel', ...p }, (_k, v) => v instanceof Uint8ClampedArray ? { $px: toB64(v) } : v instanceof Uint8Array ? { $u8: toB64(v) } : v);
  return pipe(json, new CompressionStream('gzip'));
}
type Raw = Record<string, unknown> & { version: number };
/** Migracje: klucz = wersja pliku, którą funkcja podnosi o 1. */
const MIGRATIONS: Record<number, (r: Raw) => Raw> = {
  1: (r) => ({ ...r, effects: [] }),
  2: (r) => ({ ...r, character: { ...(r.character as object), auto: false, link: null }, camera: { ...(r.camera as object), clean: true, joints: true, ownColors: true, tidy: true, style: 'none' } }),
};

export async function deserialize(data: Uint8Array<ArrayBuffer>): Promise<Project> {
  let raw: Raw & { format?: string };
  try {
    raw = JSON.parse(new TextDecoder().decode(await pipe(data, new DecompressionStream('gzip'))), (_k, v) =>
      v && typeof v === 'object' && typeof v.$px === 'string' ? new Uint8ClampedArray(fromB64(v.$px).buffer) : v && typeof v === 'object' && typeof v.$u8 === 'string' ? fromB64(v.$u8) : v);
  } catch { throw new Error('Plik jest uszkodzony albo nie jest projektem CappyPixel.'); }
  if (raw.format !== 'kapixel' || typeof raw.version !== 'number') throw new Error('To nie jest projekt CappyPixel.');
  if (raw.version > VERSION) throw new Error(`Projekt zapisano w nowszej wersji programu (format ${raw.version}). Zaktualizuj CappyPixel.`);
  while (raw.version < VERSION) { const m = MIGRATIONS[raw.version]; if (!m) throw new Error(`Nieobsługiwana wersja formatu: ${raw.version}.`); raw = { ...m(raw), version: raw.version + 1 }; }
  const p = raw as unknown as Project & { format?: string };
  delete p.format;
  const size = p.width * p.height * 4;
  if (!(size > 0) || !Array.isArray(p.layers) || !p.layers.length || !Array.isArray(p.frames) || !p.frames.length) throw new Error('Projekt ma niepełne dane.');
  for (const c of Object.values(p.cels)) if (c.length !== size) throw new Error('Rozmiar warstwy nie zgadza się z płótnem.');
  return p;
}

/* ---- segmenty ---- */
export const newSegment = (name: string, w: number, h: number, pixels?: Pixels): Segment => ({ id: uid(), name, visible: true, boneId: null, z: 0, pixels: pixels ?? blank(w, h), depth: new Uint8Array(w * h) });
/** Pomocnicze oszacowanie głębi: im dalej od krawędzi, tym grubiej. */
export function roundDepth(px: Pixels, w: number, h: number, max: number): Uint8Array {
  const d = new Float32Array(w * h), out = new Uint8Array(w * h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3] ? 1e4 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (d[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  let m = 0; for (const v of d) m = Math.max(m, v);
  for (let i = 0; i < d.length; i++) if (d[i]) { const t = 1 - (d[i] - 0.5) / m; out[i] = Math.round(Math.min(max, m) * Math.sqrt(Math.max(0, 1 - t * t))); }
  return out;
}
export const boneLen = (b: Bone) => Math.hypot(b.tx - b.x, b.ty - b.y);
