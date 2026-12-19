import { useEffect, useMemo, useRef, useState } from 'react';
import { Braces, Download, FileArchive, Film, Image, TriangleAlert } from 'lucide-react';
import { composite } from '../core/project';
import { checkShots, drawSheet, encodeGIF, encodePNG, metadata, zip, type Shot } from '../core/export';
import type { ExportProfile, Project } from '../core/types';
import { hash } from '../core/raster';
import { commit, renderClip, set, toast, useStore, type State } from '../store';
import { clipShot, download, safeName } from '../actions';
import { turned } from './RigPanels';
import { Btn, Check, Empty, Num, Sec, Select } from '../ui/bits';

const pad = (n: number) => String(n).padStart(3, '0');
function shotsOf(p: Project, source: State['exportSource'], ids: string[] | null): Shot[] {
  const base = safeName(p.name);
  if (source === '2d') { const r = p.range ?? [0, p.frames.length - 1]; return p.frames.slice(r[0], r[1] + 1).map((f, i) => ({ name: `${base}_${pad(i)}`, clip: base, index: i, duration: f.duration, w: p.width, h: p.height, pixels: composite(p, f.id, { effects: true }) })); }
  return p.character.clips.filter((c) => !ids || ids.includes(c.id)).flatMap((c) => Array.from({ length: c.length }, (_, i) => ({ name: `${safeName(c.name)}_${pad(i)}`, clip: c.name, index: i, duration: Math.round(1000 / c.fps), ...clipShot(p, c.id, i) })));
}
export function ExportPanel() {
  const s = useStore(), p = s.project, e = p.exportProfile, clips = p.character.clips, [bounds, setBounds] = useState(true), [busy, setBusy] = useState(false), cv = useRef<HTMLCanvasElement>(null);
  const source = clips.length ? s.exportSource : '2d', shots = useMemo(() => shotsOf(p, source, s.exportClips), [p, source, s.exportClips]), { sheet, pixels } = useMemo(() => drawSheet(shots, e), [shots, e]);
  const checks = useMemo(() => {
    const o = checkShots(shots, sheet, e.scale);
    if (source === 'clips') { const old = clips.filter((c) => !s.exportClips || s.exportClips.includes(c.id)).flatMap((c) => Object.keys(c.overrides).filter((f) => +f < c.length && hash(renderClip(p, c, +f)) !== c.overrides[+f].baseHash).map((f) => `${c.name} ${+f + 1}`)); if (old.length) o.push({ level: 'warn', text: `Ręczne poprawki starsze niż zmiany szkieletu, kamery lub efektów: ${old.join(', ')}.` }); }
    if (source === 'clips' && turned(p.camera)) o.push({ level: 'warn', text: 'Kamera jest obrócona lub przybliżona. Aby postać wyglądała jak na rysunku, kliknij „Na wprost” w trybie Ruch 3D.' });
    if (shots.some((q) => q.pixels.some((v, i) => i % 4 === 3 && v > 0 && v < 255))) o.push({ level: 'warn', text: 'Są półprzezroczyste piksele, na przykład z cienia lub poświaty. PNG je zachowa, ale w GIF będą pełne albo znikną.' });
    return o;
  }, [shots, sheet, e.scale, source, clips, p, s.exportClips]);
  useEffect(() => {
    const c = cv.current; if (!c) return; c.width = sheet.w; c.height = sheet.h; const x = c.getContext('2d')!; x.putImageData(new ImageData(pixels, sheet.w, sheet.h), 0, 0);
    if (bounds) { x.strokeStyle = 'rgba(255,93,143,.9)'; for (const f of sheet.frames) x.strokeRect(f.x + .5, f.y + .5, f.w - 1, f.h - 1); }
  }, [sheet, pixels, bounds]);
  const put = (v: Partial<ExportProfile>) => commit('Ustawienia eksportu', (q) => ({ ...q, exportProfile: { ...q.exportProfile, ...v } }), 'export'), name = safeName(p.name);
  const run = (fn: () => Promise<string>) => () => { setBusy(true); fn().then((m) => toast(m)).catch((x: Error) => toast(`Eksport się nie udał: ${x.message}`, 'error')).finally(() => setBusy(false)); };
  const loops = source === '2d' ? { [name]: p.loop } : Object.fromEntries(clips.map((c) => [c.name, c.loop])), json = () => JSON.stringify(metadata(name, sheet, e.scale, loops), null, 2);
  const scaled = (q: Shot) => { const r = drawSheet([q], { ...e, columns: 1, padding: 0, margin: 0 }); return encodePNG(r.pixels, r.sheet.w, r.sheet.h); };
  const off = busy || !shots.length;
  return <div className="export"><div className="panel col scroll opts">
    <Sec title="Co eksportować"><span className="seg wide"><Btn label="Klatki z edytora" text="Animacja 2D" on={source === '2d'} onClick={() => set({ exportSource: '2d' })} /><Btn label="Klipy postaci" text="Klipy postaci" on={source === 'clips'} disabled={!clips.length} onClick={() => set({ exportSource: 'clips' })} /></span>
      {source === 'clips' && clips.map((c) => <Check key={c.id} label={`${c.name} (${c.length} kl.)`} value={!s.exportClips || s.exportClips.includes(c.id)} onChange={(v) => { const cur = s.exportClips ?? clips.map((x) => x.id); set({ exportClips: v ? [...cur, c.id] : cur.filter((x) => x !== c.id) }); }} />)}</Sec>
    <Sec title="Układ arkusza"><div className="grid2"><Num label="Kolumny (0 = auto)" min={0} max={256} value={e.columns} onChange={(v) => put({ columns: Math.round(v) })} /><Select label="Skala" value={String(e.scale)} options={[1, 2, 3, 4, 6, 8].map((n): [string, string] => [String(n), `${n}×`])} onChange={(v) => put({ scale: +v })} /><Num label="Odstęp" min={0} max={64} value={e.padding} onChange={(v) => put({ padding: Math.round(v) })} /><Num label="Margines" min={0} max={64} value={e.margin} onChange={(v) => put({ margin: Math.round(v) })} /><Num label="Komórka szer. (0 = auto)" min={0} max={1024} value={e.cellW} onChange={(v) => put({ cellW: Math.round(v) })} /><Num label="Komórka wys. (0 = auto)" min={0} max={1024} value={e.cellH} onChange={(v) => put({ cellH: Math.round(v) })} /></div></Sec>
    <Sec title="Kontrola przed eksportem">{checks.length ? <ul className="issues">{checks.map((c) => <li key={c.text} className={c.level}><TriangleAlert size={14} aria-hidden />{c.text}</li>)}</ul> : <p className="muted">Wszystko w porządku.</p>}</Sec>
    <Sec title="Zapisz"><div className="stack">
      <Btn icon={Download} label="Arkusz PNG i metadane JSON (ZIP)" text kind="main" disabled={off} onClick={run(async () => { download(`${name}-arkusz.zip`, zip([{ name: `${name}.png`, data: await encodePNG(pixels, sheet.w, sheet.h) }, { name: `${name}.json`, data: new TextEncoder().encode(json()) }]), 'application/zip'); return 'Zapisano arkusz i metadane.'; })} />
      <Btn icon={Image} label="Sam arkusz PNG" text disabled={off} onClick={run(async () => { download(`${name}.png`, await encodePNG(pixels, sheet.w, sheet.h), 'image/png'); return 'Zapisano arkusz.'; })} />
      <Btn icon={Braces} label="Same metadane JSON" text disabled={off} onClick={run(async () => { download(`${name}.json`, json(), 'application/json'); return 'Zapisano metadane.'; })} />
      <Btn icon={FileArchive} label="Sekwencja PNG (ZIP)" text disabled={off} onClick={run(async () => { const used = new Map<string, number>(); download(`${name}-klatki.zip`, zip(await Promise.all(shots.map(async (q) => { const n = used.get(q.name) ?? 0; used.set(q.name, n + 1); return { name: `${source === 'clips' ? `${safeName(q.clip)}/` : ''}${q.name}${n ? `-${n}` : ''}.png`, data: await scaled(q) }; }))), 'application/zip'); return `Zapisano klatki: ${shots.length}.`; })} />
      <Btn icon={Film} label={source === 'clips' ? 'GIF, osobny dla każdego klipu' : 'GIF'} text disabled={off} onClick={run(async () => { const g = new Map<string, Shot[]>(); for (const q of shots) g.set(q.clip, [...(g.get(q.clip) ?? []), q]); let red = false; const out = [...g].map(([n, l]) => { const r = encodeGIF(l, e.scale, loops[n] ?? true); red ||= r.reduced; return { name: `${safeName(n)}.gif`, data: r.data }; }); if (out.length === 1) download(out[0].name, out[0].data, 'image/gif'); else download(`${name}-gif.zip`, zip(out), 'application/zip'); return red ? 'Zapisano GIF. Kolory ograniczono do 255 na klatkę.' : 'Zapisano GIF.'; })} />
      <Btn icon={Image} label="Bieżąca klatka PNG" text disabled={busy} onClick={run(async () => { const c = clips.find((x) => x.id === s.clipId), q: Shot = source === 'clips' && c ? { name: `${safeName(c.name)}_${pad(s.time)}`, clip: c.name, index: s.time, duration: 0, ...clipShot(p, c.id, s.time) } : { name: `${name}_${pad(p.frames.findIndex((f) => f.id === s.frameId))}`, clip: name, index: 0, duration: 0, w: p.width, h: p.height, pixels: composite(p, s.frameId, { effects: true }) }; download(`${q.name}.png`, await scaled(q), 'image/png'); return 'Zapisano klatkę.'; })} /></div></Sec></div>
    <div className="sheet"><div className="bar"><b>{sheet.w} × {sheet.h} px</b><span className="muted">{shots.length} kl., {sheet.cols} × {sheet.rows}</span><Check label="Granice klatek" value={bounds} onChange={setBounds} /></div><div className="pv">{shots.length ? <canvas ref={cv} className="chk" style={{ width: sheet.w * Math.max(1, Math.min(4, Math.floor(700 / sheet.w))) }} /> : <Empty text="Wybierz co najmniej jeden klip." />}</div></div></div>;
}
