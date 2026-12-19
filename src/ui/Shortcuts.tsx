import { useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { COMMANDS, keyName, keysOf, rawKeys, setKeymap } from '../actions';
import { tr } from '../i18n/tr';
import { set, toast, useStore } from '../store';
import { Btn } from './bits';

/** Tych kombinacji przeglądarka nie oddaje stronom, więc skrót by nie zadziałał. */
const TAKEN = ['Ctrl+W', 'Ctrl+T', 'Ctrl+N', 'Ctrl+Shift+W', 'Ctrl+Shift+T', 'Ctrl+Shift+N', 'Alt+F4'];
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');

export function Shortcuts() {
  const keymap = useStore((s) => s.keymap), ref = useRef<HTMLDialogElement>(null), [rec, setRec] = useState<string | null>(null), [q, setQ] = useState(''), close = () => set({ shortcuts: false });
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => {
    if (!rec) return;
    const f = (e: KeyboardEvent) => {
      if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { setRec(null); return; }
      const n = keyName(e);
      if (e.code === 'Space' || n === 'Tab' || n === 'Shift+Tab') { toast('Ten klawisz ma stałą funkcję. Wybierz inny.', 'error'); return; }
      if (TAKEN.includes(n)) { toast(`Skrót ${n} jest zajęty przez przeglądarkę lub system. Wybierz inny.`, 'error'); return; }
      const other = COMMANDS.find((c) => c.id !== rec && rawKeys(c.id) === n);
      setKeymap({ ...keymap, ...(other ? { [other.id]: '' } : {}), [rec]: n });
      if (other) toast(`Skrót ${n} odebrano poleceniu „${other.label}”.`);
      setRec(null);
    };
    addEventListener('keydown', f, true);
    return () => removeEventListener('keydown', f, true);
  }, [rec, keymap]);
  const list = COMMANDS.filter((c) => norm(`${tr(c.group)} ${tr(c.label)} ${c.label} ${keysOf(c.id)}`).includes(norm(q))), groups = [...new Set(list.map((c) => c.group))];
  return <dialog ref={ref} className="keys" aria-label="Skróty klawiszowe" onCancel={(e) => { e.preventDefault(); if (!rec) close(); }}><header><h2>Skróty klawiszowe</h2><Btn icon={X} label="Zamknij" onClick={close} /></header>
    <p>Kliknij skrót i naciśnij nową kombinację. Esc przerywa.</p><input type="text" aria-label="Szukaj skrótu" placeholder="Szukaj polecenia" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="keylist">{groups.map((g) => <section key={g}><h3>{g}</h3>{list.filter((c) => c.group === g).map((c) => <div key={c.id} className="keyrow"><span>{c.label}</span>
      <button type="button" className={`btn ${rec === c.id ? 'main' : ''}`} aria-label={`Zmień skrót: ${c.label}`} onClick={() => setRec(rec === c.id ? null : c.id)}>{rec === c.id ? 'Naciśnij klawisze…' : keysOf(c.id) || 'Brak'}</button>
      <Btn icon={X} label="Usuń skrót" disabled={!rawKeys(c.id)} onClick={() => setKeymap({ ...keymap, [c.id]: '' })} /><Btn icon={RotateCcw} label="Przywróć domyślny skrót" disabled={!(c.id in keymap)} onClick={() => { const m = { ...keymap }; delete m[c.id]; for (const o of COMMANDS) if (c.keys && o.id !== c.id && rawKeys(o.id) === c.keys) m[o.id] = ''; setKeymap(m); }} /></div>)}</section>)}{!list.length && <p>Nie ma takiego polecenia.</p>}</div>
    <footer><Btn label="Przywróć wszystkie domyślne" text disabled={!Object.keys(keymap).length} onClick={() => setKeymap({})} /><Btn label="Gotowe" text kind="main" onClick={close} /></footer></dialog>;
}
