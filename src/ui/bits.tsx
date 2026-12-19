import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Pixels } from '../core/types';
import { cmd, keysOf } from '../actions';

export function Btn({ icon: I, label, text, on, onClick, kind = '', disabled, keys }: { icon?: LucideIcon; label: string; text?: boolean | string; on?: boolean; onClick: () => void; kind?: '' | 'main' | 'danger'; disabled?: boolean; keys?: string }) {
  return <button type="button" className={`btn ${kind} ${on ? 'on' : ''} ${text ? '' : 'ico'}`} title={keys ? `${label} (${keys})` : label} aria-label={label} aria-pressed={on} disabled={disabled} onClick={onClick}>{I && <I size={16} aria-hidden />}{text && <span>{text === true ? label : text}</span>}</button>;
}
export function CmdBtn({ id, icon, text, kind, on, disabled }: { id: string; icon?: LucideIcon; text?: boolean | string; kind?: 'main'; on?: boolean; disabled?: boolean }) { const c = cmd(id); return <Btn icon={icon} label={c.label} keys={keysOf(id)} text={text} kind={kind} on={on} disabled={disabled} onClick={() => void c.run()} />; }

/** Pole liczbowe: przyjmuje wartość dopiero, gdy jest poprawna, i przycina ją do zakresu. */
export function Num({ label, value, onChange, min = -9999, max = 9999, step = 1, unit, hide }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; hide?: boolean }) {
  const r = (v: number) => String(Math.round(v * 100) / 100), [t, setT] = useState(r(value)), focus = useRef(false);
  useEffect(() => { if (!focus.current) setT(r(value)); }, [value]);
  return <label className="num">{!hide && <span>{label}</span>}<input type="number" aria-label={label} title={label} value={t} min={min} max={max} step={step} onFocus={() => { focus.current = true; }} onBlur={() => { focus.current = false; setT(r(value)); }}
    onChange={(e) => { setT(e.target.value); const v = e.target.valueAsNumber; if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v))); }} />{unit && <i>{unit}</i>}</label>;
}
export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, unit = '' }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  return <label className="slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /><output>{Math.round(value * 100) / 100}{unit}</output></label>;
}
export const Check = ({ label, value, onChange, title }: { label: string; value: boolean; onChange: (v: boolean) => void; title?: string }) => <label className="check" title={title}><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
export function Select<T extends string>({ label, value, options, onChange, hide }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; hide?: boolean }) { return <label className="sel">{!hide && <span>{label}</span>}<select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>; }
/** fold: rzadziej używane ustawienia, domyślnie zwinięte. */
export const Sec = ({ title, children, side, fold }: { title: string; children: ReactNode; side?: ReactNode; fold?: boolean }) => fold ? <details className="sec"><summary>{title}</summary><div className="sec">{side}{children}</div></details> : <section className="sec"><header><h3>{title}</h3>{side}</header>{children}</section>;
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => <div className="empty"><p>{text}</p>{children}</div>;

/** Nazwa edytowana w miejscu: dwuklik lub F2. */
export function Name({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [ed, setEd] = useState(false);
  if (!ed) return <span data-raw className="name" tabIndex={0} title={`${value} (dwuklik lub F2 zmienia nazwę)`} onDoubleClick={() => setEd(true)} onKeyDown={(e) => { if (e.key === 'F2') setEd(true); }}>{value}</span>;
  const done = (v: string) => { setEd(false); if (v.trim() && v !== value) onChange(v.trim()); };
  return <input className="name" autoFocus defaultValue={value} aria-label="Nazwa" onClick={(e) => e.stopPropagation()} onFocus={(e) => e.target.select()} onBlur={(e) => done(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') done(e.currentTarget.value); if (e.key === 'Escape') setEd(false); }} />;
}
export function toCanvas(px: Pixels, w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(new ImageData(px, w, h), 0, 0); return c; }
export function Thumb({ px, w, h, size }: { px: Pixels | undefined; w: number; h: number; size: number }) {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const x = r.current!.getContext('2d')!; x.clearRect(0, 0, w, h); if (px) x.putImageData(new ImageData(px, w, h), 0, 0); }, [px, w, h]);
  const k = size / Math.max(w, h);
  return <span className="thumb chk" style={{ width: size, height: size }}><canvas ref={r} width={w} height={h} style={{ width: w * k, height: h * k }} /></span>;
}
export function useSize(ref: RefObject<HTMLElement | null>): [number, number] {
  const [s, set] = useState<[number, number]>([0, 0]);
  useEffect(() => { const o = new ResizeObserver(([e]) => set([Math.floor(e.contentRect.width), Math.floor(e.contentRect.height)])); o.observe(ref.current!); return () => o.disconnect(); }, [ref]);
  return s;
}
/** Przygotowuje canvas do ostrego rysowania w pikselach CSS. */
export function prep(c: HTMLCanvasElement, w: number, h: number) { const d = devicePixelRatio || 1; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext('2d')!; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false; return x; }
let tile: HTMLCanvasElement | null = null;
/** Pola szachownicy pokrywają się z siatką pikseli obrazu (z = powiększenie). */
export function checker(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, z = 1) {
  let k = z; while (k < 16) k *= 2;
  if (!tile) { tile = document.createElement('canvas'); tile.width = tile.height = 16; const t = tile.getContext('2d')!; t.fillStyle = '#8d93a1'; t.fillRect(0, 0, 16, 16); t.fillStyle = '#7b818f'; t.fillRect(0, 0, 8, 8); t.fillRect(8, 8, 8, 8); }
  x.save(); x.translate(X, Y); x.scale(k / 8, k / 8); x.fillStyle = x.createPattern(tile, 'repeat')!; x.fillRect(0, 0, (w * 8) / k, (h * 8) / k); x.restore();
}
