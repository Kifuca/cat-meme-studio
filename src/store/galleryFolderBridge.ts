import { GALLERY_FULL_MEDIA, GALLERY_THUMBS } from '../data/embeddedMedia';
import { GALLERY_ITEMS, GALLERY_ITEM_MAP, GalleryItem } from '../data/galleryCatalog';

/**
 * 本地素材库文件夹挂载桥（可选增强）：
 * - 未挂载文件夹时：465 条缩略图 + 20 条核心绿幕猫视频 + 8 张原图背景 + 8 张透明 PNG 贴纸全部离线可用。
 * - 挂载 D:\676767\猫meme素材库 文件夹后：所有 465 条原始 MP4 / GIF / 高清图即时升级为本地 Blob URL。
 */

const mountedByRelPath = new Map<string, string>();
const mountedByGalleryId = new Map<string, { url: string; mediaType: 'image' | 'video'; mimeType: string }>();
const embeddedVideoBlobCache = new Map<string, string>();
let mountedFileCount = 0;

function normalizeRelPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
}

/**
 * 将内嵌 base64 data:video/... 转换为本地 Blob URL，
 * 避免长 data URL 在部分移动端/桌面浏览器上出现视频 seek 迟滞或无法解码的问题。
 */
function dataUrlToBlobUrl(cacheKey: string, dataUrl: string): string {
  const cached = embeddedVideoBlobCache.get(cacheKey);
  if (cached) return cached;
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return dataUrl;
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'video/mp4';
    const b64 = dataUrl.slice(commaIdx + 1);
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    embeddedVideoBlobCache.set(cacheKey, blobUrl);
    return blobUrl;
  } catch {
    return dataUrl;
  }
}

export function getMountedGalleryStats(): { mounted: boolean; matchedCount: number; fileCount: number } {
  return {
    mounted: mountedByGalleryId.size > 0,
    matchedCount: mountedByGalleryId.size,
    fileCount: mountedFileCount,
  };
}

export function mountGalleryFolderFiles(files: FileList | File[]): { matchedItems: number; totalFiles: number } {
  for (const url of mountedByRelPath.values()) {
    URL.revokeObjectURL(url);
  }
  mountedByRelPath.clear();
  mountedByGalleryId.clear();

  const fileArr = Array.from(files);
  mountedFileCount = fileArr.length;

  const bySuffix = new Map<string, File>();
  const byFilename = new Map<string, File>();

  for (const file of fileArr) {
    const rel = normalizeRelPath((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name);
    const parts = rel.split('/');
    const withoutRoot = parts.length > 1 ? parts.slice(1).join('/') : rel;
    bySuffix.set(withoutRoot, file);
    bySuffix.set(rel, file);
    byFilename.set(file.name.toLowerCase(), file);
  }

  for (const item of GALLERY_ITEMS) {
    const targetPath = normalizeRelPath(item.file);
    const targetBase = targetPath.split('/').pop() || '';
    const matchedFile = bySuffix.get(targetPath) || (targetBase ? byFilename.get(targetBase) : undefined);
    if (!matchedFile) continue;

    const blobUrl = URL.createObjectURL(matchedFile);
    const isVideo = matchedFile.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(matchedFile.name);
    mountedByRelPath.set(targetPath, blobUrl);
    mountedByGalleryId.set(item.id, {
      url: blobUrl,
      mediaType: isVideo ? 'video' : 'image',
      mimeType: matchedFile.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
    });
  }

  return {
    matchedItems: mountedByGalleryId.size,
    totalFiles: fileArr.length,
  };
}

export function getGalleryThumbUrl(galleryId: string): string {
  return GALLERY_THUMBS[galleryId] || '';
}

export interface ResolvedGalleryMedia {
  url: string;
  mediaType: 'image' | 'video';
  isFullOriginal: boolean;
  sourceMode: 'mounted' | 'embedded-full' | 'embedded-thumb';
  chromaKeyDefault: boolean;
}

export function resolveGalleryMedia(itemOrId: GalleryItem | string): ResolvedGalleryMedia | null {
  const item = typeof itemOrId === 'string' ? GALLERY_ITEM_MAP.get(itemOrId) : itemOrId;
  if (!item) return null;

  // 1. 优先使用用户挂载的本地完整原文件
  const mounted = mountedByGalleryId.get(item.id);
  if (mounted) {
    return {
      url: mounted.url,
      mediaType: mounted.mediaType,
      isFullOriginal: true,
      sourceMode: 'mounted',
      chromaKeyDefault: item.green && item.category !== 'background',
    };
  }

  // 2. 次选内置高清原文件（20条核心绿幕猫视频 + 8张原图背景 + 8张透明PNG）
  const embeddedFull = GALLERY_FULL_MEDIA[item.id];
  if (embeddedFull) {
    const url =
      item.embeddedMediaType === 'video' && embeddedFull.startsWith('data:video/')
        ? dataUrlToBlobUrl(item.id, embeddedFull)
        : embeddedFull;
    return {
      url,
      mediaType: item.embeddedMediaType,
      isFullOriginal: true,
      sourceMode: 'embedded-full',
      chromaKeyDefault: item.green && item.category !== 'background',
    };
  }

  // 3. 回退内置高清缩略图（全部 465 条离线即点即用）
  const thumb = GALLERY_THUMBS[item.id];
  if (thumb) {
    return {
      url: thumb,
      mediaType: 'image',
      isFullOriginal: false,
      sourceMode: 'embedded-thumb',
      chromaKeyDefault: item.green && item.category !== 'background',
    };
  }

  return null;
}
