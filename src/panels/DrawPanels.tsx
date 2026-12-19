import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { ArrowDown, ArrowUp, BoxSelect, Brush, Circle, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, Eraser, Eye, EyeOff, FlipHorizontal2, FlipVertical2, FolderOpen, FolderPlus, Grid3x3, Hand, Image, Layers, Lock, LockOpen, Merge, Move, PaintBucket, Pause, Pencil, Pipette, Play, Plus, Repeat, Slash, Square, Trash2, WandSparkles, X, type LucideIcon } from 'lucide-react';
import { celKey, composite } from '../core/project';
import { gpl } from '../core/export';
import type { Layer } from '../core/types';
import { commit, jumpHistory, patchLayer, selectFrame, selectLayer, set, setTool, target, useStore, type Tool } from '../store';
import { addFrame, addGroup, addLayer, download, duplicateLayer, keysOf, loadPalette, mergeDown, moveFrame, moveLayer, pickFile, removeFrame, removeLayer, safeName, TOOLS } from '../actions';
import { toast } from '../store';
import { Btn, Check, CmdBtn, Empty, Name, Num, Select, Slider, Thumb } from '../ui/bits';

export const TOOL_ICON: Record<Tool, LucideIcon> = { pencil: Pencil, eraser: Eraser, line: Slash, rect: Square, ellipse: Circle, fill: PaintBucket, picker: Pipette, marquee: BoxSelect, wand: WandSparkles, move: Move, hand: Hand };
const GROUPS: [string, Tool[]][] = [['Rysowanie', ['pencil', 'eraser', 'fill', 'picker']], ['Kształty', ['line', 'rect', 'ellipse']], ['Zaznaczanie', ['marquee', 'wand', 'move', 'hand']]];

export function ToolsPanel() {
  const { tool } = useStore();
  return <div className="panel tools">{GROUPS.map(([name, list]) => <div key={name} role="group" aria-label={name}><h3>{name}</h3><div className="toolgrid">{list.map((id) => { const t = TOOLS.find((x) => x.id === id)!, I = TOOL_ICON[id]; return <button type="button" key={id} className={`tool ${tool === id ? 'on' : ''}`} aria-pressed={tool === id} title={`${t.label} (${keysOf(id)}). ${t.hint}`} onClick={() => setTool(id)}><I size={20} aria-hidden /><span>{t.label}</span><kbd>{keysOf(id)}</kbd></button>; })}</div></div>)}</div>;
}
/** Pasek ustawień pokazuje tylko to, co dotyczy wybranego narzędzia. */
export function ToolOptions() {
  const s = useStore(), t = TOOLS.find((x) => x.id === s.tool)!, I = TOOL_ICON[s.tool], paint = ['pencil', 'eraser', 'line', 'rect', 'ellipse', 'fill'].includes(s.tool);
  return <div className="options" role="toolbar" aria-label="Ustawienia narzędzia"><strong><I size={16} aria-hidden />{t.label}</strong>
    {['pencil', 'eraser', 'line'].includes(s.tool) && <Slider label="Rozmiar" min={1} max={32} value={s.brush} onChange={(brush) => set({ brush })} unit=" px" />}
    {s.tool === 'pencil' && <Check label="Gładka linia" title="Usuwa schodkowe narożniki z linii o grubości 1 px" value={s.pixelPerfect} onChange={(pixelPerfect) => set({ pixelPerfect })} />}
    {(s.tool === 'rect' || s.tool === 'ellipse') && <Check label="Wypełniony" value={s.filled} onChange={(filled) => set({ filled })} />}
    {(s.tool === 'fill' || s.tool === 'wand') && <><Slider label="Tolerancja" max={128} value={s.tolerance} onChange={(tolerance) => set({ tolerance })} /><Check label="Tylko stykające się" value={s.contiguous} onChange={(contiguous) => set({ contiguous })} /></>}
    {paint && <Check label="Dithering" title="Rysuje co drugi piksel w szachownicę" value={s.dither} onChange={(dither) => set({ dither })} />}
    {paint && s.tool !== 'fill' && <span className="seg"><Btn icon={FlipHorizontal2} label="Symetria pozioma (lewa i prawa)" on={s.symX} onClick={() => set({ symX: !s.symX })} /><Btn icon={FlipVertical2} label="Symetria pionowa (góra i dół)" on={s.symY} onClick={() => set({ symY: !s.symY })} /></span>}
    {(s.tool === 'move' || s.selection) && <span className="seg"><CmdBtn id="flipsh" icon={FlipHorizontal2} /><CmdBtn id="flipsv" icon={FlipVertical2} /></span>}
    {s.selection && <><CmdBtn id="crop" text="Kadruj" /><CmdBtn id="none" text="Usuń zaznaczenie" /></>}
    <span className="hint">{t.hint}</span>
    <span className="seg end"><CmdBtn id="grid" icon={Grid3x3} on={s.grid} /><CmdBtn id="onion" icon={Layers} on={s.onion.on} /></span></div>;
}

