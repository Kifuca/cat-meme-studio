import { create } from 'zustand';
import {
  SLOT_DEFAULT_GALLERY_MAP,
  createBuiltinCharacters,
  createGalleryAssetItem,
  createGalleryAssetsForIds,
  galleryAssetId,
} from '../data/builtinCats';
import { createDemoProject } from '../data/demoProject';
import { GALLERY_ITEM_MAP } from '../data/galleryCatalog';
import { findTemplateById } from '../data/templates';
import {
  ensureAssetsLoaded,
  loadLocalManifest,
  matchFilenameToSlot,
} from '../engine/assetLoader';
import { AssetRuntimeMap } from '../engine/renderFrame';
import { parseScriptToScenes } from '../engine/scriptParser';
import {
  ActorLayer,
  AspectRatio,
  AssetItem,
  AudioTrack,
  BuiltinSlotId,
  ChromaKeyConfig,
  ProjectData,
  Scene,
  Subtitle,
  createDefaultChromaKey,
  createDefaultLayer,
  createDefaultScene,
  createDefaultSubtitle,
  createId,
  getProjectDuration,
  getSceneAtTime,
} from '../types/project';
import { mountGalleryFolderFiles, resolveGalleryMedia } from './galleryFolderBridge';
import { mediaStore } from './mediaStore';

const STORAGE_KEY = 'cat_meme_studio_project_v2';
const MAX_HISTORY = 30;

/**
 * 全局运行时媒体资源表（HTMLImageElement / HTMLVideoElement）。
 * 放在 Zustand 状态之外避免不可序列化的 DOM 对象进入快照，
 * 通过 store.assetVersion 触发 Canvas 重绘。
 */
export const runtimeAssetMap: AssetRuntimeMap = new Map();

function cloneProject(project: ProjectData): ProjectData {
  return JSON.parse(JSON.stringify(project)) as ProjectData;
}

/**
 * 持久化到 localStorage 时剥离 uploaded 的临时 blob URL 与 gallery 的大型内嵌 data URL，
 * 防止撑爆 5MB 存储配额；加载时自动按 galleryId 或 IndexedDB 还原。
 */
function saveProjectToLocalStorage(project: ProjectData): void {
  try {
    const serializable: ProjectData = {
      ...project,
      assets: project.assets.map((a) =>
        a.source === 'uploaded' || a.source === 'gallery' ? { ...a, url: undefined } : a
      ),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // 忽略配额或隐私模式报错
  }
}

function isLegacyBannedAsset(asset: AssetItem): boolean {
  return asset.source === 'builtin' || asset.id.startsWith('builtin_') || asset.mediaType === 'synth';
}

/**
 * 清理旧版内置 SVG/合成音效残留，同时为画廊素材（source === 'gallery'）自动还原最新 URL。
 */
function sanitizeProjectData(project: ProjectData): ProjectData {
  const validAssets: AssetItem[] = [];
  const seenIds = new Set<string>();

  for (const raw of project.assets || []) {
    if (isLegacyBannedAsset(raw)) continue;
    if (seenIds.has(raw.id)) continue;
    if (raw.source === 'gallery' || raw.id.startsWith('gallery_')) {
      const gid = raw.galleryId || raw.id.replace(/^gallery_/, '');
      const resolved = resolveGalleryMedia(gid);
      if (resolved) {
        validAssets.push({
          ...raw,
          source: 'gallery',
          galleryId: gid,
          mediaType: resolved.mediaType,
          url: resolved.url,
        });
        seenIds.add(raw.id);
        continue;
      }
    }
    validAssets.push({ ...raw });
    seenIds.add(raw.id);
  }

  // 确保 6 个核心角色槽位对应的默认画廊素材已挂载在 assets 中
  for (const defaultAsset of createGalleryAssetsForIds()) {
    if (!seenIds.has(defaultAsset.id)) {
      validAssets.push(defaultAsset);
      seenIds.add(defaultAsset.id);
    }
  }

  const validAssetIds = new Set(validAssets.map((a) => a.id));

  const characters = (
    Array.isArray(project.characters) && project.characters.length > 0
      ? project.characters
      : createBuiltinCharacters()
  ).map((c) => {
    if (validAssetIds.has(c.defaultAssetId)) return c;
    if (c.slotId) {
      const fallbackId = galleryAssetId(SLOT_DEFAULT_GALLERY_MAP[c.slotId]);
      if (validAssetIds.has(fallbackId)) {
        return { ...c, defaultAssetId: fallbackId };
      }
    }
    return { ...c, defaultAssetId: '' };
  });

  const backgroundMusic =
    project.backgroundMusic && validAssetIds.has(project.backgroundMusic.assetId)
      ? project.backgroundMusic
      : undefined;

  const scenes = project.scenes.map((scene) => {
    let bg = scene.background;
    if ((bg.type === 'image' || bg.type === 'video') && bg.value.startsWith('gallery_')) {
      const gid = bg.value.replace(/^gallery_/, '');
      if (!validAssetIds.has(bg.value)) {
        const created = createGalleryAssetItem(gid);
        if (created) {
          validAssets.push(created);
          validAssetIds.add(created.id);
        }
      }
    }

    return {
      ...scene,
      background: bg,
      layers: scene.layers.map((layer) => {
        if (layer.assetId.startsWith('gallery_') && !validAssetIds.has(layer.assetId)) {
          const gid = layer.assetId.replace(/^gallery_/, '');
          const created = createGalleryAssetItem(gid);
          if (created) {
            validAssets.push(created);
            validAssetIds.add(created.id);
          }
        }
        return {
          ...layer,
          scaleX: layer.scaleX ?? 1,
          scaleY: layer.scaleY ?? 1,
          assetId: validAssetIds.has(layer.assetId) ? layer.assetId : '',
        };
      }),
      sfxTracks: scene.sfxTracks.filter((t) => validAssetIds.has(t.assetId)),
    };
  });

  return {
    ...project,
    backgroundMusic,
    assets: validAssets,
    characters,
    scenes,
  };
}

function loadInitialProject(): ProjectData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectData;
      if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return sanitizeProjectData(parsed);
      }
    }
  } catch {
    // 忽略损坏草稿
  }
  return createDemoProject();
}

