import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { Check as CheckI, Keyboard, Maximize, ZoomIn, ZoomOut } from 'lucide-react';
import type { Pixels, RGBA } from '../core/types';
import { composite } from '../core/project';
import * as R from '../core/raster';
import { get, liftedPixels, set, setTool, settle, target, toast, useStore, type Tool } from '../store';
import { drawByPoints, finishEdit, keysOf, lift, TOOLS } from '../actions';
import { Btn, checker, prep, toCanvas, useSize } from '../ui/bits';

const CURSOR: Partial<Record<Tool, string>> = { hand: 'grab', move: 'default' };
const tint = (px: Pixels, c: RGBA) => { const o = R.clone(px); for (let i = 0; i < o.length; i += 4) for (let k = 0; k < 3; k++) o[i + k] = (o[i + k] + c[k]) / 2; return o; };

export function PixelCanvas() {
  const s = useStore(), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [W, H] = useSize(box);
  const draft = useRef<Pixels | null>(null), drag = useRef<((x: number, y: number, e: PE) => void) | null>(null), up = useRef<(() => void) | null>(null), space = useRef(false), hover = useRef<[number, number] | null>(null), marq = useRef<Uint8Array | null>(null);
  const [tick, setTick] = useState(0), t = target(s), { w, h } = t;
  const fitZoom = Math.max(0.25, Math.min((W - 48) / w, (H - 48) / h)), fz = fitZoom >= 1 ? Math.floor(fitZoom) : fitZoom;
  const v = s.view ?? { zoom: fz, x: Math.round((W - w * fz) / 2), y: Math.round((H - h * fz) / 2) };
  const vr = useRef(v); vr.current = v;

  const onion = useMemo(() => {
    if (!s.onion.on || s.edit || s.playing) return [];
    const fr = s.project.frames, i = fr.findIndex((f) => f.id === s.frameId), o: { c: HTMLCanvasElement; a: number }[] = [];
    for (let d = Math.max(s.onion.prev, s.onion.next); d > 0; d--) for (const [n, k, c] of [[s.onion.prev, -1, [255, 60, 90, 255]], [s.onion.next, 1, [50, 130, 255, 255]]] as [number, number, RGBA][]) if (d <= n && fr[i + d * k]) o.push({ c: toCanvas(tint(composite(s.project, fr[i + d * k].id), c), s.project.width, s.project.height), a: s.onion.opacity / d });
    return o;
  }, [s.project, s.frameId, s.onion, s.edit, s.playing]);
  const ants = useMemo(() => { const m = marq.current ?? s.selection; if (!m) return null; const p = new Path2D(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]; for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { if (!on(x, y) !== !on(x, y - 1)) { p.moveTo(x, y); p.lineTo(x + 1, y); } if (!on(x, y) !== !on(x - 1, y)) { p.moveTo(x, y); p.lineTo(x, y + 1); } } return p; }, [s.selection, w, h, tick]); // eslint-disable-line

  const paint = useCallback(() => {
    if (!cv.current || !W || !H) return;
    cv.current.dataset.view = `${v.x} ${v.y} ${v.zoom} ${w} ${h}`; /* dla wskaźnika z klawiatury */
    const x = prep(cv.current, W, H), z = v.zoom, cw = w * z, ch = h * z;
    const own = s.lifted ? liftedPixels(s.lifted, w, h) : draft.current;
    if (s.bg === 'checker') checker(x, v.x, v.y, cw, ch, z); else { x.fillStyle = s.bgColor; x.fillRect(v.x, v.y, cw, ch); }
    for (const o of onion) { x.globalAlpha = o.a; x.drawImage(o.c, v.x, v.y, cw, ch); }
    x.globalAlpha = 1;
    x.drawImage(toCanvas(s.edit ? own ?? t.pixels : composite(s.project, s.frameId, { reference: true, effects: s.showFx, draft: own ? { layerId: s.layerId, pixels: own } : null }), w, h), v.x, v.y, cw, ch);
    if (s.grid && z >= 8) { x.strokeStyle = 'rgba(10,12,20,.28)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < w; i++) { x.moveTo(v.x + i * z + .5, v.y); x.lineTo(v.x + i * z + .5, v.y + ch); } for (let i = 1; i < h; i++) { x.moveTo(v.x, v.y + i * z + .5); x.lineTo(v.x + cw, v.y + i * z + .5); } x.stroke(); }
    x.strokeStyle = '#0a0c14'; x.lineWidth = 1; x.strokeRect(v.x - .5, v.y - .5, cw + 1, ch + 1);
    x.strokeStyle = '#ff5d8f'; x.setLineDash([5, 4]); x.beginPath();
    if (s.symX) { x.moveTo(v.x + cw / 2, v.y - 12); x.lineTo(v.x + cw / 2, v.y + ch + 12); } if (s.symY) { x.moveTo(v.x - 12, v.y + ch / 2); x.lineTo(v.x + cw + 12, v.y + ch / 2); } x.stroke(); x.setLineDash([]);
    if (ants && !s.lifted) { x.save(); x.translate(v.x, v.y); x.scale(z, z); x.lineWidth = 1.5 / z; x.strokeStyle = '#fff'; x.stroke(ants); x.strokeStyle = '#111'; x.setLineDash([4 / z, 4 / z]); x.stroke(ants); x.restore(); }
    if (s.lifted) { const f = s.lifted.f; x.save(); x.translate(v.x + f.cx * z, v.y + f.cy * z); x.rotate(f.angle); const a = f.sw * z / 2, b = f.sh * z / 2; x.strokeStyle = '#2fa88c'; x.lineWidth = 2; x.strokeRect(-a, -b, 2 * a, 2 * b); x.beginPath(); x.moveTo(0, -b); x.lineTo(0, -b - 24); x.stroke(); x.fillStyle = '#fff'; for (const [p, q] of HANDLES) { x.fillRect(p * a - 5, q * b - 5, 10, 10); x.strokeRect(p * a - 5, q * b - 5, 10, 10); } x.beginPath(); x.arc(0, -b - 24, 6, 0, 7); x.fill(); x.stroke(); x.restore(); }
    const c = hover.current;
    if (c && !drag.current && ['pencil', 'eraser', 'line', 'rect', 'ellipse', 'fill', 'picker', 'wand'].includes(s.tool)) { const n = ['pencil', 'eraser', 'line'].includes(s.tool) ? s.brush : 1, o = Math.floor((n - 1) / 2); x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(v.x + (c[0] - o) * z + .5, v.y + (c[1] - o) * z + .5, n * z - 1, n * z - 1); x.strokeStyle = '#111'; x.strokeRect(v.x + (c[0] - o) * z - .5, v.y + (c[1] - o) * z - .5, n * z + 1, n * z + 1); }
  }, [s, W, H, v.x, v.y, v.zoom, onion, ants, w, h]); // eslint-disable-line
  useEffect(paint, [paint]);

  const zoomAt = (f: number, X = W / 2, Y = H / 2) => { const a = vr.current, z = Math.min(64, Math.max(0.25, f > 1 ? (a.zoom < 1 ? a.zoom * 2 : Math.ceil(a.zoom * 1.2)) : a.zoom <= 1 ? a.zoom / 2 : Math.max(1, Math.floor(a.zoom / 1.2)))); set({ view: { zoom: z, x: Math.round(X - ((X - a.x) / a.zoom) * z), y: Math.round(Y - ((Y - a.y) / a.zoom) * z) } }); };
  useEffect(() => {
    const c = cv.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const r = c.getBoundingClientRect(); if (e.shiftKey) { const a = vr.current; set({ view: { ...a, x: a.x - (e.deltaY || e.deltaX) } }); } else zoomAt(e.deltaY < 0 ? 2 : 0.5, e.clientX - r.left, e.clientY - r.top); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).matches('input,select,button,textarea')) { space.current = e.type === 'keydown'; e.preventDefault(); c.style.cursor = space.current ? 'grab' : ''; } };
    c.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', key); addEventListener('keyup', key);
    return () => { c.removeEventListener('wheel', wheel); removeEventListener('keydown', key); removeEventListener('keyup', key); };
  }, []); // eslint-disable-line

  const at = (e: PE): [number, number] => { const r = cv.current!.getBoundingClientRect(), a = vr.current; return [(e.clientX - r.left - a.x) / a.zoom, (e.clientY - r.top - a.y) / a.zoom]; };
  const colorOf = (second: boolean): RGBA => { const c = R.hexToRgba(second ? s.color2 : s.color); if (s.project.palette.locked && s.project.palette.colors.length) { const n = R.nearest(c, s.project.palette.colors.map(R.hexToRgba)); return [n[0], n[1], n[2], 255]; } c[3] = s.alpha; return c; };
  const down = (e: PE) => {
    if (drag.current) return;
    cv.current!.setPointerCapture(e.pointerId);
    (document.activeElement as HTMLElement | null)?.blur?.();
    const [fx, fy] = at(e), X = Math.floor(fx), Y = Math.floor(fy), inside = X >= 0 && Y >= 0 && X < w && Y < h;
    if (e.button === 1 || s.tool === 'hand' || space.current) { const a = { ...vr.current }, sx = e.clientX, sy = e.clientY; drag.current = (_x, _y, q) => set({ view: { ...a, x: a.x + q.clientX - sx, y: a.y + q.clientY - sy } }); return; }
    const second = e.button === 2;
    if (s.tool === 'picker' || (e.altKey && s.tool !== 'move')) {
      const pick = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= w || j >= h) return; const c = R.getPx(s.edit ? t.pixels : composite(s.project, s.frameId, { reference: true }), w, i, j); if (c[3]) set(second ? { color2: R.rgbaToHex(c) } : { color: R.rgbaToHex(c), alpha: c[3] }); };
      pick(fx, fy); drag.current = pick; return;
    }
    if (s.tool === 'move') return startMove(e, fx, fy);
    settle();
    const cur = target(get());
    if (s.tool === 'wand' || s.tool === 'marquee') {
      const old = get().selection, mode = e.shiftKey ? 1 : e.ctrlKey ? -1 : 0, mix = (m: Uint8Array) => (mode && old ? m.map((q, i) => (mode > 0 ? q | old[i] : old[i] & (1 - q))) : mode < 0 ? new Uint8Array(w * h) : m), put = (m: Uint8Array) => set({ selection: m.some(Boolean) ? m : null });
      if (s.tool === 'wand') { if (inside) put(mix(R.floodMask(cur.pixels, w, h, X, Y, s.tolerance, s.contiguous))); return; }
      let moved = false;
      drag.current = (x, y) => { const m = new Uint8Array(w * h), cl = (q: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(q))); moved ||= Math.floor(x) !== X || Math.floor(y) !== Y; if ((x < 0 && X < 0) || (y < 0 && Y < 0) || (x >= w && X >= w) || (y >= h && Y >= h)) marq.current = m; else { R.rect(cl(X, w), cl(Y, h), cl(x, w), cl(y, h), true, (a, b) => { m[b * w + a] = 1; }); marq.current = mix(m); } setTick((n) => n + 1); };
      up.current = () => { const m = marq.current; marq.current = null; if (m && moved) put(m); else if (!mode) set({ selection: null }); setTick((n) => n + 1); };
      return;
    }
    if (cur.blocked) return toast(cur.blocked, 'error');
    const base = cur.pixels, col: RGBA = s.tool === 'eraser' ? [0, 0, 0, 0] : colorOf(second), sel = get().selection;
    const one = (px: Pixels, x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h || (sel && !sel[y * w + x]) || (s.dither && s.tool !== 'fill' && !R.ditherOn(x, y))) return; px.set(col, (y * w + x) * 4); };
    const stamp = (px: Pixels, x: number, y: number, n: number) => { const o = Math.floor((n - 1) / 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = x - o + i, b = y - o + j; one(px, a, b); if (s.symX) one(px, w - 1 - a, b); if (s.symY) one(px, a, h - 1 - b); if (s.symX && s.symY) one(px, w - 1 - a, h - 1 - b); } };
    const done = (label: string) => { up.current = () => { const d = draft.current; draft.current = null; if (d && R.hash(d) !== R.hash(base)) cur.write(label, d); else setTick((n) => n + 1); }; };
    if (s.tool === 'fill') { if (!inside || (sel && !sel[Y * w + X])) return; const m = R.floodMask(base, w, h, X, Y, s.tolerance, s.contiguous), px = R.clone(base); for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % w, y = Math.floor(i / w); if (!s.dither || R.ditherOn(x, y)) one(px, x, y); } if (R.hash(px) !== R.hash(base)) cur.write('Wypełnienie', px); return; }
    if (s.tool === 'pencil' || s.tool === 'eraser') {
      const pp = s.pixelPerfect && s.brush === 1 && s.tool === 'pencil', pts: [number, number][] = [[X, Y]]; let lx = X, ly = Y;
      draft.current = R.clone(base); stamp(draft.current, X, Y, s.brush); paint();
      drag.current = (x, y) => { const nx = Math.floor(x), ny = Math.floor(y); if (nx === lx && ny === ly) return; if (pp) { R.line(lx, ly, nx, ny, (a, b) => { const q = pts[pts.length - 1]; if (q[0] !== a || q[1] !== b) pts.push([a, b]); }); const d = R.clone(base); for (const q of R.pixelPerfect(pts)) stamp(d, q[0], q[1], 1); draft.current = d; } else R.line(lx, ly, nx, ny, (a, b) => stamp(draft.current!, a, b, s.brush)); lx = nx; ly = ny; paint(); };
      return done(s.tool === 'pencil' ? 'Ołówek' : 'Gumka');
    }
    const shape = (x: number, y: number, e2: { shiftKey: boolean }) => {
      let x1 = Math.floor(x), y1 = Math.floor(y); const d = R.clone(base);
      if (e2.shiftKey) { const dx = x1 - X, dy = y1 - Y, m = Math.max(Math.abs(dx), Math.abs(dy)); if (s.tool === 'line') { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); x1 = X + Math.round(Math.cos(a)) * m; y1 = Y + Math.round(Math.sin(a)) * m; } else { x1 = X + (dx < 0 ? -m : m); y1 = Y + (dy < 0 ? -m : m); } }
      if (s.tool === 'line') R.line(X, Y, x1, y1, (a, b) => stamp(d, a, b, s.brush)); else (s.tool === 'rect' ? R.rect : R.ellipse)(X, Y, x1, y1, s.filled, (a, b) => stamp(d, a, b, 1));
      draft.current = d; paint();
    };
    shape(fx, fy, e); drag.current = shape; done({ line: 'Linia', rect: 'Prostokąt', ellipse: 'Elipsa' }[s.tool as 'line']);
  };
  const startMove = (_e: PE, fx: number, fy: number) => {
    const had = !!get().lifted;
    if (!lift()) return;
    const l = get().lifted!, f = { ...l.f }, z = vr.current.zoom, c = Math.cos(f.angle), n = Math.sin(f.angle), loc = (x: number, y: number) => { const dx = x - f.cx, dy = y - f.cy; return [dx * c + dy * n, -dx * n + dy * c]; }, [lx, ly] = loc(fx, fy), put = (q: Partial<typeof f>) => set({ lifted: { ...l, f: { ...f, ...q } } });
    if (Math.hypot(lx, ly + f.sh / 2 + 24 / z) < 10 / z) { drag.current = (x, y, q) => { let a = Math.atan2(y - f.cy, x - f.cx) + Math.PI / 2; if (q.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); put({ angle: a }); }; return; }
    const hd = HANDLES.find(([p, q]) => Math.abs(lx - p * f.sw / 2) < 8 / z && Math.abs(ly - q * f.sh / 2) < 8 / z);
    if (hd && had) { drag.current = (x, y, q) => { const [a, b] = loc(x, y); let sw = hd[0] ? Math.max(1, Math.round(hd[0] * a + f.sw / 2)) : f.sw, sh = hd[1] ? Math.max(1, Math.round(hd[1] * b + f.sh / 2)) : f.sh; if (q.shiftKey && hd[0] && hd[1]) { const k = Math.max(sw / f.sw, sh / f.sh); sw = Math.max(1, Math.round(f.sw * k)); sh = Math.max(1, Math.round(f.sh * k)); } const ox = hd[0] * (sw - f.sw) / 2, oy = hd[1] * (sh - f.sh) / 2; put({ sw, sh, cx: f.cx + ox * c - oy * n, cy: f.cy + ox * n + oy * c }); }; return; }
    if (had && (Math.abs(lx) > f.sw / 2 + 2 || Math.abs(ly) > f.sh / 2 + 2)) { settle(); return; }
    drag.current = (x, y) => put({ cx: f.cx + Math.round(x - fx), cy: f.cy + Math.round(y - fy) });
  };
  const move = (e: PE) => { const [x, y] = at(e), c: [number, number] = [Math.floor(x), Math.floor(y)]; if (drag.current) drag.current(x, y, e); if (!hover.current || hover.current[0] !== c[0] || hover.current[1] !== c[1]) { hover.current = c; set({ cursor: c[0] >= 0 && c[1] >= 0 && c[0] < w && c[1] < h ? c : null }); } };
  const end = () => { drag.current = null; const u = up.current; up.current = null; u?.(); };

  const clip = s.edit && s.project.character.clips.find((c) => c.id === s.edit!.clipId);
  return <div className="stage" ref={box}>
    <canvas ref={cv} style={{ width: W, height: H, cursor: CURSOR[s.tool] ?? 'crosshair' }} aria-label={`Płótno ${w} na ${h} pikseli, narzędzie ${TOOLS.find((q) => q.id === s.tool)?.label}`} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={() => { draft.current = null; marq.current = null; up.current = null; end(); paint(); }} onPointerLeave={() => { if (!drag.current) { hover.current = null; set({ cursor: null }); } }} onContextMenu={(e) => e.preventDefault()} />
    {clip && <div className="banner"><span>Poprawiasz klatkę <b>{s.edit!.frame + 1}</b> klipu <b data-raw>{clip.name}</b>. Szkielet się nie zmienia.</span><Btn icon={CheckI} label="Zakończ poprawianie" text kind="main" onClick={finishEdit} /></div>}
    {s.lifted && !clip && <div className="banner"><span>Przeciągnij, skaluj uchwytami lub obróć kółkiem u góry.</span><Btn label="Anuluj" text onClick={() => set({ lifted: null })} /><Btn icon={CheckI} label="Zatwierdź" text kind="main" onClick={() => { settle(); setTool('move'); }} /></div>}
    <div className="zoom"><Btn icon={Keyboard} label="Rysuj po współrzędnych" keys={keysOf('points')} onClick={drawByPoints} /><Btn icon={ZoomOut} label="Pomniejsz" onClick={() => zoomAt(0.5)} /><output>{Math.round(v.zoom * 100)}%</output><Btn icon={ZoomIn} label="Powiększ" onClick={() => zoomAt(2)} /><Btn icon={Maximize} label="Dopasuj do okna" keys={keysOf('fit')} onClick={() => set({ view: null })} /></div>
  </div>;
}
const HANDLES: [number, number][] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
