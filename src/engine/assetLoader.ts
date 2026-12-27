import { BUILTIN_SLOT_IDS } from '../data/builtinCats';
import { AssetItem, BuiltinSlotId, ChromaKeyConfig, createId } from '../types/project';
import { AssetRuntimeMap, LoadedAssetEntry } from './renderFrame';

export interface ManifestCharacterEntry {
  src: string;
  type?: 'image' | 'video';
  name?: string;
  chromaKey?: boolean;
  keyColor?: string;
  tolerance?: number;
  smoothness?: number;
}

export interface ManifestBackgroundEntry {
  id: string;
  name: string;
  src: string;
  type?: 'image' | 'video';
}

export interface ManifestSfxEntry {
  id: string;
  name: string;
  src: string;
  kind?: 'sfx' | 'bgm';
}

export interface LocalAssetManifest {
  version: number;
  characters?: Partial<Record<BuiltinSlotId, ManifestCharacterEntry>>;
  backgrounds?: ManifestBackgroundEntry[];
  sfx?: ManifestSfxEntry[];
}

export interface ManifestLoadResult {
  characterOverrides: Partial<Record<BuiltinSlotId, { url: string; mediaType: 'image' | 'video'; chromaKey?: Partial<ChromaKeyConfig>; name?: string }>>;
  extraAssets: AssetItem[];
  loadedCount: number;
  warnings: string[];
}

const SLOT_FILENAME_PATTERNS: Array<{ slotId: BuiltinSlotId; keywords: string[] }> = [
  { slotId: 'worker', keywords: ['worker', '打工人', '社畜', '搬砖', '工作'] },
  { slotId: 'boss', keywords: ['boss', '老板', '领导', '甲方', '大饼'] },
  { slotId: 'shock', keywords: ['shock', '震惊', '吃惊', '惊恐', 'huh', '啊'] },
  { slotId: 'cry', keywords: ['cry', '哭', '哭泣', '流泪', '破防', '香蕉猫'] },
  { slotId: 'smile', keywords: ['smile', '笑', '假笑', '开心', 'happy', '微笑'] },
  { slotId: 'chill', keywords: ['chill', '淡定', '摸鱼', '平静', '睡觉', 'vibing'] },
];

/**
 * 根据文件名（不含后缀）自动匹配内置 6 个猫角色槽位。
 */
export function matchFilenameToSlot(filename: string): BuiltinSlotId | null {
  const base = filename.replace(/\.[^.]+$/, '').toLowerCase();
  for (const slot of BUILTIN_SLOT_IDS) {
    if (base === slot) return slot;
  }
  for (const item of SLOT_FILENAME_PATTERNS) {
    if (item.keywords.some((kw) => base.includes(kw))) {
      return item.slotId;
    }
  }
  return null;
}

