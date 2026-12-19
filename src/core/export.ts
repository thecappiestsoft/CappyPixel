import type { ExportProfile, Pixels, RGBA } from './types';
import { blank, bounds, quantize, scaleNearest } from './raster';

export interface Shot { name: string; clip: string; index: number; duration: number; w: number; h: number; pixels: Pixels }
export interface SheetFrame { name: string; clip: string; index: number; x: number; y: number; w: number; h: number; duration: number }
export interface Sheet { w: number; h: number; cols: number; rows: number; cellW: number; cellH: number; frames: SheetFrame[] }
type Bytes = Uint8Array<ArrayBuffer>;

export function layout(shots: Shot[], e: ExportProfile): Sheet {
  const n = shots.length, cellW = (e.cellW || Math.max(1, ...shots.map((s) => s.w))) * e.scale, cellH = (e.cellH || Math.max(1, ...shots.map((s) => s.h))) * e.scale;
  const cols = Math.max(1, Math.min(n || 1, e.columns || Math.ceil(Math.sqrt(n)))), rows = Math.max(1, Math.ceil(n / cols));
  return {
    cols, rows, cellW, cellH, w: e.margin * 2 + cols * cellW + (cols - 1) * e.padding, h: e.margin * 2 + rows * cellH + (rows - 1) * e.padding,
    frames: shots.map((s, i) => ({ name: s.name, clip: s.clip, index: s.index, duration: s.duration, w: cellW, h: cellH, x: e.margin + (i % cols) * (cellW + e.padding), y: e.margin + Math.floor(i / cols) * (cellH + e.padding) })),
  };
}
export function drawSheet(shots: Shot[], e: ExportProfile): { sheet: Sheet; pixels: Pixels } {
  const sheet = layout(shots, e), pixels = blank(sheet.w, sheet.h);
  shots.forEach((s, i) => {
    const f = sheet.frames[i], sw = s.w * e.scale, sh = s.h * e.scale, src = scaleNearest(s.pixels, s.w, s.h, sw, sh), ox = Math.floor((f.w - sw) / 2), oy = Math.floor((f.h - sh) / 2);
    const a = Math.max(0, -ox), b = Math.min(sw, f.w - ox);
    for (let y = Math.max(0, -oy); y < Math.min(sh, f.h - oy); y++) pixels.set(src.subarray((y * sw + a) * 4, (y * sw + b) * 4), ((f.y + oy + y) * sheet.w + f.x + ox + a) * 4);
  });
  return { sheet, pixels };
}
export function metadata(name: string, s: Sheet, scale: number, loops: Record<string, boolean>) {
  const clips: Record<string, { from: number; to: number; loop: boolean }> = {};
  s.frames.forEach((f, i) => { (clips[f.clip] ??= { from: i, to: i, loop: loops[f.clip] ?? true }).to = i; });
  return {
    meta: { app: 'Kapixel', version: 1, image: `${name}.png`, size: { w: s.w, h: s.h }, cell: { w: s.cellW, h: s.cellH }, columns: s.cols, rows: s.rows, scale },
    frames: s.frames.map((f) => ({ filename: f.name, clip: f.clip, index: f.index, frame: { x: f.x, y: f.y, w: f.w, h: f.h }, duration: f.duration })), clips,
  };
}
export interface Check { level: 'error' | 'warn'; text: string }
export function checkShots(shots: Shot[], sheet: Sheet, scale: number): Check[] {
  if (!shots.length) return [{ level: 'error', text: 'Nie ma klatek do eksportu.' }];
  const o: Check[] = [], label = (l: Shot[]) => l.slice(0, 4).map((s) => s.name).join(', ') + (l.length > 4 ? ` (i jeszcze ${l.length - 4})` : '');
  const info = shots.map((s) => ({ s, b: bounds(s.pixels, s.w, s.h) })), empty = info.filter((i) => !i.b).map((i) => i.s);
  const cut = info.filter((i) => i.b && (i.b.x === 0 || i.b.y === 0 || i.b.x + i.b.w === i.s.w || i.b.y + i.b.h === i.s.h)).map((i) => i.s);
  if (empty.length) o.push({ level: 'warn', text: `Puste klatki: ${label(empty)}.` });
  if (cut.length) o.push({ level: 'warn', text: `Grafika dotyka krawędzi i może być ucięta: ${label(cut)}.` });
  if (shots.some((s) => sheet.cellW < s.w * scale || sheet.cellH < s.h * scale)) o.push({ level: 'error', text: 'Komórka jest mniejsza niż klatka, obraz zostanie przycięty.' });
  if (sheet.w > 4096 || sheet.h > 4096) o.push({ level: sheet.w > 16384 || sheet.h > 16384 ? 'error' : 'warn', text: `Arkusz ma ${sheet.w}×${sheet.h} px. Część silników gier obsługuje najwyżej 4096 px.` });
  return o;
}