export interface FolderImportReport {
  matchedSlots: Array<{ slotId: BuiltinSlotId; filename: string }>;
  addedLibraryCount: number;
  skippedCount: number;
}

interface ProjectStoreState {
  project: ProjectData;
  past: ProjectData[];
  future: ProjectData[];
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  selectedSceneId: string | null;
  selectedLayerId: string | null;
  selectedSubtitleId: string | null;
  assetVersion: number;
  galleryMountVersion: number;
  toast: string | null;
  manifestWarnings: string[];
  initialized: boolean;

  // 初始化
  initWorkspace: () => Promise<void>;

  // 播放与选择
  setCurrentTime: (time: number) => void;
  setIsPlaying: (playing: boolean) => void;
  toggleLoop: () => void;
  selectScene: (sceneId: string, jumpToStart?: boolean) => void;
  selectLayer: (layerId: string | null) => void;
  selectSubtitle: (subtitleId: string | null) => void;
  clearSelection: () => void;
  showToast: (message: string | null) => void;

  // 撤销/重做
  undo: () => void;
  redo: () => void;

  // 项目级属性
  setTitle: (title: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setFps: (fps: number) => void;
  setBackgroundMusic: (assetId: string | null) => void;
  updateBgmVolume: (volume: number) => void;

  // 分镜 CRUD
  addScene: () => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  moveScene: (sceneId: string, direction: -1 | 1) => void;
  updateScene: (sceneId: string, patch: Partial<Scene>, recordHistory?: boolean) => void;

  // 图层 CRUD
  addLayerFromAsset: (assetId: string, characterId?: string) => void;
  updateLayer: (sceneId: string, layerId: string, patch: Partial<ActorLayer>, recordHistory?: boolean) => void;
  deleteLayer: (sceneId: string, layerId: string) => void;
  reorderLayer: (sceneId: string, layerId: string, direction: -1 | 1) => void;

  // 字幕 CRUD
  addSubtitle: (sceneId: string) => void;
  updateSubtitle: (sceneId: string, subtitleId: string, patch: Partial<Subtitle>, recordHistory?: boolean) => void;
  deleteSubtitle: (sceneId: string, subtitleId: string) => void;

  // 音效 CRUD
  addSfxToScene: (sceneId: string, assetId: string) => void;
  removeSfxFromScene: (sceneId: string, trackId: string) => void;
  updateSfxTrack: (sceneId: string, trackId: string, patch: Partial<AudioTrack>) => void;

  // 内置素材画廊交互
  addGalleryItemToScene: (galleryId: string) => Promise<void>;
  setSceneBackgroundFromGallery: (galleryId: string) => Promise<void>;
  bindGalleryItemToCharacterSlot: (characterId: string, galleryId: string) => Promise<void>;
  mountLocalGalleryFolder: (files: FileList | File[]) => Promise<{ matchedItems: number; totalFiles: number }>;

  // 素材上传与替换
  uploadMediaFiles: (files: FileList | File[], kind: AssetItem['kind']) => Promise<AssetItem[]>;
  deleteUploadedAsset: (assetId: string) => Promise<void>;
  replaceCharacterSlotAsset: (characterId: string, file: File) => Promise<void>;
  importAssetFolder: (files: FileList | File[]) => Promise<FolderImportReport>;

  // 模板、剧本与项目导入导出
  applyTemplate: (templateId: string, keepUploadedAssets?: boolean) => void;
  applyScriptText: (rawText: string) => number;
  importProjectJson: (rawJson: string) => { ok: boolean; error?: string };
  exportProjectJson: () => string;
  resetDemoProject: () => void;
}

function detectMediaType(file: File): 'image' | 'video' | 'audio' | null {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(name)) return 'video';
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(name)) return 'audio';
  return null;
}

function getSceneStartTime(project: ProjectData, sceneId: string): number {
  let t = 0;
  for (const s of project.scenes) {
    if (s.id === sceneId) return t;
    t += Math.max(0.5, s.duration);
  }
  return 0;
}

const initialProject = loadInitialProject();

