import type { FunctionComponent } from 'react';
import type { AddPanelOptions, DockviewApi, SerializedDockview } from 'dockview-react';
import { PixelCanvas } from '../panels/PixelCanvas';
import { ColorPanel, HistoryPanel, LayersPanel, PreviewPanel, TimelinePanel, ToolsPanel } from '../panels/DrawPanels';
import { CameraPanel, ClipsPanel, RigCanvas, RigProps, RigTimeline, SkeletonPanel, SpatialPanel } from '../panels/RigPanels';
import { EffectsPanel } from '../panels/EffectsPanel';
import { ExportPanel } from '../panels/ExportPanel';
import { tr } from '../i18n/tr';
import { get, loadPref, savePref, set, settle, toast, useStore, type Workspace } from '../store';
import { onWorkspace } from '../actions';

export const PANELS: Record<string, { title: string; view: FunctionComponent }> = {
  tools: { title: 'Narzędzia', view: ToolsPanel }, canvas: { title: 'Płótno', view: PixelCanvas }, color: { title: 'Kolor i paleta', view: ColorPanel }, layers: { title: 'Warstwy', view: LayersPanel }, preview: { title: 'Podgląd 1×', view: PreviewPanel }, history: { title: 'Historia', view: HistoryPanel }, effects: { title: 'Efekty i światło', view: EffectsPanel }, timeline: { title: 'Oś czasu 2D', view: TimelinePanel },
  rig: { title: 'Przygotowanie postaci', view: RigCanvas }, skeleton: { title: 'Szkielet i segmenty', view: SkeletonPanel }, props: { title: 'Właściwości', view: RigProps }, spatial: { title: 'Widok przestrzenny', view: SpatialPanel }, camera: { title: 'Filtry i kamera', view: CameraPanel }, clips: { title: 'Klipy', view: ClipsPanel }, keys: { title: 'Oś czasu szkieletu', view: RigTimeline }, export: { title: 'Eksport', view: ExportPanel },
};
export const WORKSPACES: [Workspace, string][] = [['draw', 'Rysowanie'], ['animate', 'Animacja'], ['rig', 'Szkielet'], ['motion', 'Ruch 3D'], ['export', 'Eksport']];
let api: DockviewApi | null = null, loading = false;

type Dir = 'left' | 'right' | 'above' | 'below' | 'within';
let sizes: [string, 'width' | 'height', number][] = [];
function add(id: string, ref?: string, direction?: Dir, size?: number) {
  if (size) sizes.push([id, direction === 'above' || direction === 'below' ? 'height' : 'width', size]);
  const o = { id, component: id, title: PANELS[id].title, renderer: 'onlyWhenVisible', ...(ref ? { position: { referencePanel: ref, direction } } : {}), ...(size ? (direction === 'above' || direction === 'below' ? { initialHeight: size } : { initialWidth: size }) : {}) };
  api!.addPanel(o as AddPanelOptions);
}
const DEFAULTS: Record<Workspace, () => void> = {
  draw: () => { add('canvas'); add('tools', 'canvas', 'left', 190); add('color', 'canvas', 'right', 280); add('layers', 'color', 'below'); add('preview', 'layers', 'within'); add('history', 'layers', 'within'); add('effects', 'color', 'within'); api!.getPanel('color')?.api.setActive(); api!.getPanel('layers')?.api.setActive(); },
  animate: () => { add('canvas'); add('timeline', 'canvas', 'below', 290); add('tools', 'canvas', 'left', 190); add('color', 'canvas', 'right', 280); add('layers', 'color', 'within'); add('preview', 'color', 'within'); add('effects', 'color', 'within'); api!.getPanel('color')?.api.setActive(); },
  rig: () => { add('rig'); add('skeleton', 'rig', 'left', 280); add('spatial', 'rig', 'right', 420); add('props', 'spatial', 'below', 320); add('camera', 'props', 'within'); api!.getPanel('props')?.api.setActive(); },
  motion: () => { add('spatial'); add('keys', 'spatial', 'below', 300); add('clips', 'spatial', 'left', 250); add('props', 'spatial', 'right', 290); add('camera', 'props', 'within'); add('skeleton', 'clips', 'within'); add('effects', 'camera', 'within'); api!.getPanel('clips')?.api.setActive(); api!.getPanel('camera')?.api.setActive(); },
  export: () => { add('export'); },
};
/** Rozmiary ustawiamy dopiero, gdy okno ma już wymiary; wcześniej zostałyby przeskalowane. */
const fitSizes = (n = 0) => requestAnimationFrame(() => { if (!api) return; if (!api.width && n < 60) return fitSizes(n + 1); for (const [id, k, v] of sizes) api.getPanel(id)?.api.setSize({ [k]: v }); sizes = []; });
/** Tytuły wewnątrz biblioteki dokowania czytają czytniki ekranu, więc też idą za językiem. */
const retitle = () => api?.panels.forEach((p) => p.api.setTitle(tr(PANELS[p.id]?.title ?? p.id)));
useStore.subscribe((s, o) => { if (s.lang !== o.lang) retitle(); });
const load = (data: SerializedDockview | null, ws: Workspace) => {
  if (!api) return;
  loading = true; sizes = [];
  try { api.clear(); if (data) api.fromJSON(data); else DEFAULTS[ws](); if (!api.panels.length) DEFAULTS[ws](); }
  catch { api.clear(); DEFAULTS[ws](); } // zapis z innej wersji programu
  retitle(); loading = false;
  if (sizes.length) fitSizes();
};
const store = () => { if (api && !loading) savePref(`layout3.${get().workspace}`, api.toJSON()); };
let timer = 0;
export function attach(a: DockviewApi) { api = a; a.onDidLayoutChange(() => { if (loading) return; clearTimeout(timer); timer = window.setTimeout(store, 250); }); load(loadPref<SerializedDockview | null>(`layout3.${get().workspace}`, null), get().workspace); }
onWorkspace((w) => { if (w === get().workspace) return; settle(); clearTimeout(timer); store();
  const from = get().workspace;
  set({ workspace: w, playing: null, ...(w === 'export' ? { exportSource: (from === 'motion' || from === 'rig') && get().project.character.clips.length ? 'clips' as const : '2d' as const } : {}) }); load(loadPref<SerializedDockview | null>(`layout3.${w}`, null), w); });
export const resetLayout = () => { load(null, get().workspace); store(); toast('Przywrócono domyślny układ tego trybu.'); };
export const isOpen = (id: string) => !!api?.getPanel(id);
export function togglePanel(id: string) { const p = api?.getPanel(id); if (p) p.api.close(); else if (api) api.addPanel({ id, component: id, title: tr(PANELS[id].title), floating: { width: 320, height: 380, x: 120, y: 80 } } as AddPanelOptions); }
export function floatPanel(id: string) { const p = api?.getPanel(id); if (p) api!.addFloatingGroup(p, { width: 320, height: 380 }); }
/* własne układy użytkownika */
export type Saved = { name: string; ws: Workspace; data: SerializedDockview };
export const savedLayouts = () => loadPref<Saved[]>('layouts', []);
export function saveLayout(name: string) { if (!api) return; savePref('layouts', [...savedLayouts().filter((l) => l.name !== name), { name, ws: get().workspace, data: api.toJSON() }]); toast(`Zapisano układ „${name}”.`); }
export function useLayout(l: Saved) { if (l.ws !== get().workspace) { store(); set({ workspace: l.ws, playing: null }); } load(l.data, l.ws); store(); }
export const deleteLayout = (name: string) => savePref('layouts', savedLayouts().filter((l) => l.name !== name));