/* ---- PNG: własny zapis, bo canvas zmienia kolory półprzezroczystych pikseli ---- */
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export const crc32 = (d: Uint8Array) => { let c = 0xffffffff; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const concat = (a: Uint8Array[]): Bytes => { const o = new Uint8Array(a.reduce((n, b) => n + b.length, 0)); let p = 0; for (const b of a) { o.set(b, p); p += b.length; } return o; };
export async function encodePNG(px: Pixels, w: number, h: number): Promise<Bytes> {
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(px.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const chunk = (t: string, d: Uint8Array) => {
    const b = new Uint8Array(d.length + 12), v = new DataView(b.buffer);
    v.setUint32(0, d.length);
    for (let i = 0; i < 4; i++) b[4 + i] = t.charCodeAt(i);
    b.set(d, 8); v.setUint32(8 + d.length, crc32(b.subarray(4, 8 + d.length)));
    return b;
  };
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, w); v.setUint32(4, h); head[8] = 8; head[9] = 6;
  return concat([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', z), chunk('IEND', new Uint8Array())]);
}

/* ---- ZIP bez kompresji (PNG jest już skompresowany) ---- */
export function zip(files: { name: string; data: Uint8Array }[]): Bytes {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let off = 0;
  for (const f of files) {
    const n = new TextEncoder().encode(f.name), c = crc32(f.data), mk = (central: boolean) => {
      const b = new Uint8Array((central ? 46 : 30) + n.length), v = new DataView(b.buffer), s = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); v.setUint16(4, 20, true);
      if (central) v.setUint16(6, 20, true);
      v.setUint16(6 + s, 0x0800, true); v.setUint16(12 + s, 0x21, true); v.setUint32(14 + s, c, true); v.setUint32(18 + s, f.data.length, true); v.setUint32(22 + s, f.data.length, true); v.setUint16(26 + s, n.length, true);
      if (central) v.setUint32(42, off, true);
      b.set(n, central ? 46 : 30);
      return b;
    };
    dir.push(mk(true));
    const l = mk(false);
    parts.push(l, f.data); off += l.length + f.data.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, off, true);
  return concat([...parts, ...dir, end]);
}

/* ---- GIF89a ---- */
function lzw(idx: Uint8Array, min: number): number[] {
  const out: number[] = [], clear = 1 << min;
  let size = min + 1, next = clear + 2, buf = 0, bits = 0, dict = new Map<number, number>(), cur = idx[0];
  const emit = (c: number) => { buf |= c << bits; bits += size; while (bits >= 8) { out.push(buf & 255); buf >>>= 8; bits -= 8; } };
  emit(clear);
  for (let i = 1; i < idx.length; i++) {
    const k = (cur << 8) | idx[i], f = dict.get(k);
    if (f !== undefined) { cur = f; continue; }
    emit(cur);
    if (next < 4096) { if (next === 1 << size) size++; dict.set(k, next++); }
    else { emit(clear); dict = new Map(); size = min + 1; next = clear + 2; }
    cur = idx[i];
  }
  emit(cur);
  if (next === 1 << size && size < 12) size++;
  emit(clear + 1);
  if (bits) out.push(buf & 255);
  return out;
}
export function encodeGIF(shots: Shot[], scale: number, loop: boolean): { data: Bytes; reduced: boolean } {
  const w = Math.max(...shots.map((s) => s.w)) * scale, h = Math.max(...shots.map((s) => s.h)) * scale, o: number[] = [], u16 = (n: number) => o.push(n & 255, n >> 8), txt = (s: string) => { for (const c of s) o.push(c.charCodeAt(0)); };
  let reduced = false;
  txt('GIF89a'); u16(w); u16(h); o.push(0x70, 0, 0);
  if (loop) { o.push(0x21, 0xff, 11); txt('NETSCAPE2.0'); o.push(3, 1, 0, 0, 0); }
  for (const s of shots) {
    const W = s.w * scale, H = s.h * scale;
    let px = scaleNearest(s.pixels, s.w, s.h, W, H);
    const count = () => { const m = new Map<number, number>(); for (let i = 0; i < px.length; i += 4) if (px[i + 3] >= 128) { const c = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; m.set(c, (m.get(c) ?? 0) + 1); } return m; };
    let m = count();
    if (m.size > 255) { reduced = true; const pal = [...m].sort((a, b) => b[1] - a[1]).slice(0, 255).map(([c]): RGBA => [c >> 16, (c >> 8) & 255, c & 255, 255]); px = quantize(px, W, pal, false); m = count(); }
    const cols = [...m.keys()], at = new Map(cols.map((c, i) => [c, i + 1])), bits = Math.max(2, Math.ceil(Math.log2(cols.length + 1)));
    o.push(0x21, 0xf9, 4, 0x09); u16(Math.max(2, Math.round(s.duration / 10))); o.push(0, 0);
    o.push(0x2c); u16(Math.floor((w - W) / 2)); u16(Math.floor((h - H) / 2)); u16(W); u16(H); o.push(0x80 | (bits - 1));
    for (let i = 0; i < 1 << bits; i++) { const c = i ? cols[i - 1] ?? 0 : 0; o.push(c >> 16, (c >> 8) & 255, c & 255); }
    const idx = new Uint8Array(W * H);
    for (let i = 0; i < idx.length; i++) if (px[i * 4 + 3] >= 128) idx[i] = at.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2])!;
    const data = lzw(idx, bits);
    o.push(bits);
    for (let i = 0; i < data.length; i += 255) { const c = data.slice(i, i + 255); o.push(c.length); for (const b of c) o.push(b); }
    o.push(0);
  }
  o.push(0x3b);
  return { data: new Uint8Array(o), reduced };
}

/* ---- palety ---- */
export function parsePalette(text: string): string[] {
  const l = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean), hex = (a: string[]) => '#' + a.slice(0, 3).map((n) => Math.min(255, +n).toString(16).padStart(2, '0')).join('');
  const out = /^(GIMP|JASC)/i.test(l[0] ?? '') ? l.filter((s) => /^\d{1,3}\s+\d{1,3}\s+\d{1,3}/.test(s)).map((s) => hex(s.split(/\s+/)))
    : l.map((s) => /^#?([0-9a-f]{6})\b/i.exec(s)?.[1]).filter((s): s is string => !!s).map((s) => '#' + s.toLowerCase());
  if (!out.length) throw new Error('W pliku nie ma kolorów. Obsługiwane formaty: .hex, .gpl i .pal (JASC).');
  return [...new Set(out)];
}
export const gpl = (name: string, colors: string[]) => `GIMP Palette\nName: ${name}\n#\n${colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(' ') + `\t${c}`).join('\n')}\n`;