function isSafeSameOriginOrBlobUrl(url: string): boolean {
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return true;
  }
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败: ${url}`));
    img.src = url;
  });
}

export function loadVideoElement(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    const onReady = () => {
      cleanup();
      resolve(video);
    };
    const onErr = () => {
      cleanup();
      reject(new Error(`视频加载失败: ${url}`));
    };
    const cleanup = () => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onErr);
    };
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('error', onErr);
    video.src = url;
    video.load();
  });
}

/**
 * 启动时尝试加载同源 /assets/manifest.json。
 * 单文件 HTML（file:// 或孤立预览协议）下跳过网络探测，避免控制台出现无意义的 404/CORS 报错。
 * 任何单个资源缺失或 manifest 不存在均静默保持空槽位，等待用户上传。
 */
export async function loadLocalManifest(): Promise<ManifestLoadResult> {
  const result: ManifestLoadResult = {
    characterOverrides: {},
    extraAssets: [],
    loadedCount: 0,
    warnings: [],
  };

  if (
    typeof window === 'undefined' ||
    (window as unknown as { __CAT_MEME_SINGLE_FILE__?: boolean }).__CAT_MEME_SINGLE_FILE__ ||
    (window.location.protocol !== 'http:' && window.location.protocol !== 'https:')
  ) {
    return result;
  }

  try {
    const res = await fetch('/assets/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return result;
    const manifest = (await res.json()) as LocalAssetManifest;
    if (!manifest || typeof manifest !== 'object') return result;

    // 1. 角色槽位覆盖
    if (manifest.characters) {
      for (const slotId of BUILTIN_SLOT_IDS) {
        const entry = manifest.characters[slotId];
        if (!entry?.src) continue;
        if (!isSafeSameOriginOrBlobUrl(entry.src)) {
          result.warnings.push(`已跳过非同源角色资源 ${slotId}: ${entry.src}`);
          continue;
        }
        const mediaType = entry.type ?? (/\.(mp4|webm|mov)$/i.test(entry.src) ? 'video' : 'image');
        try {
          if (mediaType === 'video') {
            await loadVideoElement(entry.src);
          } else {
            await loadImageElement(entry.src);
          }
          result.characterOverrides[slotId] = {
            url: entry.src,
            mediaType,
            name: entry.name,
            chromaKey: entry.chromaKey
              ? {
                  enabled: true,
                  color: entry.keyColor || '#00ff00',
                  tolerance: entry.tolerance ?? 55,
                  smoothness: entry.smoothness ?? 18,
                }
              : undefined,
          };
          result.loadedCount += 1;
        } catch {
          result.warnings.push(`角色槽位 ${slotId} 的本地文件未找到，当前保持空槽位`);
        }
      }
    }

    // 2. 背景素材
    if (Array.isArray(manifest.backgrounds)) {
      for (const bg of manifest.backgrounds) {
        if (!bg?.src || !isSafeSameOriginOrBlobUrl(bg.src)) continue;
        const mediaType = bg.type ?? (/\.(mp4|webm|mov)$/i.test(bg.src) ? 'video' : 'image');
        result.extraAssets.push({
          id: `manifest_bg_${bg.id || createId('bg')}`,
          name: bg.name || bg.id,
          kind: 'background',
          mediaType,
          source: 'manifest',
          url: bg.src,
        });
        result.loadedCount += 1;
      }
    }

    // 3. 音效/BGM
    if (Array.isArray(manifest.sfx)) {
      for (const sfx of manifest.sfx) {
        if (!sfx?.src || !isSafeSameOriginOrBlobUrl(sfx.src)) continue;
        result.extraAssets.push({
          id: `manifest_sfx_${sfx.id || createId('sfx')}`,
          name: sfx.name || sfx.id,
          kind: sfx.kind === 'bgm' ? 'bgm' : 'sfx',
          mediaType: 'audio',
          source: 'manifest',
          url: sfx.src,
        });
        result.loadedCount += 1;
      }
    }
  } catch {
    // 无 manifest 或解析异常时完全静默回退
  }

  return result;
}

/**
 * 预加载项目中的所有可视化资产到 AssetRuntimeMap，保证 renderFrame 同步零等待绘制。
 */
export async function ensureAssetsLoaded(
  assets: AssetItem[],
  runtimeMap: AssetRuntimeMap
): Promise<boolean> {
  let changed = false;
  const tasks: Promise<void>[] = [];

  for (const asset of assets) {
    if (!asset.url) continue;
    if (asset.mediaType === 'synth') continue;
    if (!isSafeSameOriginOrBlobUrl(asset.url)) continue;

    const existing = runtimeMap.get(asset.id);
    if (existing && existing.url === asset.url && existing.ready) {
      continue;
    }

    if (asset.mediaType === 'image' || asset.mediaType === 'svg') {
      tasks.push(
        loadImageElement(asset.url)
          .then((img) => {
            const entry: LoadedAssetEntry = {
              assetId: asset.id,
              type: 'image',
              element: img,
              url: asset.url,
              width: img.naturalWidth || 360,
              height: img.naturalHeight || 360,
              ready: true,
            };
            runtimeMap.set(asset.id, entry);
            changed = true;
          })
          .catch(() => {
            // 单文件失败不阻断整体渲染
          })
      );
    } else if (asset.mediaType === 'video') {
      tasks.push(
        loadVideoElement(asset.url)
          .then((video) => {
            const entry: LoadedAssetEntry = {
              assetId: asset.id,
              type: 'video',
              element: video,
              url: asset.url,
              width: video.videoWidth || 640,
              height: video.videoHeight || 640,
              ready: true,
            };
            runtimeMap.set(asset.id, entry);
            changed = true;
          })
          .catch(() => {
            // 忽略单视频加载失败
          })
      );
    } else if (asset.mediaType === 'audio') {
      runtimeMap.set(asset.id, {
        assetId: asset.id,
        type: 'audio',
        url: asset.url,
        ready: true,
      });
      changed = true;
    }
  }

  await Promise.all(tasks);
  return changed;
}

export const MANIFEST_EXAMPLE_JSON = `{
  "version": 1,
  "characters": {
    "worker": { "src": "/assets/cats/worker.gif", "type": "image", "chromaKey": false },
    "boss":   { "src": "/assets/cats/boss.png",   "type": "image", "chromaKey": false },
    "shock":  { "src": "/assets/cats/shock.webm", "type": "video", "chromaKey": true, "keyColor": "#00ff00" },
    "cry":    { "src": "/assets/cats/cry.png",    "type": "image", "chromaKey": false }
  },
  "backgrounds": [
    { "id": "office", "name": "办公室", "src": "/assets/backgrounds/office.jpg", "type": "image" }
  ],
  "sfx": [
    { "id": "boom", "name": "震惊重音", "src": "/assets/sfx/vine-boom.mp3" }
  ]
}`;
