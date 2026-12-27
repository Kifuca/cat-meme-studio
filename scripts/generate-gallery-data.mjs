import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const galleryHtmlPath = 'D:/素材画廊.html';
const libBaseDir = 'D:/676767/猫meme素材库';

const outCatalogPath = path.join(rootDir, 'src', 'data', 'galleryCatalog.ts');
const outMediaPath = path.join(rootDir, 'src', 'data', 'embeddedMedia.ts');

const html = fs.readFileSync(galleryHtmlPath, 'utf8');
const match = html.match(/window\.CATALOG\s*=\s*(\{[\s\S]*?\});?\s*\r?\n?\s*<\/script>/);
if (!match) {
  throw new Error('未能从 D:/素材画廊.html 解析 window.CATALOG');
}

const rawCatalog = JSON.parse(match[1]);

// 核心内置高清绿幕猫视频（20条，总计约2.64MB，覆盖全部模板与常见情绪，离线双击直接播放与绿幕抠图）
const EMBED_VIDEO_IDS = new Set([
  'M102',
  'M170',
  'M163',
  'M112',
  'M014',
  'M090',
  'M099',
  'M097',
  'M010',
  'M123',
  'M135',
  'M007',
  'M144',
  'M146',
  'M145',
  'M131',
  'M164',
  'M178',
  'M118',
  'M114',
]);

// 透明 PNG 贴纸（<=250KB，共8张，约0.83MB）
const EMBED_PNG_IDS = new Set([
  'H023',
  'H050',
  'H054',
  'H078',
  'H106',
  'H165',
  'H192',
  'H194',
]);

function fileToDataUrl(filePath, fallbackMime) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.gif'
          ? 'image/gif'
          : ext === '.mp4'
            ? 'video/mp4'
            : ext === '.webm'
              ? 'video/webm'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : fallbackMime || 'application/octet-stream';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const thumbMap = {};
const fullMediaMap = {};

let thumbBytes = 0;
let fullBytes = 0;
let fullVideoCount = 0;
let fullBgCount = 0;
let fullPngCount = 0;

const compactItems = rawCatalog.items.map((it) => {
  if (it.thumb) {
    const tp = path.join(libBaseDir, it.thumb);
    if (fs.existsSync(tp)) {
      const dataUrl = fileToDataUrl(tp, 'image/jpeg');
      thumbMap[it.id] = dataUrl;
      thumbBytes += dataUrl.length;
    }
  }

  let embeddedFull = false;
  let embeddedMediaType = 'image';
  if (it.file) {
    const fp = path.join(libBaseDir, it.file);
    if (fs.existsSync(fp)) {
      const sz = fs.statSync(fp).size;
      if (EMBED_VIDEO_IDS.has(it.id)) {
        const dataUrl = fileToDataUrl(fp, 'video/mp4');
        fullMediaMap[it.id] = dataUrl;
        fullBytes += dataUrl.length;
        embeddedFull = true;
        embeddedMediaType = 'video';
        fullVideoCount += 1;
      } else if (it.category === 'background' && sz <= 300 * 1024) {
        const dataUrl = fileToDataUrl(fp, 'image/jpeg');
        fullMediaMap[it.id] = dataUrl;
        fullBytes += dataUrl.length;
        embeddedFull = true;
        embeddedMediaType = 'image';
        fullBgCount += 1;
      } else if (EMBED_PNG_IDS.has(it.id)) {
        const dataUrl = fileToDataUrl(fp, 'image/png');
        fullMediaMap[it.id] = dataUrl;
        fullBytes += dataUrl.length;
        embeddedFull = true;
        embeddedMediaType = 'image';
        fullPngCount += 1;
      }
    }
  }

  return {
    id: it.id,
    title: it.title || it.id,
    subject: it.subject || '',
    tags: Array.isArray(it.tags) ? it.tags : [],
    note: it.note_zh || '',
    sensitive: Boolean(it.sensitive),
    category: it.category,
    tier: it.tier || 'personal',
    tierLabel: it.tier_label || '个人创作',
    featured: Boolean(it.featured),
    featuredRank: it.featured_rank ?? null,
    kind: it.kind || 'image',
    typeLabel: it.type_label || '素材',
    isGif: Boolean(it.flags?.gif || it.kind === 'gif'),
    green: Boolean(it.green),
    hasAudio: Boolean(it.has_audio),
    duration: it.duration_s ?? null,
    width: it.width ?? null,
    height: it.height ?? null,
    bytes: it.bytes || 0,
    file: it.file || '',
    files: (it.files || []).map((f) => ({
      label: f.label,
      path: f.path,
      kind: f.kind,
      mime: f.mime,
      bytes: f.bytes || 0,
    })),
    order: it.order ?? 99999,
    embeddedFull,
    embeddedMediaType,
  };
});