/* ---- kolor i paleta ---- */
const toHsv = (hex: string): [number, number, number] => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return [d ? 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, M ? d / M : 0, M]; };
const fromHsv = (h: number, s: number, v: number) => '#' + [5, 3, 1].map((n) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); }).join('');
export function ColorPanel() {
  const s = useStore(), [hsv, setHsv] = useState(() => toHsv(s.color)), [txt, setTxt] = useState(s.color), p = s.project.palette;
  useEffect(() => { setTxt(s.color); setHsv((o) => (fromHsv(...o) === s.color ? o : toHsv(s.color))); }, [s.color]);
  const put = (a: [number, number, number]) => { setHsv(a); set({ color: fromHsv(...a) }); };
  const sv = (e: PE<HTMLDivElement>) => { if (!(e.buttons & 1)) return; const r = e.currentTarget.getBoundingClientRect(), q = (n: number) => Math.min(1, Math.max(0, n)); e.currentTarget.setPointerCapture(e.pointerId); put([hsv[0], q((e.clientX - r.left) / r.width), 1 - q((e.clientY - r.top) / r.height)]); };
  const setPal = (label: string, colors: string[]) => commit(label, (q) => ({ ...q, palette: { ...q.palette, colors } }));
  return <div className="panel color">
    <div className="sv" style={{ background: `linear-gradient(transparent,#000),linear-gradient(90deg,#fff,hsl(${hsv[0]} 100% 50%))` }} onPointerDown={sv} onPointerMove={sv}><i style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: s.color }} /></div>
    <input className="hue" type="range" min={0} max={359} value={Math.round(hsv[0])} aria-label="Odcień" onChange={(e) => put([+e.target.value, hsv[1] || 0.7, hsv[2] || 0.8])} />
    <div className="row"><span className="pair"><i title="Kolor główny (lewy przycisk)" style={{ background: s.color, opacity: s.alpha / 255 }} /><i title="Drugi kolor (prawy przycisk)" style={{ background: s.color2 }} /></span><CmdBtn id="swap" icon={Repeat} />
      <input className="hex" aria-label="Kod koloru" value={txt} spellCheck={false} maxLength={7} onChange={(e) => { setTxt(e.target.value); const m = /^#?([0-9a-f]{6})$/i.exec(e.target.value); if (m) set({ color: `#${m[1].toLowerCase()}` }); }} onBlur={() => setTxt(s.color)} /></div>
    <Slider label="Krycie" max={255} value={s.alpha} onChange={(alpha) => set({ alpha })} />
    <header className="sub"><h3>{p.name}</h3><span className="seg"><Btn icon={Plus} label="Dodaj kolor do palety" onClick={() => (p.colors.includes(s.color) ? toast('Ten kolor już jest w palecie.') : setPal('Nowy kolor palety', [...p.colors, s.color]))} /><Btn icon={Trash2} label="Usuń bieżący kolor z palety" disabled={!p.colors.includes(s.color)} onClick={() => setPal('Usunięcie koloru palety', p.colors.filter((c) => c !== s.color))} />
      <Btn icon={FolderOpen} label="Wczytaj paletę (.hex, .gpl, .pal)" onClick={() => void pickFile('.hex,.gpl,.pal,.txt').then((f) => f && loadPalette(f)).catch((e: Error) => toast(e.message, 'error'))} /><Btn icon={Download} label="Zapisz paletę (.gpl)" onClick={() => download(`${safeName(p.name)}.gpl`, gpl(p.name, p.colors), 'text/plain')} /></span></header>
    <div className="swatches">{p.colors.map((c) => <button type="button" key={c} style={{ background: c }} className={c === s.color ? 'on' : ''} title={`${c}. Prawy przycisk ustawia drugi kolor.`} aria-label={`Kolor ${c}`} onClick={() => set({ color: c, alpha: 255 })} onContextMenu={(e) => { e.preventDefault(); set({ color2: c }); }} />)}</div>
    <Check label="Rysuj tylko kolorami z palety" title="Dotyczy rysowania oraz renderu postaci" value={p.locked} onChange={(locked) => commit('Blokada palety', (q) => ({ ...q, palette: { ...q.palette, locked } }))} />
  </div>;
}

/* ---- warstwy ---- */
export function LayersPanel() {
  const s = useStore(), p = s.project, cur = p.layers.find((l) => l.id === s.layerId)!, i = p.layers.indexOf(cur), [over, setOver] = useState<string | null>(null);
  const row = (l: Layer) => <li key={l.id} className={`item ${l.id === s.layerId ? 'on' : ''} ${over === l.id ? 'over' : ''}`} draggable onDragStart={(e) => e.dataTransfer.setData('text/x-layer', l.id)} onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-layer')) { e.preventDefault(); setOver(l.id); } }} onDragLeave={() => setOver(null)} onDrop={(e) => { setOver(null); const id = e.dataTransfer.getData('text/x-layer'); if (id) { e.preventDefault(); moveLayer(id, p.layers.findIndex((x) => x.id === l.id)); } }} onClick={() => selectLayer(l.id)}>
    <Btn icon={l.visible ? Eye : EyeOff} label={l.visible ? 'Ukryj warstwę' : 'Pokaż warstwę'} onClick={() => patchLayer(l.id, { visible: !l.visible })} /><Thumb px={p.cels[celKey(l.id, s.frameId)]} w={p.width} h={p.height} size={28} /><Name value={l.name} onChange={(name) => patchLayer(l.id, { name })} />{l.reference && <small>szkic</small>}<Btn icon={l.locked ? Lock : LockOpen} label={l.locked ? 'Odblokuj warstwę' : 'Zablokuj warstwę'} on={l.locked} onClick={() => patchLayer(l.id, { locked: !l.locked })} /></li>;
  if (s.edit) return <Empty text="Poprawiasz gotową klatkę klipu, która ma jedną warstwę. Warstwy projektu wrócą po zakończeniu poprawiania." />;
  const top = [...p.layers].reverse(), seen = new Set<string>();
  return <div className="panel col"><div className="bar"><Btn icon={Plus} label="Nowa warstwa" text="Dodaj" kind="main" onClick={addLayer} /><Btn icon={Copy} label="Duplikuj warstwę" onClick={duplicateLayer} /><Btn icon={ArrowUp} label="Wyżej" disabled={i === p.layers.length - 1} onClick={() => moveLayer(cur.id, i + 1)} /><Btn icon={ArrowDown} label="Niżej" disabled={i === 0} onClick={() => moveLayer(cur.id, i - 1)} /><Btn icon={Merge} label="Scal z warstwą niżej" onClick={mergeDown} /><Btn icon={FolderPlus} label="Nowa grupa z bieżącą warstwą" onClick={addGroup} /><Btn icon={Trash2} label="Usuń warstwę" onClick={removeLayer} /></div>
    <ul className="list">{top.flatMap((l) => {
      const g = p.groups.find((x) => x.id === l.groupId);
      if (!g) return [row(l)];
      if (seen.has(g.id)) return [];
      seen.add(g.id);
      const patch = (v: Partial<typeof g>, label = 'Grupa') => commit(label, (q) => ({ ...q, groups: q.groups.map((x) => (x.id === g.id ? { ...x, ...v } : x)) }));
      return [<li key={g.id} className="item group"><Btn icon={g.collapsed ? ChevronRight : ChevronDown} label={g.collapsed ? 'Rozwiń grupę' : 'Zwiń grupę'} onClick={() => patch({ collapsed: !g.collapsed })} /><Btn icon={g.visible ? Eye : EyeOff} label={g.visible ? 'Ukryj grupę' : 'Pokaż grupę'} onClick={() => patch({ visible: !g.visible })} /><Name value={g.name} onChange={(name) => patch({ name })} /><Btn icon={X} label="Rozwiąż grupę" onClick={() => commit('Rozwiązanie grupy', (q) => ({ ...q, groups: q.groups.filter((x) => x.id !== g.id), layers: q.layers.map((x) => (x.groupId === g.id ? { ...x, groupId: null } : x)) }))} /></li>, ...(g.collapsed ? [] : top.filter((x) => x.groupId === g.id).map((x) => <div className="nest" key={x.id}>{row(x)}</div>))];
    })}</ul>
    <div className="foot"><Slider label="Krycie warstwy" value={Math.round(cur.opacity * 100)} unit="%" onChange={(v) => patchLayer(cur.id, { opacity: v / 100 })} />{p.groups.length > 0 && <Select label="Grupa" value={cur.groupId ?? ''} options={[['', 'Bez grupy'], ...p.groups.map((g): [string, string] => [g.id, g.name])]} onChange={(v) => patchLayer(cur.id, { groupId: v || null })} />}<Check label="Szkic (nie trafia do eksportu)" value={cur.reference} onChange={(reference) => patchLayer(cur.id, { reference })} /></div></div>;
}

/* ---- oś czasu 2D ---- */
export function TimelinePanel() {
  const s = useStore(), p = s.project, i = p.frames.findIndex((f) => f.id === s.frameId), f = p.frames[i], on = s.playing === '2d', r = p.range;
  const dur = (id: string | null, duration: number) => commit('Czas klatki', (q) => ({ ...q, frames: q.frames.map((x) => (!id || x.id === id ? { ...x, duration } : x)) }), `dur${id}`);
  const sel = useRef<HTMLButtonElement>(null); useEffect(() => { void sel.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [s.frameId]);
  return <div className="panel col"><div className="bar"><Btn icon={ChevronLeft} label="Poprzednia klatka" keys={keysOf('prev')} onClick={() => selectFrame(p.frames[(i - 1 + p.frames.length) % p.frames.length].id)} /><Btn icon={on ? Pause : Play} label={on ? 'Zatrzymaj' : 'Odtwórz'} keys={keysOf('play')} kind="main" text onClick={() => set({ playing: on ? null : '2d' })} /><Btn icon={ChevronRight} label="Następna klatka" keys={keysOf('next')} onClick={() => selectFrame(p.frames[(i + 1) % p.frames.length].id)} /><Btn icon={Repeat} label="Pętla" on={p.loop} onClick={() => commit('Pętla', (q) => ({ ...q, loop: !q.loop }))} />
    <span className="sep" /><Btn icon={Plus} label="Nowa klatka" keys={keysOf('addf')} text onClick={() => addFrame(false)} /><Btn icon={Copy} label="Duplikuj klatkę" keys={keysOf('dupf')} onClick={() => addFrame(true)} /><Btn icon={ChevronLeft} label="Przesuń klatkę w lewo" disabled={!i} text="Wcześniej" onClick={() => moveFrame(f.id, -1)} /><Btn icon={ChevronRight} label="Przesuń klatkę w prawo" disabled={i === p.frames.length - 1} text="Później" onClick={() => moveFrame(f.id, 1)} /><Btn icon={Trash2} label="Usuń klatkę" onClick={removeFrame} />
    <span className="sep" /><Num label="Klatka" unit="ms" min={10} max={10000} step={10} value={f.duration} onChange={(v) => dur(f.id, v)} /><Num label="Wszystkie" unit="FPS" min={1} max={60} value={1000 / f.duration} onChange={(v) => dur(null, Math.round(1000 / v))} />
    <span className="sep" /><Num label="Zakres od" min={1} max={p.frames.length} value={(r?.[0] ?? 0) + 1} onChange={(v) => commit('Zakres', (q) => ({ ...q, range: [v - 1, Math.max(v - 1, r?.[1] ?? q.frames.length - 1)] }), 'range')} /><Num label="do" min={1} max={p.frames.length} value={(r?.[1] ?? p.frames.length - 1) + 1} onChange={(v) => commit('Zakres', (q) => ({ ...q, range: [Math.min(v - 1, r?.[0] ?? 0), v - 1] }), 'range')} />{r && <Btn icon={X} label="Cała animacja" onClick={() => commit('Zakres', (q) => ({ ...q, range: null }))} />}</div>
    <div className="scroll"><table className="tl"><thead><tr><th>Klatki</th>{p.frames.map((x, n) => <td key={x.id} className={r && (n < r[0] || n > r[1]) ? 'out' : ''}><button type="button" ref={x.id === s.frameId ? sel : undefined} className={`frame ${x.id === s.frameId ? 'on' : ''}`} aria-label={`Klatka ${n + 1}, ${x.duration} ms`} aria-pressed={x.id === s.frameId} onClick={() => selectFrame(x.id)}><Thumb px={composite(p, x.id)} w={p.width} h={p.height} size={44} /><span>{n + 1}</span></button></td>)}</tr></thead>
      <tbody>{[...p.layers].reverse().map((l) => <tr key={l.id} className={l.id === s.layerId ? 'on' : ''}><th data-raw onClick={() => selectLayer(l.id)}>{l.name}</th>{p.frames.map((x, n) => <td key={x.id}><button type="button" className={`cel ${x.id === s.frameId && l.id === s.layerId ? 'on' : ''} ${p.cels[celKey(l.id, x.id)] ? 'full' : ''}`} aria-label={`${l.name}, klatka ${n + 1}${p.cels[celKey(l.id, x.id)] ? '' : ', pusta'}`} onClick={() => { selectLayer(l.id); selectFrame(x.id); }} /></td>)}</tr>)}</tbody></table></div>
    <div className="bar low"><Check label="Onion skin" value={s.onion.on} onChange={(v) => set({ onion: { ...s.onion, on: v } })} />{s.onion.on && <><Num label="Wstecz" min={0} max={5} value={s.onion.prev} onChange={(v) => set({ onion: { ...s.onion, prev: v } })} /><Num label="W przód" min={0} max={5} value={s.onion.next} onChange={(v) => set({ onion: { ...s.onion, next: v } })} /><Slider label="Krycie" value={Math.round(s.onion.opacity * 100)} unit="%" onChange={(v) => set({ onion: { ...s.onion, opacity: v / 100 } })} /></>}</div></div>;
}

export function PreviewPanel() {
  const s = useStore(), [k, setK] = useState('1'), t = target(s), px = s.edit ? t.pixels : composite(s.project, s.frameId, { effects: true }), r = useRef<HTMLCanvasElement>(null);
  useEffect(() => { r.current!.getContext('2d')!.putImageData(new ImageData(px, t.w, t.h), 0, 0); });
  return <div className="panel col"><div className="bar"><Select label="Skala" value={k} options={[['1', '1×'], ['2', '2×'], ['3', '3×'], ['4', '4×']]} onChange={setK} /><Check label="Jednolite tło" value={s.bg === 'solid'} onChange={(v) => set({ bg: v ? 'solid' : 'checker' })} />{s.bg === 'solid' && <input type="color" aria-label="Kolor tła" value={s.bgColor} onChange={(e) => set({ bgColor: e.target.value })} />}</div><div className="pv"><canvas ref={r} width={t.w} height={t.h} className={s.bg === 'checker' ? 'chk' : ''} style={{ width: t.w * +k, height: t.h * +k, background: s.bg === 'solid' ? s.bgColor : undefined }} /></div></div>;
}
export function HistoryPanel() {
  const { past, future } = useStore(), all = [...past, ...future], end = useRef<HTMLLIElement>(null);
  useEffect(() => { void end.current?.scrollIntoView({ block: 'nearest' }); }, [past.length]);
  return <div className="panel col"><ul className="list hist"><li ref={past.length ? undefined : end}><button type="button" className={past.length ? '' : 'on'} onClick={() => jumpHistory(0)}><Image size={14} aria-hidden />Otwarcie projektu</button></li>{all.map((h, i) => <li key={i} ref={i === past.length - 1 ? end : undefined}><button type="button" className={`${i === past.length - 1 ? 'on' : ''} ${i >= past.length ? 'undone' : ''}`} onClick={() => jumpHistory(i + 1)}><Brush size={14} aria-hidden />{h.label}</button></li>)}</ul></div>;
}
