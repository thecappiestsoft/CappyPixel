/** Rysowanie po współrzędnych: „2,3 10,3; 4,4 8,8” → grupy punktów. Średnik zaczyna nową figurę. */
export type Pt = [number, number];
export function parsePoints(text: string): Pt[][] | null {
  const out: Pt[][] = [];
  for (const part of text.split(';')) {
    if (!part.trim()) continue;
    const n = part.match(/-?\d+/g)?.map(Number) ?? [];
    if (!n.length || n.length % 2 || /[^\d\s,.()x×-]/i.test(part)) return null;
    out.push(Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]));
  }
  return out.length ? out : null;
}