const catalogTs = `/* eslint-disable */
// 自动生成自 D:\\素材画廊.html 与 D:\\676767\\猫meme素材库

export interface GalleryFileVariant {
  label: string;
  path: string;
  kind: string;
  mime: string;
  bytes: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  subject: string;
  tags: string[];
  note: string;
  sensitive: boolean;
  category: string;
  tier: string;
  tierLabel: string;
  featured: boolean;
  featuredRank: number | null;
  kind: 'image' | 'gif' | 'video';
  typeLabel: string;
  isGif: boolean;
  green: boolean;
  hasAudio: boolean;
  duration: number | null;
  width: number | null;
  height: number | null;
  bytes: number;
  file: string;
  files: GalleryFileVariant[];
  order: number;
  embeddedFull: boolean;
  embeddedMediaType: 'image' | 'video';
}

export interface GalleryCategory {
  id: string;
  label: string;
  count: number;
  desc: string;
}

export const GALLERY_GENERATED_AT = ${JSON.stringify(rawCatalog.generated_at || '')};
export const GALLERY_COUNTS = ${JSON.stringify(rawCatalog.counts || { groups: compactItems.length, files: compactItems.length, open: 0 })};
export const GALLERY_HERO_IDS: string[] = ${JSON.stringify(rawCatalog.hero || [])};
export const GALLERY_CATEGORIES: GalleryCategory[] = ${JSON.stringify(rawCatalog.categories || [])};
export const GALLERY_TAGS: string[] = ${JSON.stringify(rawCatalog.tags || [])};
export const GALLERY_ITEMS: GalleryItem[] = ${JSON.stringify(compactItems)};

export const GALLERY_ITEM_MAP: Map<string, GalleryItem> = new Map(
  GALLERY_ITEMS.map((item) => [item.id, item])
);
`;

const mediaTs = `/* eslint-disable */
// 自动生成：内置缩略图（465条）与核心高清素材（20条绿幕猫视频 + 9张原图背景 + 8张透明PNG贴纸）

export const GALLERY_THUMBS: Record<string, string> = ${JSON.stringify(thumbMap)};

export const GALLERY_FULL_MEDIA: Record<string, string> = ${JSON.stringify(fullMediaMap)};
`;

fs.writeFileSync(outCatalogPath, catalogTs, 'utf8');
fs.writeFileSync(outMediaPath, mediaTs, 'utf8');

console.log(`Generated galleryCatalog.ts (${(Buffer.byteLength(catalogTs) / 1024).toFixed(1)} KB, ${compactItems.length} items)`);
console.log(
  `Generated embeddedMedia.ts: thumbs=${Object.keys(thumbMap).length} (${(thumbBytes / 1024 / 1024).toFixed(2)} MB b64), ` +
    `full=${Object.keys(fullMediaMap).length} (videos=${fullVideoCount}, bgs=${fullBgCount}, pngs=${fullPngCount}, ${(fullBytes / 1024 / 1024).toFixed(2)} MB b64)`
);
