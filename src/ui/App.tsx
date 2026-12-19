import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { DockviewReact, type IDockviewPanelHeaderProps } from 'dockview-react';
import { Bone, Box, Check as CheckI, Download, Film, LayoutDashboard, Moon, Pencil, Redo2, Search, Sun, Trash2, Undo2, X, type LucideIcon } from 'lucide-react';
import { COMMANDS, go, keysOf, onKey, openFile, type Command } from '../actions';
import { deserialize, serialize } from '../core/project';
import { tr } from '../i18n/tr';
import { currentClip, get, openProject, savePref, set, switchLang, toast, useStore, type Workspace } from '../store';
import { ToolOptions } from '../panels/DrawPanels';
import { attach, deleteLayout, isOpen, PANELS, resetLayout, savedLayouts, saveLayout, togglePanel, useLayout, WORKSPACES } from './dock';
import { Btn, CmdBtn } from './bits';
import { Shortcuts } from './Shortcuts';

const WS_ICON: Record<Workspace, LucideIcon> = { draw: Pencil, animate: Film, rig: Bone, motion: Box, export: Download };
const components = Object.fromEntries(Object.entries(PANELS).map(([k, p]) => [k, function Panel() { useStore((s) => s.lang); const V = p.view; return <V />; }]));
const applyLayout = useLayout;

/* ---- autozapis w IndexedDB: przywraca pracę po zamknięciu karty lub awarii ---- */
const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('kapixel', 1); r.onupgradeneeded = () => r.result.createObjectStore('auto'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db(); return new Promise<T>((ok, no) => { const t = d.transaction('auto', mode), r = fn(t.objectStore('auto')); t.oncomplete = () => { ok(r.result); d.close(); }; t.onerror = t.onabort = () => { no(t.error); d.close(); }; }); };
function useAutosave() {
  useEffect(() => {
    let timer = 0, stop = false, off = () => {};
    const write = async () => { const p = get().project; try { const data = await serialize(p); await tx('readwrite', (s) => s.put({ data, dirty: get().dirty }, 'last')); if (get().project === p) set({ saved: 'ok' }); } catch { set({ saved: 'error' }); } };
    void (async () => {
      try { const r = await tx<{ data: Uint8Array<ArrayBuffer>; dirty: boolean } | undefined>('readonly', (s) => s.get('last')); if (r && !stop) openProject(await deserialize(r.data), r.dirty); } catch (e) { toast(`Nie udało się przywrócić autozapisu: ${(e as Error).message}`, 'error'); }
      if (stop) return;
      off = useStore.subscribe((s, o) => { if (s.project !== o.project || s.dirty !== o.dirty) { if (s.saved !== 'saving') set({ saved: 'saving' }); clearTimeout(timer); timer = window.setTimeout(() => void write(), 800); } });
    })();
    const hide = () => { if (get().saved === 'saving') { clearTimeout(timer); void write(); } };
    document.addEventListener('visibilitychange', hide);
    return () => { stop = true; off(); clearTimeout(timer); document.removeEventListener('visibilitychange', hide); };
  }, []);
}
/** Jeden zegar odtwarzania dla obu osi czasu. */
function usePlayback() {
  const playing = useStore((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let t = 0;
    const step = () => {
      const s = get(); let wait = 100;
      if (playing === '2d') { const p = s.project, r = p.range ?? [0, p.frames.length - 1], i = p.frames.findIndex((f) => f.id === s.frameId); let n = i + 1; if (n > r[1] || n < r[0]) { if (!p.loop && n > r[1]) { set({ playing: null }); return; } n = r[0]; } set({ frameId: p.frames[n].id }); wait = p.frames[n].duration; }
      else { const c = currentClip(s); if (!c) { set({ playing: null }); return; } const n = s.time + 1; if (n >= c.length && !c.loop) { set({ playing: null }); return; } set({ time: n % c.length }); wait = 1000 / c.fps; }
      t = window.setTimeout(step, wait);
    };
    const s = get(); // klip bez pętli zatrzymany na końcu rusza od początku
    if (playing === 'rig') { const c = currentClip(s); if (c && s.time >= c.length - 1) set({ time: 0 }); } else { const p = s.project, r = p.range ?? [0, p.frames.length - 1]; if (!p.loop && s.frameId === p.frames[r[1]].id) set({ frameId: p.frames[r[0]].id }); }
    t = window.setTimeout(step, playing === 'rig' ? 1000 / (currentClip(s)?.fps ?? 12) : s.project.frames.find((f) => f.id === s.frameId)!.duration);
    return () => clearTimeout(t);
  }, [playing]);
}