export const useProjectStore = create<ProjectStoreState>((set, get) => {
  const commitProject = (next: ProjectData, recordHistory = true) => {
    const prev = get().project;
    const past = recordHistory
      ? [...get().past.slice(-(MAX_HISTORY - 1)), cloneProject(prev)]
      : get().past;
    saveProjectToLocalStorage(next);
    set({
      project: next,
      past,
      future: recordHistory ? [] : get().future,
    });
  };

  const refreshRuntimeAssets = async (assets: AssetItem[]) => {
    await ensureAssetsLoaded(assets, runtimeAssetMap);
    set((s) => ({ assetVersion: s.assetVersion + 1 }));
  };

  const ensureGalleryAssetInProject = (proj: ProjectData, galleryId: string): AssetItem | null => {
    const id = galleryAssetId(galleryId);
    const existing = proj.assets.find((a) => a.id === id);
    if (existing) {
      const resolved = resolveGalleryMedia(galleryId);
      if (resolved && existing.url !== resolved.url) {
        existing.url = resolved.url;
        existing.mediaType = resolved.mediaType;
        runtimeAssetMap.delete(existing.id);
      }
      return existing;
    }
    const created = createGalleryAssetItem(galleryId);
    if (!created) return null;
    proj.assets.push(created);
    return created;
  };

  let toastTimer: number | null = null;

  return {
    project: initialProject,
    past: [],
    future: [],
    currentTime: 0,
    isPlaying: false,
    loop: true,
    selectedSceneId: initialProject.scenes[0]?.id ?? null,
    selectedLayerId: initialProject.scenes[0]?.layers[0]?.id ?? null,
    selectedSubtitleId: null,
    assetVersion: 0,
    galleryMountVersion: 0,
    toast: null,
    manifestWarnings: [],
    initialized: false,

    showToast: (message) => {
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
        toastTimer = null;
      }
      set({ toast: message });
      if (message) {
        toastTimer = window.setTimeout(() => {
          set({ toast: null });
        }, 3200);
      }
    },

    initWorkspace: async () => {
      if (get().initialized) return;
      set({ initialized: true });

      const current = cloneProject(get().project);

      // 1. 从 IndexedDB 恢复用户已上传素材的 Blob URL
      const storedRecords = await mediaStore.listMedia();
      const assetMap = new Map(current.assets.map((a) => [a.id, a]));

      for (const rec of storedRecords) {
        const blobUrl = URL.createObjectURL(rec.blob);
        const existing = assetMap.get(rec.id);
        if (existing) {
          existing.url = blobUrl;
        } else {
          const restored: AssetItem = {
            ...rec.assetMeta,
            source: 'uploaded',
            url: blobUrl,
          };
          current.assets.push(restored);
          assetMap.set(restored.id, restored);
        }
      }

      // 2. 尝试加载同源 /assets/manifest.json 绑定本地素材包
      const manifestRes = await loadLocalManifest();
      for (const [slotId, override] of Object.entries(manifestRes.characterOverrides)) {
        if (!override) continue;
        const manifestAssetId = `manifest_cat_${slotId}`;
        const char = current.characters.find((c) => c.slotId === slotId);
        const existingManifestAsset = current.assets.find((a) => a.id === manifestAssetId);
        if (existingManifestAsset) {
          existingManifestAsset.url = override.url;
          existingManifestAsset.mediaType = override.mediaType;
          existingManifestAsset.source = 'manifest';
          if (override.name) existingManifestAsset.name = override.name;
          if (override.chromaKey) existingManifestAsset.defaultChromaKey = override.chromaKey;
        } else {
          const created: AssetItem = {
            id: manifestAssetId,
            name: override.name || char?.name || slotId,
            kind: 'character',
            mediaType: override.mediaType,
            source: 'manifest',
            url: override.url,
            slotId: slotId as BuiltinSlotId,
            defaultChromaKey: override.chromaKey,
          };
          current.assets.push(created);
          assetMap.set(created.id, created);
        }

        if (char && !char.defaultAssetId) {
          char.defaultAssetId = manifestAssetId;
        }

        for (const scene of current.scenes) {
          for (const layer of scene.layers) {
            if (char && layer.characterId === char.id && !layer.assetId) {
              layer.assetId = manifestAssetId;
              if (override.chromaKey?.enabled && !layer.chromaKey.enabled) {
                layer.chromaKey = createDefaultChromaKey(override.chromaKey);
              }
            }
          }
        }
      }

      for (const extra of manifestRes.extraAssets) {
        if (!assetMap.has(extra.id)) {
          current.assets.push(extra);
          assetMap.set(extra.id, extra);
        }
      }

      saveProjectToLocalStorage(current);
      set({
        project: current,
        manifestWarnings: manifestRes.warnings,
      });

      await refreshRuntimeAssets(current.assets);
      if (manifestRes.loadedCount > 0) {
        get().showToast(`已从本地素材包自动加载 ${manifestRes.loadedCount} 个资源`);
      }
    },

    setCurrentTime: (time) => {
      const project = get().project;
      const total = getProjectDuration(project);
      const clamped = Math.max(0, Math.min(total, time));
      const timing = getSceneAtTime(project, clamped);
      const nextSceneId = timing?.scene.id ?? get().selectedSceneId;
      const sceneChanged = nextSceneId !== get().selectedSceneId;
      set({
        currentTime: clamped,
        selectedSceneId: nextSceneId,
        ...(sceneChanged ? { selectedLayerId: null, selectedSubtitleId: null } : {}),
      });
    },

    setIsPlaying: (playing) => set({ isPlaying: playing }),

    toggleLoop: () => set((s) => ({ loop: !s.loop })),

    selectScene: (sceneId, jumpToStart = true) => {
      const project = get().project;
      const scene = project.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      set({
        selectedSceneId: sceneId,
        selectedLayerId: null,
        selectedSubtitleId: null,
        ...(jumpToStart ? { currentTime: getSceneStartTime(project, sceneId) } : {}),
      });
    },

    selectLayer: (layerId) => {
      set({
        selectedLayerId: layerId,
        selectedSubtitleId: null,
      });
    },

    selectSubtitle: (subtitleId) => {
      set({
        selectedSubtitleId: subtitleId,
        selectedLayerId: null,
      });
    },

    clearSelection: () => set({ selectedLayerId: null, selectedSubtitleId: null }),

    undo: () => {
      const { past, project, future } = get();
      if (past.length === 0) return;
      const previous = past[past.length - 1];
      saveProjectToLocalStorage(previous);
      set({
        project: previous,
        past: past.slice(0, -1),
        future: [cloneProject(project), ...future.slice(0, MAX_HISTORY - 1)],
        selectedSceneId: previous.scenes[0]?.id ?? null,
        selectedLayerId: null,
        selectedSubtitleId: null,
      });
      void refreshRuntimeAssets(previous.assets);
      get().showToast('已撤销上一步操作');
    },

    redo: () => {
      const { past, project, future } = get();
      if (future.length === 0) return;
      const next = future[0];
      saveProjectToLocalStorage(next);
      set({
        project: next,
        past: [...past, cloneProject(project)],
        future: future.slice(1),
        selectedSceneId: next.scenes[0]?.id ?? null,
        selectedLayerId: null,
        selectedSubtitleId: null,
      });
      void refreshRuntimeAssets(next.assets);
      get().showToast('已重做操作');
    },

    setTitle: (title) => {
      const next = cloneProject(get().project);
      next.title = title;
      commitProject(next, false);
    },

    setAspectRatio: (ratio) => {
      const next = cloneProject(get().project);
      next.aspectRatio = ratio;
      commitProject(next, true);
    },

    setFps: (fps) => {
      const next = cloneProject(get().project);
      next.fps = fps;
      commitProject(next, false);
    },

    setBackgroundMusic: (assetId) => {
      const next = cloneProject(get().project);
      if (!assetId) {
        next.backgroundMusic = undefined;
      } else {
        const asset = next.assets.find((a) => a.id === assetId);
        if (!asset) return;
        next.backgroundMusic = {
          id: createId('bgm'),
          assetId: asset.id,
          name: asset.name,
          startTime: 0,
          volume: next.backgroundMusic?.volume ?? 0.25,
          loop: true,
        };
      }
      commitProject(next, true);
    },

    updateBgmVolume: (volume) => {
      const next = cloneProject(get().project);
      if (!next.backgroundMusic) return;
      next.backgroundMusic.volume = Math.max(0, Math.min(1, volume));
      commitProject(next, false);
    },

    addScene: () => {
      const next = cloneProject(get().project);
      const newScene = createDefaultScene({
        name: `幕${next.scenes.length + 1} · 新分镜`,
        duration: 3,
        transition: 'cut',
      });
      next.scenes.push(newScene);
      commitProject(next, true);
      set({
        selectedSceneId: newScene.id,
        selectedLayerId: null,
        selectedSubtitleId: null,
        currentTime: getSceneStartTime(next, newScene.id),
      });
    },

    duplicateScene: (sceneId) => {
      const next = cloneProject(get().project);
      const idx = next.scenes.findIndex((s) => s.id === sceneId);
      if (idx < 0) return;
      const orig = next.scenes[idx];
      const copy: Scene = {
        ...cloneProject({ ...next, scenes: [orig] }).scenes[0],
        id: createId('scene'),
        name: `${orig.name} 副本`,
        layers: orig.layers.map((l) => ({ ...l, id: createId('layer'), chromaKey: { ...l.chromaKey } })),
        subtitles: orig.subtitles.map((sub) => ({ ...sub, id: createId('sub') })),
        sfxTracks: orig.sfxTracks.map((t) => ({ ...t, id: createId('sfx') })),
      };
      next.scenes.splice(idx + 1, 0, copy);
      commitProject(next, true);
      set({
        selectedSceneId: copy.id,
        selectedLayerId: null,
        selectedSubtitleId: null,
        currentTime: getSceneStartTime(next, copy.id),
      });
    },

    deleteScene: (sceneId) => {
      const next = cloneProject(get().project);
      if (next.scenes.length <= 1) {
        get().showToast('至少需要保留 1 个分镜');
        return;
      }
      const idx = next.scenes.findIndex((s) => s.id === sceneId);
      if (idx < 0) return;
      next.scenes.splice(idx, 1);
      const fallbackScene = next.scenes[Math.max(0, idx - 1)];
      commitProject(next, true);
      set({
        selectedSceneId: fallbackScene.id,
        selectedLayerId: null,
        selectedSubtitleId: null,
        currentTime: getSceneStartTime(next, fallbackScene.id),
      });
    },

    moveScene: (sceneId, direction) => {
      const next = cloneProject(get().project);
      const idx = next.scenes.findIndex((s) => s.id === sceneId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= next.scenes.length) return;
      const [item] = next.scenes.splice(idx, 1);
      next.scenes.splice(targetIdx, 0, item);
      commitProject(next, true);
      set({
        selectedSceneId: item.id,
        currentTime: getSceneStartTime(next, item.id),
      });
    },

    updateScene: (sceneId, patch, recordHistory = true) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      Object.assign(scene, patch);
      if (scene.duration < 0.5) scene.duration = 0.5;
      commitProject(next, recordHistory);
    },

    addLayerFromAsset: (assetId, characterId) => {
      if (!assetId) return;
      const next = cloneProject(get().project);
      const sceneId = get().selectedSceneId ?? next.scenes[0]?.id;
      const scene = next.scenes.find((s) => s.id === sceneId);
      const asset = next.assets.find((a) => a.id === assetId);
      if (!scene || !asset) return;

      const matchedChar =
        (characterId ? next.characters.find((c) => c.id === characterId) : undefined) ??
        next.characters.find(
          (c) =>
            (c.defaultAssetId && c.defaultAssetId === asset.id) ||
            (asset.slotId && c.slotId === asset.slotId)
        );

      const offset = (scene.layers.length % 3) * 0.04;
      const newLayer = createDefaultLayer({
        name: matchedChar?.name ?? asset.name,
        assetId: asset.id,
        characterId: matchedChar?.id,
        x: Math.min(0.85, 0.5 + offset),
        y: Math.min(0.82, 0.56 + offset),
        scale: 0.94,
        scaleX: 1,
        scaleY: 1,
        animation: 'popIn',
        chromaKey: createDefaultChromaKey(
          asset.defaultChromaKey ?? (asset.mediaType === 'video' ? { enabled: true } : undefined)
        ),
      });
      scene.layers.push(newLayer);
      commitProject(next, true);
      set({
        selectedSceneId: scene.id,
        selectedLayerId: newLayer.id,
        selectedSubtitleId: null,
      });
      void refreshRuntimeAssets(next.assets);
    },

    updateLayer: (sceneId, layerId, patch, recordHistory = false) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      const layer = scene?.layers.find((l) => l.id === layerId);
      if (!layer) return;
      Object.assign(layer, patch);
      commitProject(next, recordHistory);
    },

    deleteLayer: (sceneId, layerId) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      scene.layers = scene.layers.filter((l) => l.id !== layerId);
      commitProject(next, true);
      set((s) => ({ selectedLayerId: s.selectedLayerId === layerId ? null : s.selectedLayerId }));
    },

    reorderLayer: (sceneId, layerId, direction) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      const idx = scene.layers.findIndex((l) => l.id === layerId);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= scene.layers.length) return;
      const [item] = scene.layers.splice(idx, 1);
      scene.layers.splice(target, 0, item);
      commitProject(next, true);
    },

    addSubtitle: (sceneId) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      const firstCharId = scene.layers[0]?.characterId;
      const sub = createDefaultSubtitle({
        text: '在这里输入新台词',
        speakerId: firstCharId,
        startTime: 0,
        endTime: Math.max(1, scene.duration),
      });
      scene.subtitles.push(sub);
      commitProject(next, true);
      set({
        selectedSceneId: scene.id,
        selectedSubtitleId: sub.id,
        selectedLayerId: null,
      });
    },

    updateSubtitle: (sceneId, subtitleId, patch, recordHistory = false) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      const sub = scene?.subtitles.find((item) => item.id === subtitleId);
      if (!sub) return;
      Object.assign(sub, patch);
      commitProject(next, recordHistory);
    },

    deleteSubtitle: (sceneId, subtitleId) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      scene.subtitles = scene.subtitles.filter((item) => item.id !== subtitleId);
      commitProject(next, true);
      set((s) => ({
        selectedSubtitleId: s.selectedSubtitleId === subtitleId ? null : s.selectedSubtitleId,
      }));
    },

    addSfxToScene: (sceneId, assetId) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      const asset = next.assets.find((a) => a.id === assetId);
      if (!scene || !asset) return;
      scene.sfxTracks.push({
        id: createId('sfx'),
        assetId: asset.id,
        name: asset.name,
        startTime: 0,
        volume: 0.85,
      });
      commitProject(next, true);
      get().showToast(`已添加音效「${asset.name}」到当前分镜`);
    },

    removeSfxFromScene: (sceneId, trackId) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;
      scene.sfxTracks = scene.sfxTracks.filter((t) => t.id !== trackId);
      commitProject(next, true);
    },

    updateSfxTrack: (sceneId, trackId, patch) => {
      const next = cloneProject(get().project);
      const scene = next.scenes.find((s) => s.id === sceneId);
      const track = scene?.sfxTracks.find((t) => t.id === trackId);
      if (!track) return;
      Object.assign(track, patch);
      commitProject(next, false);
    },

    addGalleryItemToScene: async (galleryId) => {
      const gItem = GALLERY_ITEM_MAP.get(galleryId);
      if (!gItem) return;
      if (gItem.category === 'background') {
        await get().setSceneBackgroundFromGallery(galleryId);
        return;
      }

      const next = cloneProject(get().project);
      const sceneId = get().selectedSceneId ?? next.scenes[0]?.id;
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;

      const asset = ensureGalleryAssetInProject(next, galleryId);
      if (!asset) return;

      const offset = (scene.layers.length % 3) * 0.04;
      const newLayer = createDefaultLayer({
        name: gItem.title,
        assetId: asset.id,
        x: Math.min(0.84, 0.5 + offset),
        y: Math.min(0.82, 0.56 + offset),
        scale: 0.96,
        scaleX: 1,
        scaleY: 1,
        animation: 'popIn',
        chromaKey: createDefaultChromaKey(
          gItem.green
            ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 }
            : { enabled: false }
        ),
      });
      scene.layers.push(newLayer);
      commitProject(next, true);
      set({
        selectedSceneId: scene.id,
        selectedLayerId: newLayer.id,
        selectedSubtitleId: null,
      });
      await refreshRuntimeAssets(next.assets);
      get().showToast(`已加入画廊素材「${gItem.title}」${gItem.green ? '（已自动开启绿幕抠图）' : ''}`);
    },

    setSceneBackgroundFromGallery: async (galleryId) => {
      const gItem = GALLERY_ITEM_MAP.get(galleryId);
      if (!gItem) return;
      const next = cloneProject(get().project);
      const sceneId = get().selectedSceneId ?? next.scenes[0]?.id;
      const scene = next.scenes.find((s) => s.id === sceneId);
      if (!scene) return;

      const asset = ensureGalleryAssetInProject(next, galleryId);
      if (!asset) return;

      scene.background = {
        type: asset.mediaType === 'video' ? 'video' : 'image',
        value: asset.id,
      };
      commitProject(next, true);
      await refreshRuntimeAssets(next.assets);
      get().showToast(`已将当前分镜背景设为「${gItem.title}」`);
    },

    bindGalleryItemToCharacterSlot: async (characterId, galleryId) => {
      const gItem = GALLERY_ITEM_MAP.get(galleryId);
      if (!gItem) return;
      const next = cloneProject(get().project);
      const char = next.characters.find((c) => c.id === characterId);
      if (!char) return;

      const oldAssetId = char.defaultAssetId;
      const asset = ensureGalleryAssetInProject(next, galleryId);
      if (!asset) return;
      char.defaultAssetId = asset.id;

      let updated = 0;
      for (const scene of next.scenes) {
        for (const layer of scene.layers) {
          if (layer.characterId === char.id || (oldAssetId && layer.assetId === oldAssetId)) {
            layer.assetId = asset.id;
            layer.chromaKey = createDefaultChromaKey(
              gItem.green
                ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 }
                : { enabled: false }
            );
            updated += 1;
          }
        }
      }

      commitProject(next, true);
      await refreshRuntimeAssets(next.assets);
      get().showToast(`已将「${gItem.title}」绑定为${char.name}（同步 ${updated} 处图层）`);
    },

    mountLocalGalleryFolder: async (files) => {
      const stats = mountGalleryFolderFiles(files);
      if (stats.matchedItems > 0) {
        const next = cloneProject(get().project);
        for (const asset of next.assets) {
          if (asset.source === 'gallery' && asset.galleryId) {
            const resolved = resolveGalleryMedia(asset.galleryId);
            if (resolved) {
              asset.url = resolved.url;
              asset.mediaType = resolved.mediaType;
              runtimeAssetMap.delete(asset.id);
            }
          }
        }
        commitProject(next, false);
        await refreshRuntimeAssets(next.assets);
        set((s) => ({ galleryMountVersion: s.galleryMountVersion + 1 }));
        get().showToast(`已挂载本地素材库：成功升级 ${stats.matchedItems} 条高清原文件！`);
      } else {
        get().showToast('未匹配到素材画廊原文件，请选择「猫meme素材库」根目录');
      }
      return stats;
    },

    uploadMediaFiles: async (files, kind) => {
      const fileArr = Array.from(files);
      const added: AssetItem[] = [];
      const next = cloneProject(get().project);

      for (const file of fileArr) {
        const mediaType = detectMediaType(file);
        if (!mediaType) continue;
        if ((kind === 'sfx' || kind === 'bgm') && mediaType !== 'audio') continue;
        if ((kind === 'character' || kind === 'background') && mediaType === 'audio') continue;

        const id = createId('upload');
        const blobUrl = URL.createObjectURL(file);
        const isGreenVideo = mediaType === 'video' && kind === 'character';
        const asset: AssetItem = {
          id,
          name: file.name.replace(/\.[^.]+$/, ''),
          kind,
          mediaType,
          source: 'uploaded',
          url: blobUrl,
          mimeType: file.type,
          defaultChromaKey: isGreenVideo ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 } : undefined,
        };

        await mediaStore.saveMedia(id, file, asset);
        next.assets.push(asset);
        added.push(asset);
      }

      if (added.length > 0) {
        commitProject(next, true);
        await refreshRuntimeAssets(next.assets);
        get().showToast(`成功上传 ${added.length} 个本地素材并已缓存`);
      }
      return added;
    },

    deleteUploadedAsset: async (assetId) => {
      const next = cloneProject(get().project);
      const target = next.assets.find((a) => a.id === assetId);
      if (!target || target.source !== 'uploaded') return;
      if (target.url?.startsWith('blob:')) {
        URL.revokeObjectURL(target.url);
      }
      runtimeAssetMap.delete(assetId);
      next.assets = next.assets.filter((a) => a.id !== assetId);
      for (const c of next.characters) {
        if (c.defaultAssetId === assetId) {
          c.defaultAssetId = c.slotId ? galleryAssetId(SLOT_DEFAULT_GALLERY_MAP[c.slotId]) : '';
        }
      }
      if (next.backgroundMusic?.assetId === assetId) {
        next.backgroundMusic = undefined;
      }
      for (const scene of next.scenes) {
        for (const layer of scene.layers) {
          if (layer.assetId === assetId) layer.assetId = '';
        }
        scene.sfxTracks = scene.sfxTracks.filter((t) => t.assetId !== assetId);
      }
      await mediaStore.deleteMedia(assetId);
      commitProject(next, true);
      set((s) => ({ assetVersion: s.assetVersion + 1 }));
      get().showToast(`已移除上传素材「${target.name}」`);
    },

    replaceCharacterSlotAsset: async (characterId, file) => {
      const mediaType = detectMediaType(file);
      if (!mediaType || mediaType === 'audio') {
        get().showToast('请选择图片、GIF 或视频文件来替换角色素材');
        return;
      }

      const next = cloneProject(get().project);
      const char = next.characters.find((c) => c.id === characterId);
      if (!char) return;

      const oldAssetId = char.defaultAssetId;
      const newAssetId = createId('char_asset');
      const blobUrl = URL.createObjectURL(file);
      const enableChroma = mediaType === 'video';
      const chromaPatch: Partial<ChromaKeyConfig> | undefined = enableChroma
        ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 }
        : undefined;

      const newAsset: AssetItem = {
        id: newAssetId,
        name: `${char.name} · ${file.name.replace(/\.[^.]+$/, '')}`,
        kind: 'character',
        mediaType,
        source: 'uploaded',
        url: blobUrl,
        slotId: char.slotId,
        mimeType: file.type,
        defaultChromaKey: chromaPatch,
      };

      await mediaStore.saveMedia(newAssetId, file, newAsset);
      next.assets.push(newAsset);
      char.defaultAssetId = newAssetId;

      let replacedLayers = 0;
      for (const scene of next.scenes) {
        for (const layer of scene.layers) {
          if (layer.characterId === char.id || (oldAssetId && layer.assetId === oldAssetId)) {
            layer.assetId = newAssetId;
            layer.chromaKey = createDefaultChromaKey(chromaPatch ?? { enabled: false });
            replacedLayers += 1;
          }
        }
      }

      commitProject(next, true);
      await refreshRuntimeAssets(next.assets);
      get().showToast(`已替换「${char.name}」素材（同步更新 ${replacedLayers} 处分镜图层）`);
    },

    importAssetFolder: async (files) => {
      const report: FolderImportReport = {
        matchedSlots: [],
        addedLibraryCount: 0,
        skippedCount: 0,
      };
      const next = cloneProject(get().project);
      const fileArr = Array.from(files);

      // 若用户直接选了整个「猫meme素材库」，顺便挂载画廊原文件映射
      mountGalleryFolderFiles(fileArr);

      for (const file of fileArr) {
        const mediaType = detectMediaType(file);
        if (!mediaType) {
          report.skippedCount += 1;
          continue;
        }

        const id = createId('pack');
        const blobUrl = URL.createObjectURL(file);
        const relPath = ((file as File & { webkitRelativePath?: string }).webkitRelativePath || '').toLowerCase();

        if (mediaType === 'audio') {
          const isBgm = /bgm|music|背景音/i.test(file.name) || relPath.includes('bgm');
          const asset: AssetItem = {
            id,
            name: file.name.replace(/\.[^.]+$/, ''),
            kind: isBgm ? 'bgm' : 'sfx',
            mediaType: 'audio',
            source: 'uploaded',
            url: blobUrl,
            mimeType: file.type,
          };
          await mediaStore.saveMedia(id, file, asset);
          next.assets.push(asset);
          report.addedLibraryCount += 1;
          continue;
        }

        const isBgFolder = relPath.includes('background') || relPath.includes('bg/') || relPath.includes('背景');
        const matchedSlot = isBgFolder ? null : matchFilenameToSlot(file.name);

        if (matchedSlot) {
          const enableChroma = mediaType === 'video';
          const chromaPatch = enableChroma
            ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 }
            : undefined;
          const char = next.characters.find((c) => c.slotId === matchedSlot);
          const oldCharAssetId = char?.defaultAssetId;

          const asset: AssetItem = {
            id,
            name: `${char?.name ?? matchedSlot}（${file.name.replace(/\.[^.]+$/, '')}）`,
            kind: 'character',
            mediaType,
            source: 'uploaded',
            url: blobUrl,
            slotId: matchedSlot,
            mimeType: file.type,
            defaultChromaKey: chromaPatch,
          };
          await mediaStore.saveMedia(id, file, asset);
          next.assets.push(asset);

          if (char) {
            char.defaultAssetId = id;
          }
          for (const scene of next.scenes) {
            for (const layer of scene.layers) {
              if (
                (oldCharAssetId && layer.assetId === oldCharAssetId) ||
                (char && layer.characterId === char.id)
              ) {
                layer.assetId = id;
                if (enableChroma) {
                  layer.chromaKey = createDefaultChromaKey(chromaPatch);
                }
              }
            }
          }
          report.matchedSlots.push({ slotId: matchedSlot, filename: file.name });
        } else {
          const asset: AssetItem = {
            id,
            name: file.name.replace(/\.[^.]+$/, ''),
            kind: isBgFolder ? 'background' : 'character',
            mediaType,
            source: 'uploaded',
            url: blobUrl,
            mimeType: file.type,
            defaultChromaKey: mediaType === 'video' && !isBgFolder ? { enabled: true } : undefined,
          };
          await mediaStore.saveMedia(id, file, asset);
          next.assets.push(asset);
          report.addedLibraryCount += 1;
        }
      }

      if (report.matchedSlots.length > 0 || report.addedLibraryCount > 0) {
        commitProject(next, true);
        await refreshRuntimeAssets(next.assets);
      }
      return report;
    },

    applyTemplate: (templateId, keepUploadedAssets = true) => {
      const tpl = findTemplateById(templateId);
      if (!tpl) return;

      const current = get().project;
      const fresh = tpl.createProject();

      if (keepUploadedAssets) {
        // 保留用户已上传/manifest 的额外素材
        const extraAssets = current.assets.filter((a) => a.source === 'uploaded' || a.source === 'manifest');
        const freshIds = new Set(fresh.assets.map((a) => a.id));
        for (const extra of extraAssets) {
          if (!freshIds.has(extra.id)) {
            fresh.assets.push({ ...extra });
            freshIds.add(extra.id);
          }
        }

        // 仅当用户手动上传/自定义覆盖了某个角色槽位时，才覆盖新模板对应槽位
        for (const freshChar of fresh.characters) {
          if (!freshChar.slotId) continue;
          const defaultSlotAssetId = galleryAssetId(SLOT_DEFAULT_GALLERY_MAP[freshChar.slotId]);
          const prevChar = current.characters.find((c) => c.slotId === freshChar.slotId);
          if (prevChar && prevChar.defaultAssetId && prevChar.defaultAssetId !== defaultSlotAssetId) {
            const overriddenAsset = fresh.assets.find((a) => a.id === prevChar.defaultAssetId);
            if (overriddenAsset) {
              freshChar.defaultAssetId = overriddenAsset.id;
              for (const scene of fresh.scenes) {
                for (const layer of scene.layers) {
                  if (layer.characterId === freshChar.id && layer.assetId === defaultSlotAssetId) {
                    layer.assetId = overriddenAsset.id;
                    if (overriddenAsset.defaultChromaKey?.enabled) {
                      layer.chromaKey = createDefaultChromaKey(overriddenAsset.defaultChromaKey);
                    }
                  }
                }
              }
            }
          }
        }
      }

      commitProject(fresh, true);
      set({
        currentTime: 0,
        isPlaying: false,
        selectedSceneId: fresh.scenes[0]?.id ?? null,
        selectedLayerId: fresh.scenes[0]?.layers[0]?.id ?? null,
        selectedSubtitleId: null,
      });
      void refreshRuntimeAssets(fresh.assets);
      get().showToast(`已套用模板「${tpl.name}」`);
    },

    applyScriptText: (rawText) => {
      const current = cloneProject(get().project);
      const parsed = parseScriptToScenes(rawText, current.characters);
      if (parsed.scenes.length === 0) return 0;

      for (const gid of parsed.requiredGalleryIds) {
        ensureGalleryAssetInProject(current, gid);
      }

      current.scenes = parsed.scenes;
      current.characters = parsed.characters;
      commitProject(current, true);
      set({
        currentTime: 0,
        isPlaying: false,
        selectedSceneId: current.scenes[0]?.id ?? null,
        selectedLayerId: current.scenes[0]?.layers[0]?.id ?? null,
        selectedSubtitleId: null,
      });
      void refreshRuntimeAssets(current.assets);
      get().showToast(`已从剧本生成 ${parsed.scenes.length} 个实景猫 Meme 分镜`);
      return parsed.scenes.length;
    },

    importProjectJson: (rawJson) => {
      try {
        const parsed = JSON.parse(rawJson) as ProjectData;
        if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
          return { ok: false, error: 'JSON 格式不符合猫 Meme 项目规范（缺少 schemaVersion: 1 或 scenes）。' };
        }
        const sanitized = sanitizeProjectData(parsed);
        commitProject(sanitized, true);
        set({
          currentTime: 0,
          isPlaying: false,
          selectedSceneId: sanitized.scenes[0]?.id ?? null,
          selectedLayerId: null,
          selectedSubtitleId: null,
        });
        void refreshRuntimeAssets(sanitized.assets);
        get().showToast(`已导入项目「${sanitized.title}」`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'JSON 解析失败' };
      }
    },

    exportProjectJson: () => {
      const project = get().project;
      const clean: ProjectData = {
        ...project,
        assets: project.assets.map((a) =>
          a.source === 'uploaded' || a.source === 'gallery' ? { ...a, url: undefined } : a
        ),
      };
      return JSON.stringify(clean, null, 2);
    },

    resetDemoProject: () => {
      get().applyTemplate('deadline-night', true);
      get().showToast('已恢复默认示例项目（保留你的本地上传素材）');
    },
  };
});
