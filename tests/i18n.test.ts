/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { parseSync } from 'rolldown/utils';
import { afterEach, describe, expect, it } from 'vitest';
import { EN, setLang, tr, trName } from '../src/i18n/tr';
import { EN_TEXT } from '../src/i18n/en';
import { capybaraProject } from '../src/core/capybaras';
import { fromTemplate, mirrorBranch, mirrorPose, validate } from '../src/core/rig';

afterEach(() => setLang('pl'));
describe('tłumaczenie', () => {
  it('każdy polski napis w kodzie ma angielski odpowiednik', () => {
    const files = ['src/store.ts', 'src/actions.ts', ...['src/core', 'src/panels', 'src/ui'].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`))], missing = new Set<string>();
    for (const f of files) {
      const walk = (n: any, parent?: any): void => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach((x) => walk(x, parent)); return; }
        let v = '';
        if (n.type === 'Literal' && typeof n.value === 'string') v = n.value.trim();
        if (n.type === 'JSXText') v = n.value.trim();
        if (n.type === 'TemplateLiteral') v = n.quasis.map((q: any, i: number) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join('');
        if ((/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(v) || (n.type === 'JSXText' && /[a-z]{2}/i.test(v))) && !EN.has(v)) missing.add(`${f}: ${v}`);
        for (const k in n) if (k !== 'type') walk(n[k], n);
      };
      walk(parseSync(f, readFileSync(f, 'utf8')).program);
    }
    expect([...missing].filter((m) => !/: (CappyPixel|, pusta|\{0\}, klatka \{1\}\{2\}|\{0\} (góra|łapa|dół)\.\{1\}|(Łydka|Dłoń|Przedramię|Ramię|IK ręka)\.\{0\}|ł|własny|px|© 2026 CappySoft\.pl)$/.test(m))).toEqual([]);
  });
  it('słownik nie ma duplikatów ani zgubionych wstawek', () => {
    const rows = EN_TEXT.trim().split('\n').map((l) => l.split(' | '));
    for (const r of rows) { expect(r.length, r[0]).toBe(2); expect((r[1].match(/\{\d\}/g) ?? []).sort(), r[0]).toEqual((r[0].match(/\{\d\}/g) ?? []).sort()); }
    expect(rows.length).toBe(EN.size);
  });
  it('wstawia wartości i nie rusza nazw użytkownika', () => {
    expect(tr('Zapisano układ „X”.')).toBe('Zapisano układ „X”.'); setLang('en');
    expect(tr('Zapisano układ „Mój”.')).toBe('Saved layout “Mój”.'); expect(tr(' kl.')).toBe(' fr.'); expect(tr('Moja kapibara')).toBe('Moja kapibara'); expect(tr('Szkielet: Czworonóg')).toBe('Skeleton: Quadruped'); expect(trName('Udo.P')).toBe('Thigh.R');
  });
  it('postać po angielsku ma działające lustro i komplet nazw', () => {
    setLang('en');
    const p = capybaraProject(), names = [...p.layers, ...p.character.bones, ...p.character.controls, ...p.character.clips].map((x) => x.name);
    expect(names.filter((n) => /[ąćęłńóśźż]/i.test(n) || n.endsWith('.P'))).toEqual([]); expect(validate(p.character, 64, 56)).toEqual([]);
    const c = { ...p.character, ...fromTemplate('humanoid', { x: 0, y: 0, w: 40, h: 40 }) }, arm = c.bones.find((b) => b.role === 'armUL')!, other = c.bones.find((b) => b.role === 'armUP')!;
    expect(mirrorBranch(c.bones, arm.id, 20)[0].name).toBe(other.name); expect(mirrorPose({ [arm.id]: { rz: 5 } }, c)).toEqual({ [other.id]: { rz: 5 } });
  });
});