const Tab = ({ api }: IDockviewPanelHeaderProps) => { useStore((s) => s.lang); const title = PANELS[api.id]?.title ?? api.title; return <div className="tab" title="Przeciągnij, aby przenieść panel">{title}<button type="button" aria-label={`Zamknij panel ${title}`} title="Zamknij panel" onPointerDown={(e) => e.stopPropagation()} onClick={() => api.close()}><X size={13} aria-hidden /></button></div>; };
const MENUS = ['Plik', 'Edycja', 'Obraz', 'Animacja', 'Postać', 'Widok'];
function Menus() {
  const [open, setOpen] = useState<string | null>(null), ref = useRef<HTMLElement>(null), [, force] = useState(0);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(null); }; addEventListener('pointerdown', f, true); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', f); }; }, [open]);
  const item = (key: string, label: string, run: () => unknown, keys?: string, checked?: boolean) => <button type="button" role="menuitem" key={key} onClick={() => { setOpen(null); void run(); }}>{checked !== undefined && <span className="tick">{checked && <CheckI size={14} aria-hidden />}</span>}<span>{label}</span>{keys && <kbd>{keys}</kbd>}</button>;
  return <nav className="menus" ref={ref} aria-label="Menu główne">{[...MENUS, 'Układ'].map((m) => <div key={m} className="menu"><button type="button" aria-haspopup="menu" aria-expanded={open === m} onClick={() => setOpen(open === m ? null : m)} onPointerEnter={() => open && setOpen(m)}>{m}</button>{open === m && <div className="drop" role="menu">{m !== 'Układ' ? COMMANDS.filter((c) => c.group === m && c.id !== 'redo2').map((c) => item(c.id, c.label, c.run, keysOf(c.id))) : <>
    <h4>Panele</h4>{Object.entries(PANELS).map(([id, p]) => item(id, p.title, () => togglePanel(id), undefined, isOpen(id)))}<hr />
    {item('save', 'Zapisz ten układ…', () => set({ dialog: { title: 'Zapisz układ paneli', ok: 'Zapisz układ', fields: [{ key: 'name', label: 'Nazwa układu', type: 'text', value: tr(`Mój układ ${savedLayouts().length + 1}`) }], submit: ((v: { name: string }) => v.name.trim() && saveLayout(v.name.trim())) as never } }))}
    {savedLayouts().map((l) => <div className="pairrow" key={l.name}>{item(l.name, l.name, () => applyLayout(l))}<Btn icon={Trash2} label={`Usuń układ ${l.name}`} onClick={() => { deleteLayout(l.name); force((n) => n + 1); }} /></div>)}{item('reset', 'Przywróć domyślny układ', resetLayout)}</>}</div>}</div>)}</nav>;
}
function CommandPalette() {
  const [q, setQ] = useState(''), [i, setI] = useState(0), norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
  const list = useMemo(() => { const w = norm(q).split(/\s+/); return COMMANDS.filter((c) => c.id !== 'cmd' && c.id !== 'redo2' && w.every((x) => norm(`${tr(c.group)} ${tr(c.label)} ${c.label}`).includes(x))).slice(0, 40); }, [q]);
  const run = (c?: Command) => { if (c) { set({ palette: false }); void c.run(); } };
  return <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && set({ palette: false })}><div className="cmdk" role="dialog" aria-label="Wyszukaj polecenie"><input autoFocus role="combobox" aria-expanded aria-controls="cmds" placeholder="Wpisz nazwę narzędzia lub polecenia" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={(e) => { if (e.key === 'Escape') set({ palette: false }); if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(list.length - 1, i + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter') { e.preventDefault(); run(list[i]); } }} />
    <ul id="cmds" role="listbox">{list.map((c, n) => <li key={c.id} role="option" aria-selected={n === i} ref={n === i ? (el) => { void el?.scrollIntoView({ block: 'nearest' }); } : undefined} className={n === i ? 'on' : ''} onPointerMove={() => setI(n)} onClick={() => run(c)}><small>{c.group}</small>{c.label}{keysOf(c.id) && <kbd>{keysOf(c.id)}</kbd>}</li>)}{!list.length && <li className="muted">Nie ma takiego polecenia.</li>}</ul></div></div>;
}
function DialogBox() {
  const d = useStore((s) => s.dialog)!, ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget), v: Record<string, unknown> = {}; for (const x of d.fields ?? []) v[x.key] = x.type === 'check' ? f.has(x.key) : x.type === 'number' ? Math.round(Number(f.get(x.key))) : String(f.get(x.key)); set({ dialog: null }); d.submit(v as never); };
  return <dialog ref={ref} onCancel={() => set({ dialog: null })} aria-label={d.title}><form onSubmit={submit}><h2>{d.title}</h2>{d.text && <p>{d.text}</p>}{d.fields?.map((f) => f.type === 'check' ? <label key={f.key} className="check"><input type="checkbox" name={f.key} defaultChecked={f.value as boolean} />{f.label}</label> : <label key={f.key} className="field"><span>{f.label}</span>{f.type === 'select' ? <select name={f.key} defaultValue={f.value as string}>{f.options!.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select> : <input name={f.key} type={f.type} required defaultValue={f.value as string} min={f.min} max={f.max} />}</label>)}<footer><Btn label="Anuluj" text onClick={() => set({ dialog: null })} /><button type="submit" className={`btn ${d.danger ? 'danger' : 'main'}`}><span>{d.ok}</span></button></footer></form></dialog>;
}
export function App() {
  useAutosave(); usePlayback();
  const s = useStore(), p = s.project, w = s.edit ? `${p.camera.outW} × ${p.camera.outH}` : `${p.width} × ${p.height}`;
  useEffect(() => { document.documentElement.dataset.theme = s.theme; document.documentElement.lang = s.lang; savePref('theme', s.theme); }, [s.theme]);
  useEffect(() => { document.title = `${s.dirty ? '• ' : ''}${p.name} – Kapixel`; }, [s.dirty, p.name]);
  useEffect(() => { addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey); }, []);
  const theme = useMemo(() => ({ name: 'kapixel', className: 'dockview-theme-kapixel', gap: 6, colorScheme: s.theme, dndTabIndicator: 'line' as const }), [s.theme]);
  return <div className="app" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); openFile(f).catch((x: Error) => toast(x.message, 'error')); } }}>
    <header className="top"><img src="./icon.svg" width={30} height={30} alt="" /><h1>Kapixel</h1><Menus /><span className="seg"><CmdBtn id="undo" icon={Undo2} disabled={!s.past.length && !s.lifted} /><CmdBtn id="redo" icon={Redo2} disabled={!s.future.length} /></span>
      <button type="button" className="find" onClick={() => set({ palette: true })}><Search size={15} aria-hidden /><span>Szukaj polecenia</span><kbd>{keysOf('cmd')}</kbd></button><button type="button" className="btn lang" lang={s.lang === 'pl' ? 'en' : 'pl'} title={s.lang === 'pl' ? 'Switch to English' : 'Zmień język na polski'} onClick={() => switchLang(s.lang === 'pl' ? 'en' : 'pl')}><span>{s.lang === 'pl' ? 'EN' : 'PL'}</span></button><Btn icon={s.theme === 'dark' ? Sun : Moon} label={s.theme === 'dark' ? 'Jasny motyw' : 'Ciemny motyw'} onClick={() => set({ theme: s.theme === 'dark' ? 'light' : 'dark' })} /></header>
    <div className="modes"><div className="tabs" role="tablist" aria-label="Tryb pracy">{WORKSPACES.map(([id, n], i) => { const I = WS_ICON[id]; return <button type="button" key={id} role="tab" aria-selected={s.workspace === id} title={`${n} (${keysOf(`w${i + 1}`)})`} onClick={() => go(id)}><I size={17} aria-hidden /><span>{n}</span></button>; })}</div>{(s.workspace === 'draw' || s.workspace === 'animate') && <ToolOptions />}</div>
    <main><DockviewReact components={components} defaultTabComponent={Tab} theme={theme} onReady={(e) => attach(e.api)} /></main>
    <footer className="status"><span title="Nazwa projektu"><span data-raw>{p.name}</span>{s.dirty ? ' (niezapisany w pliku)' : ''}</span><span>{w} px</span>{s.cursor && <span>X {s.cursor[0]}, Y {s.cursor[1]}</span>}<span className={s.saved === 'error' ? 'bad' : ''}>{s.saved === 'ok' ? 'Autozapis gotowy' : s.saved === 'saving' ? 'Autozapis…' : 'Autozapis nie działa, zapisz projekt do pliku'}</span><a href="https://cappysoft.pl" target="_blank" rel="noopener">© 2026 CappySoft.pl</a></footer>
    <div className="toasts" role="status">{s.toasts.map((t) => <div key={t.id} className={t.kind}>{t.text}</div>)}</div>
    {s.palette && <CommandPalette />}{s.shortcuts && <Shortcuts />}{s.dialog && <DialogBox key={s.dialog.title} />}
    <LayoutHint /></div>;
}
/** Jednorazowa podpowiedź o przestawianiu paneli. */
function LayoutHint() {
  const [on, setOn] = useState(() => { try { return !localStorage.getItem('kapixel.hint'); } catch { return false; } });
  if (!on) return null;
  return <aside className="tip"><LayoutDashboard size={20} aria-hidden /><div><b>Ułóż panele po swojemu</b><p>Przeciągnij kartę panelu do krawędzi, aby go przypiąć, albo na inną kartę, aby je połączyć. Zamknięte panele otworzysz w menu Układ.</p></div><span><Btn label="Zobacz kapibary" text onClick={() => { savePref('hint', 1); setOn(false); void COMMANDS.find((c) => c.id === 'sample')!.run(); }} /><Btn label="Zaczynam rysować" text kind="main" onClick={() => { savePref('hint', 1); setOn(false); }} /></span></aside>;
}
