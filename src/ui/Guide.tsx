import { useMemo, type ReactNode } from 'react';
import { ArrowRight, Check as CheckI, RefreshCw, X } from 'lucide-react';
import { cmd, go, addClip, addFrame, insertClip, makeCharacter, refreshCharacter } from '../actions';
import { linkedPixels } from '../core/cut';
import { composite } from '../core/project';
import { hash } from '../core/raster';
import { set, useStore, type State, type Workspace } from '../store';
import { Btn } from './bits';

interface Step { title: string; mode: Workspace; text: string; done: (s: State) => boolean; actions: (s: State) => ReactNode }
const drawn = (s: State) => Object.values(s.project.cels).some((c) => c.some((v, i) => i % 4 === 3 && v > 0));
export const toStep = (guideStep: number, mode: Workspace) => { go(mode); set({ guideStep }); };
const Next = ({ to, mode, label, disabled }: { to: number; mode: Workspace; label: string; disabled?: boolean }) => <Btn icon={ArrowRight} label={label} text kind="main" disabled={disabled} onClick={() => toStep(to, mode)} />;

const CHARACTER: Step[] = [
  { title: 'Narysuj', mode: 'draw', done: drawn, text: 'Narysuj całą postać na płótnie, najlepiej z boku i patrzącą w prawo. Zostaw odstęp między nogami. Możesz też wczytać gotowy obraz.', actions: (s) => <><Btn label="Wczytaj obraz" text onClick={() => void cmd('importl').run()} /><Next to={1} mode="draw" label="Rysunek gotowy" disabled={!drawn(s)} /></> },
  { title: 'Wybierz szkielet', mode: 'draw', done: (s) => s.project.character.bones.length > 0, text: 'Kogo narysowałeś? Program doda kości i sam podzieli rysunek na części. Twój rysunek zostanie bez zmian.', actions: () => <><Btn label="Człowiek" text kind="main" onClick={() => makeCharacter('humanoid')} /><Btn label="Człowiek z dużą głową" text kind="main" onClick={() => makeCharacter('chibi')} /><Btn label="Zwierzę na czterech łapach" text kind="main" onClick={() => makeCharacter('quad')} /></> },
  { title: 'Ustaw stawy', mode: 'rig', done: (s) => s.project.character.clips.length > 0, text: 'Przeciągnij białe punkty tak, aby leżały na stawach: kolanach, łokciach i szyi. Kolorowe części wytną się na nowo same.', actions: () => <Next to={3} mode="motion" label="Stawy na miejscu" /> },
  { title: 'Dodaj ruch', mode: 'motion', done: (s) => s.project.character.clips.length > 0, text: 'Wybierz gotowy ruch. Możesz go potem zmienić, przeciągając kości postaci.', actions: (s) => <>{(['walk', 'run', 'idle', 'jump'] as const).map((k, i) => <Btn key={k} label={['Chód', 'Bieg', 'Bezczynność', 'Skok'][i]} text onClick={() => { addClip(k); set({ playing: 'rig' }); }} />)}<Next to={4} mode="motion" label="Ruch gotowy" disabled={!s.project.character.clips.length} /></> },
  { title: 'Użyj animacji', mode: 'motion', done: () => false, text: 'Wstaw ruch jako klatki na Oś czasu 2D, żeby dorysować tło, albo zapisz go do pliku.', actions: () => <><Btn label="Wstaw do animacji 2D" text onClick={insertClip} /><Btn icon={ArrowRight} label="Przejdź do eksportu" text kind="main" onClick={() => go('export')} /></> },
];
const FRAMES: Step[] = [
  { title: 'Narysuj pierwszą klatkę', mode: 'animate', done: drawn, text: 'Narysuj obrazek na płótnie. To pierwsza klatka animacji.', actions: (s) => <><Btn label="Wczytaj obraz" text onClick={() => void cmd('importl').run()} /><Next to={1} mode="animate" label="Klatka gotowa" disabled={!drawn(s)} /></> },
  { title: 'Dodaj kolejne', mode: 'animate', done: (s) => s.project.frames.length > 1, text: 'Powiel klatkę i zmień w niej coś małego, na przykład przesuń nogę. Powtarzaj. Poprzednia klatka prześwituje na czerwono.', actions: (s) => <><Btn label="Powiel klatkę" text kind="main" onClick={() => { addFrame(true); set((q) => ({ onion: { ...q.onion, on: true } })); }} /><Next to={2} mode="animate" label="Mam już klatki" disabled={s.project.frames.length < 2} /></> },
  { title: 'Odtwórz', mode: 'animate', done: () => false, text: 'Sprawdź ruch. Tempo zmienisz polem FPS na Osi czasu 2D.', actions: (s) => <><Btn label={s.playing ? 'Zatrzymaj' : 'Odtwórz'} text onClick={() => set({ playing: s.playing ? null : '2d' })} /><Next to={3} mode="export" label="Przejdź do eksportu" /></> },
  { title: 'Zapisz', mode: 'export', done: () => false, text: 'Wybierz GIF, jeśli chcesz komuś wysłać animację, albo arkusz PNG do gry.', actions: () => null },
];
export const GUIDES = { character: CHARACTER, frames: FRAMES };

