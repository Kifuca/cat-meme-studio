export type AspectRatio = '9:16' | '16:9' | '1:1';

export type TransitionType = 'none' | 'cut' | 'flash' | 'shake';

export type AnimationType =
  | 'none'
  | 'popIn'
  | 'slideLeft'
  | 'slideRight'
  | 'bounce'
  | 'shake'
  | 'zoomIn';

export type SubtitleStyleId = 'classic' | 'emphasis' | 'bubble' | 'banner';

export type BuiltinSlotId = 'worker' | 'boss' | 'shock' | 'cry' | 'smile' | 'chill';

export type SynthPresetId = 'vine-boom' | 'pop' | 'sad-trombone' | 'alert' | 'bgm-chill';

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string; // #rrggbb
  tolerance: number; // 0 - 150
  smoothness: number; // 0 - 60
}

export interface AssetItem {
  id: string;
  name: string;
  kind: 'character' | 'background' | 'sfx' | 'bgm';
  mediaType: 'image' | 'video' | 'audio' | 'svg' | 'synth';
  source: 'builtin' | 'manifest' | 'uploaded' | 'gallery';
  url?: string;
  synthPreset?: SynthPresetId;
  slotId?: BuiltinSlotId;
  galleryId?: string;
  relativePath?: string;
  defaultChromaKey?: Partial<ChromaKeyConfig>;
  mimeType?: string;
}

export interface Character {
  id: string;
  slotId?: BuiltinSlotId;
  name: string;
  defaultAssetId: string;
  subtitleColor: string;
  defaultX: number;
  defaultY: number;
  defaultScale: number;
}

export interface AudioTrack {
  id: string;
  assetId: string;
  name: string;
  startTime: number; // 秒（BGM相对全局，SFX相对分镜起始）
  volume: number; // 0 - 1
  loop?: boolean;
}

export interface SceneBackground {
  type: 'color' | 'gradient' | 'image' | 'video';
  value: string; // hex色值 / linear-gradient(...) / assetId
}

export interface ActorLayer {
  id: string;
  name: string;
  assetId: string;
  characterId?: string;
  x: number; // 0..1 归一化画布坐标
  y: number; // 0..1 归一化画布坐标
  scale: number; // 0.1..3 整体等比缩放
  scaleX?: number; // 0.2..3 横向独立缩放（拉伸/压扁）
  scaleY?: number; // 0.2..3 纵向独立缩放
  rotation: number; // 角度
  flipX: boolean;
  opacity: number; // 0..1
  animation: AnimationType;
  speakingBounce: boolean;
  chromaKey: ChromaKeyConfig;
}

export interface Subtitle {
  id: string;
  text: string;
  speakerId?: string;
  speakerName?: string;
  startTime: number; // 相对当前分镜的秒数
  endTime: number;
  stylePreset: SubtitleStyleId;
  fontSize: number; // 基于 1080 短边的相对像素参考值
  color: string;
  x: number; // 0..1
  y: number; // 0..1
}

export interface Scene {
  id: string;
  name: string;
  duration: number; // 秒
  background: SceneBackground;
  transition: TransitionType;
  layers: ActorLayer[];
  subtitles: Subtitle[];
  sfxTracks: AudioTrack[];
}

export interface ProjectData {
  schemaVersion: 1;
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  backgroundMusic?: AudioTrack;
  assets: AssetItem[];
  characters: Character[];
  scenes: Scene[];
}

export interface SceneTiming {
  scene: Scene;
  sceneIndex: number;
  startTime: number;
  endTime: number;
  localTime: number;
}

let idCounter = 0;

export function createId(prefix = 'id'): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${rand}`;
}

export function createDefaultChromaKey(overrides?: Partial<ChromaKeyConfig>): ChromaKeyConfig {
  return {
    enabled: false,
    color: '#00ff00',
    tolerance: 55,
    smoothness: 18,
    ...overrides,
  };
}

export function createDefaultLayer(partial: Partial<ActorLayer> & { assetId: string; name: string }): ActorLayer {
  return {
    id: createId('layer'),
    x: 0.5,
    y: 0.56,
    scale: 1,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    flipX: false,
    opacity: 1,
    animation: 'popIn',
    speakingBounce: true,
    chromaKey: createDefaultChromaKey(),
    ...partial,
  };
}

export function createDefaultSubtitle(partial: Partial<Subtitle> & { text: string }): Subtitle {
  return {
    id: createId('sub'),
    startTime: 0,
    endTime: 3,
    stylePreset: 'classic',
    fontSize: 44,
    color: '#ffffff',
    x: 0.5,
    y: 0.84,
    ...partial,
  };
}

export function createDefaultScene(partial?: Partial<Scene>): Scene {
  return {
    id: createId('scene'),
    name: '新分镜',
    duration: 3,
    background: {
      type: 'gradient',
      value: 'linear-gradient(160deg, #1e293b 0%, #0f172a 100%)',
    },
    transition: 'cut',
    layers: [],
    subtitles: [],
    sfxTracks: [],
    ...partial,
  };
}

export function getCanvasDimensions(aspectRatio: AspectRatio, quality: 'preview' | '720p' | '1080p' = '720p'): { width: number; height: number } {
  const shortSide = quality === '1080p' ? 1080 : quality === '720p' ? 720 : 540;
  if (aspectRatio === '9:16') {
    return { width: shortSide, height: Math.round((shortSide * 16) / 9) };
  }
  if (aspectRatio === '16:9') {
    return { width: Math.round((shortSide * 16) / 9), height: shortSide };
  }
  return { width: shortSide, height: shortSide };
}

export function getProjectDuration(project: ProjectData): number {
  return project.scenes.reduce((sum, s) => sum + Math.max(0.5, s.duration), 0);
}

export function getSceneAtTime(project: ProjectData, time: number): SceneTiming | null {
  if (project.scenes.length === 0) return null;
  let cursor = 0;
  const total = getProjectDuration(project);
  const clamped = Math.max(0, Math.min(time, Math.max(0, total - 0.0001)));

  for (let i = 0; i < project.scenes.length; i += 1) {
    const scene = project.scenes[i];
    const dur = Math.max(0.5, scene.duration);
    const end = cursor + dur;
    if (clamped < end || i === project.scenes.length - 1) {
      return {
        scene,
        sceneIndex: i,
        startTime: cursor,
        endTime: end,
        localTime: Math.max(0, Math.min(dur, clamped - cursor)),
      };
    }
    cursor = end;
  }
  return null;
}
