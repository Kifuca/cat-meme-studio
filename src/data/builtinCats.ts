import { GALLERY_ITEM_MAP } from './galleryCatalog';
import { resolveGalleryMedia } from '../store/galleryFolderBridge';
import { AssetItem, BuiltinSlotId, Character } from '../types/project';

interface SlotSpec {
  slotId: BuiltinSlotId;
  name: string;
  subtitleColor: string;
  defaultGalleryId: string;
}

/**
 * 6 个核心角色槽位：默认直接绑定到内置「猫 MEME 素材档案馆」的高清绿幕猫视频。
 * 不再包含任何程序化 SVG 占位图或 Web Audio 合成音效。
 */
const SLOT_SPECS: SlotSpec[] = [
  { slotId: 'worker', name: '打工人猫', subtitleColor: '#ffffff', defaultGalleryId: 'M102' },
  { slotId: 'boss', name: '老板猫', subtitleColor: '#fde047', defaultGalleryId: 'M163' },
  { slotId: 'shock', name: '震惊猫', subtitleColor: '#fb923c', defaultGalleryId: 'M112' },
  { slotId: 'cry', name: '哭泣猫', subtitleColor: '#7dd3fc', defaultGalleryId: 'M090' },
  { slotId: 'smile', name: '大笑猫', subtitleColor: '#a7f3d0', defaultGalleryId: 'M097' },
  { slotId: 'chill', name: '淡定猫', subtitleColor: '#c4b5fd', defaultGalleryId: 'M135' },
];

export const BUILTIN_SLOT_IDS: BuiltinSlotId[] = SLOT_SPECS.map((c) => c.slotId);

export const SLOT_DEFAULT_GALLERY_MAP: Record<BuiltinSlotId, string> = {
  worker: 'M102',
  boss: 'M163',
  shock: 'M112',
  cry: 'M090',
  smile: 'M097',
  chill: 'M135',
};

export function galleryAssetId(galleryId: string): string {
  return `gallery_${galleryId}`;
}

export function createGalleryAssetItem(
  galleryId: string,
  options?: { slotId?: BuiltinSlotId; kindOverride?: AssetItem['kind'] }
): AssetItem | null {
  const item = GALLERY_ITEM_MAP.get(galleryId);
  const resolved = resolveGalleryMedia(galleryId);
  if (!item || !resolved) return null;

  const kind: AssetItem['kind'] =
    options?.kindOverride ?? (item.category === 'background' ? 'background' : 'character');

  return {
    id: galleryAssetId(item.id),
    name: item.title,
    kind,
    mediaType: resolved.mediaType,
    source: 'gallery',
    url: resolved.url,
    galleryId: item.id,
    relativePath: item.file,
    slotId: options?.slotId,
    defaultChromaKey: resolved.chromaKeyDefault
      ? { enabled: true, color: '#00ff00', tolerance: 65, smoothness: 22 }
      : undefined,
  };
}

export function createBuiltinCharacters(): Character[] {
  return SLOT_SPECS.map((spec) => ({
    id: `char_${spec.slotId}`,
    slotId: spec.slotId,
    name: spec.name,
    defaultAssetId: galleryAssetId(spec.defaultGalleryId),
    subtitleColor: spec.subtitleColor,
    defaultX: 0.5,
    defaultY: 0.56,
    defaultScale: 0.96,
  }));
}

/**
 * 收集指定 galleryIds（以及 6 个角色槽位默认绑定）的真实画廊素材条目。
 */
export function createGalleryAssetsForIds(extraGalleryIds: string[] = []): AssetItem[] {
  const map = new Map<string, AssetItem>();
  for (const spec of SLOT_SPECS) {
    const asset = createGalleryAssetItem(spec.defaultGalleryId, { slotId: spec.slotId });
    if (asset) map.set(asset.id, asset);
  }
  for (const gid of extraGalleryIds) {
    const id = galleryAssetId(gid);
    if (map.has(id)) continue;
    const asset = createGalleryAssetItem(gid);
    if (asset) map.set(asset.id, asset);
  }
  return Array.from(map.values());
}

export function createBuiltinAssets(): AssetItem[] {
  return createGalleryAssetsForIds();
}