/** Pasek kroków: mówi, co zrobić teraz, i ma przycisk, który to robi. */
export function GuideBar() {
  const s = useStore();
  if (!s.guide || s.edit) return null;
  const steps = GUIDES[s.guide], i = Math.min(s.guideStep, steps.length - 1), cur = steps[i];
  return <section className="guide" aria-label="Przewodnik"><ol>{steps.map((q, n) => <li key={q.title}><button type="button" aria-current={n === i ? 'step' : undefined} className={n < i || q.done(s) ? 'done' : ''} onClick={() => toStep(n, q.mode)}><i>{n !== i && (n < i || q.done(s)) ? <CheckI size={13} aria-hidden /> : n + 1}</i><span>{q.title}</span></button></li>)}</ol>
    <div className="now"><p>{cur.text}</p><span>{s.workspace !== cur.mode && !(i === 1 && s.guide === 'character') && i !== 4 ? <Btn label="Wróć do tego kroku" text kind="main" onClick={() => go(cur.mode)} /> : cur.actions(s)}</span><Btn icon={X} label="Zamknij przewodnik" onClick={() => set({ guide: null })} /></div></section>;
}
/** Pokazuje się, gdy rysunek zmienił się po utworzeniu postaci. */
export function StaleBar() {
  const s = useStore(), p = s.project, on = s.workspace === 'rig' || s.workspace === 'motion';
  const stale = useMemo(() => { if (!on) return false; const px = linkedPixels(p); return !!px && hash(px) !== hash(p.character.source!.pixels); }, [on, p.cels, p.layers, p.frames, p.character.source, p.character.link]); // eslint-disable-line
  if (!stale) return null;
  return <div className="stale"><RefreshCw size={16} aria-hidden /><span>Rysunek zmienił się od czasu utworzenia postaci.</span><Btn label="Zaktualizuj postać" text kind="main" onClick={refreshCharacter} /></div>;
}

const CARDS: [string, string, string, () => void][] = [
  ['Ożyw postać', 'Rysujesz jedną postać, a program ją animuje: chód, bieg, skok.', 'kapixel-a', () => { set({ guide: 'character', guideStep: 0, start: false }); void cmd('new').run(); }],
  ['Animacja klatka po klatce', 'Rysujesz każdą klatkę osobno. Najprostszy sposób na krótki GIF.', 'kapixel-b', () => { set({ guide: 'frames', guideStep: 0, start: false }); void cmd('new').run(); }],
  ['Sam rysunek', 'Puste płótno, bez przewodnika.', 'kapixel-c', () => { set({ guide: null, start: false }); void cmd('new').run(); }],
];
export function StartScreen() {
  const s = useStore(), close = () => set({ start: false }), thumb = drawn(s);
  const px = useMemo(() => composite(s.project, s.frameId), [s.project, s.frameId]);
  return <div className="veil start" onPointerDown={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.key === 'Escape' && close()}><div role="dialog" aria-label="Ekran startowy" className="startbox"><header><img src="./icon.svg" width={56} height={56} alt="" /><div><h2>Co chcesz zrobić?</h2><p>Przewodnik u góry ekranu poprowadzi Cię krok po kroku.</p></div><Btn icon={X} label="Zamknij" onClick={close} /></header>
    <div className="cards">{CARDS.map(([t, d, k, run], i) => <button type="button" key={k} autoFocus={i === 0} onClick={run}><b>{t}</b><span>{d}</span></button>)}</div>
    <h3>Zobacz, jak to działa</h3><div className="cards two"><button type="button" onClick={() => { set({ start: false }); void cmd('steps').run(); }}><b>Kapi krok po kroku</b><span>Gotowy rysunek kapibary. Przechodzisz cały proces: szkielet, stawy, ruch, eksport.</span></button><button type="button" onClick={() => { set({ start: false }); void cmd('sample').run(); }}><b>Kapibary nad stawem</b><span>Skończony projekt: animowana scenka i postać z sześcioma ruchami.</span></button></div>
    <footer><Btn label="Otwórz projekt z pliku" text onClick={() => { set({ start: false }); void cmd('open').run(); }} /><Btn label="Instrukcja" text onClick={() => void cmd('help').run()} />{thumb && px && <Btn label="Wróć do bieżącego projektu" text kind="main" onClick={close} />}</footer></div></div>;
}
