import { EN_TEXT } from './en';

export type Lang = 'pl' | 'en';
// Vite w trybie deweloperskim ładuje ten moduł dwa razy (raz jako część jsx-runtime), więc język musi być wspólny.
const shared = globalThis as { kapixelLang?: Lang };
const polish = () => (shared.kapixelLang ?? 'pl') === 'pl';
export const setLang = (l: Lang) => { shared.kapixelLang = l; };
export const EN = new Map(EN_TEXT.trim().split('\n').map((l) => l.split(' | ') as [string, string]));
/** Wzory z {0} zamienione na wyrażenia; najdłuższe najpierw, żeby wygrał najdokładniejszy. */
const PATTERNS = [...EN].filter(([k]) => k.includes('{0}')).sort((a, b) => b[0].replace(/\{\d\}/g, '').length - a[0].replace(/\{\d\}/g, '').length)
  .map(([k, v]) => ({ re: new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '([\\s\\S]*?)')}$`), v }));
const cache = new Map<string, string>();

/** Tłumaczy gotowy tekst interfejsu. Nieznany tekst, na przykład nazwa nadana przez użytkownika, zostaje bez zmian. */
export function tr(s: string): string {
  if (polish()) return s;
  const hit = EN.get(s) ?? cache.get(s);
  if (hit !== undefined) return hit;
  const core = s.trim();
  let out = s;
  if (core !== s && core) out = s.replace(core, () => tr(core));
  else if (core) for (const { re, v } of PATTERNS) { const m = re.exec(s); if (m) { out = v.replace(/\{(\d)\}/g, (_, i) => { const a = m[+i + 1]; return EN.get(a) ?? a; }); break; } }
  if (cache.size > 3000) cache.clear();
  cache.set(s, out);
  return out;
}
/** Nazwy nadawane przez program (kości, segmenty): „Udo.P” → „Thigh.R”. */
export function trName(s: string): string {
  if (polish()) return s;
  const m = /^(.*)\.([LP])$/.exec(s);
  return m ? `${tr(m[1])}.${m[2] === 'P' ? 'R' : 'L'}` : tr(s);
}
const PROPS = ['title', 'aria-label', 'placeholder', 'alt'] as const;
/** Wywoływane dla każdego elementu HTML tuż przed utworzeniem; data-raw chroni treść użytkownika. */
export function trProps(type: unknown, props: Record<string, unknown>): Record<string, unknown> {
  if (polish() || typeof type !== 'string') return props;
  const o = { ...props }, c = o.children;
  for (const p of PROPS) if (typeof o[p] === 'string') o[p] = tr(o[p] as string);
  if (!('data-raw' in o)) { if (typeof c === 'string') o.children = tr(c); else if (Array.isArray(c)) o.children = c.map((x) => (typeof x === 'string' ? tr(x) : x)); }
  return o;
}
