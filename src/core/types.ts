/** Model projektu. Bufory pikseli są traktowane jako niezmienne: każda edycja tworzy nową kopię. */
export type Pixels = Uint8ClampedArray<ArrayBuffer>;
export type RGBA = [number, number, number, number];

export interface Layer { id: string; name: string; visible: boolean; locked: boolean; opacity: number; reference: boolean; groupId: string | null }
export interface LayerGroup { id: string; name: string; visible: boolean; collapsed: boolean }
export interface Frame { id: string; duration: number }
export interface Palette { name: string; colors: string[]; locked: boolean }

export interface Segment {
  id: string; name: string; visible: boolean; boneId: string | null;
  /** Przesunięcie całego segmentu w głąb (Z), dodatnie = bliżej widza. */
  z: number;
  pixels: Pixels;
  /** Mapa głębi: połowa grubości każdego piksela, 0 = płaski. */
  depth: Uint8Array;
  /** Zapas pod sąsiednią częścią: widać go dopiero, gdy ruch odsłoni lukę. */
  under?: Uint8Array;
}
export interface Bone {
  id: string; name: string; parentId: string | null;
  /** Punkt obrotu (początek) i koniec kości we współrzędnych sprite'a. */
  x: number; y: number; tx: number; ty: number;
  min: number; max: number; role: string | null;
}
export interface IKControl { id: string; name: string; boneId: string; bend: 1 | -1; pinned: boolean }
export interface BonePose { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number }
export interface IKPose { x: number; y: number; mix: number }
export type AnyPose = Partial<BonePose & IKPose>;
export type Pose = Record<string, AnyPose>;
export type Ease = 'step' | 'linear' | 'in' | 'out' | 'inOut' | 'back';
export interface Key { frame: number; ease: Ease; v: AnyPose }
export interface PixelOverride { w: number; h: number; pixels: Pixels; baseHash: string }
export interface Clip {
  id: string; name: string; category: string; length: number; fps: number; loop: boolean;
  tracks: Record<string, Key[]>; overrides: Record<number, PixelOverride>;
}
export type Style = 'none' | 'c16' | 'c8' | 'c4' | 'handheld' | 'mono' | 'sepia';
export interface Camera {
  yaw: number; pitch: number; zoom: number; persp: number; panX: number; panY: number;
  mode: '2.5d' | 'full'; outW: number; outH: number; snapDeg: number; outline: boolean; outlineColor: string; shade: boolean;
  /** Filtry pixel-art: czysty obrót, łączenie stawów, kolory z rysunku, usuwanie zabłąkanych pikseli, styl. */
  clean: boolean; joints: boolean; ownColors: boolean; tidy: boolean; style: Style;
}
export interface Character {
  source: { w: number; h: number; pixels: Pixels } | null;
  segments: Segment[]; bones: Bone[]; controls: IKControl[]; clips: Clip[];
  /** Części są wycinane automatycznie według kości, dopóki użytkownik nie zmieni ich ręcznie. */
  auto: boolean;
  /** Klatka i warstwy, z których powstała postać. */
  link: { frameId: string; layerIds: string[] } | null;
}
export type EffectType = 'light' | 'shadow' | 'glow' | 'highlight' | 'color' | 'palette' | 'dither';
/** target: 'character', '*' (cały obraz 2D) albo id warstwy. */
export interface Effect { id: string; type: EffectType; on: boolean; target: string; color: string; v: Record<string, number> }
export interface ExportProfile { columns: number; padding: number; margin: number; scale: number; cellW: number; cellH: number }
export interface Project {
  version: number; name: string; width: number; height: number;
  groups: LayerGroup[]; layers: Layer[]; frames: Frame[]; cels: Record<string, Pixels>;
  palette: Palette; loop: boolean; range: [number, number] | null;
  character: Character; camera: Camera; effects: Effect[]; exportProfile: ExportProfile;
}
