import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, Trash2 } from 'lucide-react';
import { FX, newEffect } from '../core/effects';
import type { Effect, EffectType } from '../core/types';
import { commit, set, useStore } from '../store';
import { Btn, Check, Sec, Select, Slider } from '../ui/bits';

const TYPES = Object.keys(FX) as EffectType[];
export function EffectsPanel() {
  const s = useStore(), p = s.project, list = p.effects, [id, setId] = useState<string | null>(null), cur = list.find((e) => e.id === id) ?? list[0];
  const motion = s.workspace === 'motion' || s.workspace === 'rig';
  const change = (label: string, fn: (l: Effect[]) => Effect[], key = '') => commit(label, (q) => ({ ...q, effects: fn(q.effects) }), key);
  const patch = (e: Effect, v: Partial<Effect>) => change('Zmiana efektu', (l) => l.map((x) => (x.id === e.id ? { ...x, ...v } : x)), `fx${e.id}${Object.keys(v)}`);
  const add = (type: EffectType) => { const e = newEffect(type, motion ? 'character' : s.layerId); change('Nowy efekt', (l) => [...l, e]); setId(e.id); };
  const move = (e: Effect, d: number) => change('Kolejność efektów', (l) => { const i = l.findIndex((x) => x.id === e.id), a = l.filter((x) => x.id !== e.id); a.splice(i + d, 0, e); return a; });
  const where = (e: Effect) => (e.target === 'character' ? 'Postać 3D' : e.target === '*' ? 'Cały obraz 2D' : p.layers.find((l) => l.id === e.target)?.name ?? 'Usunięta warstwa'), i = cur ? list.indexOf(cur) : -1;
  return <div className="panel col scroll">
    <Sec title="Dodaj efekt"><div className="chips">{TYPES.map((t) => <Btn key={t} label={FX[t].label} text onClick={() => add(t)} />)}</div><p className="muted">Efekty nie zmieniają rysunku. Możesz je wyłączyć lub usunąć w każdej chwili.</p></Sec>
    {list.length > 0 && <Sec title="Efekty w projekcie"><ul className="list">{list.map((e) => <li key={e.id} className={`item ${e === cur ? 'on' : ''}`} onClick={() => setId(e.id)}><Btn icon={e.on ? Eye : EyeOff} label={e.on ? 'Wyłącz efekt' : 'Włącz efekt'} onClick={() => patch(e, { on: !e.on })} /><Btn label={FX[e.type].label} text on={e === cur} onClick={() => setId(e.id)} /><small className="name">{where(e)}</small><Btn icon={Trash2} label="Usuń efekt" onClick={() => change('Usunięcie efektu', (l) => l.filter((x) => x.id !== e.id))} /></li>)}</ul>
      <Check label="Pokazuj efekty w edytorze 2D" title="Wyłącz, aby rysować na oryginalnych kolorach. Eksport zawsze zawiera włączone efekty." value={s.showFx} onChange={(showFx) => set({ showFx })} /></Sec>}
    {cur && <Sec title={FX[cur.type].label} side={<span className="seg"><Btn icon={ArrowUp} label="Wcześniej w kolejności" disabled={i === 0} onClick={() => move(cur, -1)} /><Btn icon={ArrowDown} label="Później w kolejności" disabled={i === list.length - 1} onClick={() => move(cur, 1)} /><Btn icon={RotateCcw} label="Przywróć ustawienia efektu" onClick={() => patch(cur, { v: newEffect(cur.type, '').v })} /></span>}>
      <Select label="Działa na" value={cur.target} options={[['character', 'Postać 3D'], ['*', 'Cały obraz 2D'], ...p.layers.map((l): [string, string] => [l.id, l.name])]} onChange={(target) => patch(cur, { target })} />
      {FX[cur.type].color && <label className="num"><span>Kolor</span><input type="color" value={cur.color} onChange={(e) => patch(cur, { color: e.target.value })} /></label>}
      {FX[cur.type].params.map((q) => (q.check ? <Check key={q.key} label={q.label} value={!!cur.v[q.key]} onChange={(v) => patch(cur, { v: { ...cur.v, [q.key]: v ? 1 : 0 } })} /> : <Slider key={q.key} label={q.label} min={q.min} max={q.max} step={q.step} unit={q.unit} value={cur.v[q.key]} onChange={(v) => patch(cur, { v: { ...cur.v, [q.key]: v } })} />))}</Sec>}</div>;
}
