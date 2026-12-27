import { GALLERY_ITEMS, GalleryItem } from '../data/galleryCatalog';

export type GalleryFlagFilter = 'featured' | 'green' | 'audio' | 'open' | 'embedded';
export type GallerySortKey =
  | 'relevance'
  | 'featured'
  | 'category'
  | 'duration-asc'
  | 'duration-desc'
  | 'size-asc'
  | 'random';

export interface GallerySearchQuery {
  text: string;
  category: string; // 'all' | category id
  tag: string; // 'all' | tag name
  flags: Set<GalleryFlagFilter>;
  sort: GallerySortKey;
}

export interface QuickSearchChip {
  label: string;
  query: string;
}

export const QUICK_SEARCH_CHIPS: QuickSearchChip[] = [
  { label: '打工人', query: '打工人' },
  { label: '老板/质问', query: '老板' },
  { label: '震惊/Huh', query: '震惊' },
  { label: '哭泣/香蕉猫', query: '哭' },
  { label: '大笑/Happy', query: '笑' },
  { label: '无语/翻白眼', query: '无语' },
  { label: '跳舞/发疯', query: '跳舞' },
  { label: '摸鱼/困倦', query: '困' },
  { label: '绿幕视频', query: '绿幕' },
  { label: '场景背景', query: '背景' },
];

/**
 * 中英文口语同义词与情绪扩展字典：
 * 用户输入“社畜 / 加班 / 老板 / 破防 / 懵 / wtf / happy / sad”都能命中对应猫 meme 素材。
 */
const SYNONYM_GROUPS: string[][] = [
  ['打工人', '上班', '加班', '社畜', '搬砖', '工作', '敲键盘', '电脑', '摸鱼', 'worker', '新鲜哥', '早八'],
  ['老板', '领导', '甲方', '总监', '上司', 'boss', '大佬', '霸气', '质问', '严肃', '痞老板'],
  ['震惊', '吓到', '惊吓', '呆滞', '懵', '惊呆', '瞪眼', '尖叫', '目瞪口呆', 'huh', 'shock', 'wtf', '啊', '吃惊'],
  ['哭', '哭泣', '委屈', '破防', '流泪', '泪', '难过', '惨', 'cry', 'sad', '求饶', '香蕉猫', '忧伤'],
  ['笑', '大笑', '开心', '爆笑', '哈哈', 'happy', '微笑', '假笑', '坏笑', '捂嘴笑', 'laugh', 'lol', 'smile'],
  ['无语', '凝视', '翻白眼', '淡定', '冷漠', '死鱼眼', '斜眼', 'chill', '沉默', '盯'],
  ['生气', '愤怒', '怒', '哈气', '炸毛', '骂人', '怒吼', '怒视', 'angry', '吃醋'],
  ['困', '睡觉', '瞌睡', '躺平', '打哈欠', '摆烂', '累', '睡', '呼噜', 'sleep'],
  ['跳舞', '唱歌', '摇晃', '蹦迪', '旋转', '舞', '劲舞', '节奏', 'dance', '摇屁股', 'chipi', 'oiiai'],
  ['发疯', '抽象', '魔性', '鬼畜', '整活', '癫', '山羊', '土拨鼠'],
  ['可爱', '贴贴', '萌', '抱抱', '亲亲', '害羞', '心动', '奶牛猫', '小猫', 'cute'],
  ['吃', '喝', '奶茶', '零食', '吃饭', '黄瓜', '玉米', '柠檬', '敲饭盆', '吃吃喝喝'],
  ['紧张', '求饶', '磕头', '流汗', '害怕', '慌'],
  ['背景', '场景', '教室', '办公室', '卧室', '地铁', '食堂', '便利店', '医院', '客厅', '餐厅', 'bg'],
  ['配角', '狗', '柴犬', '企鹅', '山羊', '土拨鼠', '仓鼠', '鼠', '老奶奶', 'dog', 'guest'],
  ['绿幕', '抠图', '抠像', 'green', 'chroma'],
  ['有声', '带声音', '原声', 'audio', 'sound'],
  ['gif', '动图', '动态'],
  ['静图', '贴纸', '图片', 'png', 'jpg'],
  ['视频', '猫片', 'mp4', 'video'],
  ['可商用', '开放授权', 'cc', 'cc0', 'open'],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const lowerGroup = group.map((g) => g.toLowerCase());
  for (const term of lowerGroup) {
    const existing = SYNONYM_LOOKUP.get(term) ?? [];
    for (const candidate of lowerGroup) {
      if (!existing.includes(candidate)) existing.push(candidate);
    }
    SYNONYM_LOOKUP.set(term, existing);
  }
}

function expandToken(token: string): string[] {
  const t = token.toLowerCase();
  const expanded = new Set<string>([t]);
  const direct = SYNONYM_LOOKUP.get(t);
  if (direct) {
    for (const w of direct) expanded.add(w);
  } else {
    // 子串触发同义词扩展（如输入“加个班”/“太震惊”）
    for (const [key, list] of SYNONYM_LOOKUP.entries()) {
      if (key.length >= 2 && (t.includes(key) || key.includes(t))) {
        for (const w of list) expanded.add(w);
      }
    }
  }
  return Array.from(expanded);
}

interface SearchIndexEntry {
  item: GalleryItem;
  idLower: string;
  titleLower: string;
  tagsLower: string;
  fullBlob: string;
}

const SEARCH_INDEX: SearchIndexEntry[] = GALLERY_ITEMS.map((item) => {
  const idLower = item.id.toLowerCase();
  const titleLower = item.title.toLowerCase();
  const tagsLower = item.tags.join(' ').toLowerCase();
  const attrWords = [
    item.green ? '绿幕 抠图 chroma green' : '',
    item.hasAudio ? '有声 原声 audio sound' : '无声 静音',
    item.isGif ? 'gif 动图' : '',
    item.kind === 'video' ? '视频 猫片 mp4 video' : '静图 图片 贴纸',
    item.category === 'background' ? '背景 场景 底图 bg' : '',
    item.tier === 'open' ? '开放授权 可商用 cc cc0 open' : '',
    item.embeddedFull ? '内置高清 离线直用' : '',
  ].join(' ');
  const fullBlob = `${idLower} ${titleLower} ${item.subject.toLowerCase()} ${tagsLower} ${item.note.toLowerCase()} ${item.typeLabel.toLowerCase()} ${item.category.toLowerCase()} ${attrWords}`;
  return { item, idLower, titleLower, tagsLower, fullBlob };
});

function scoreEntry(entry: SearchIndexEntry, tokens: string[]): number {
  if (tokens.length === 0) return 1;

  let totalScore = 0;
  for (const rawToken of tokens) {
    const token = rawToken.toLowerCase();
    // 1. 精确匹配优先（高权重）
    if (entry.idLower === token) {
      totalScore += 120;
      continue;
    }
    if (entry.idLower.startsWith(token)) {
      totalScore += 90;
      continue;
    }
    if (entry.titleLower === token) {
      totalScore += 100;
      continue;
    }
    if (entry.titleLower.startsWith(token)) {
      totalScore += 75;
      continue;
    }
    if (entry.titleLower.includes(token)) {
      totalScore += 55;
      continue;
    }
    if (entry.tagsLower.includes(token)) {
      totalScore += 42;
      continue;
    }
    if (entry.fullBlob.includes(token)) {
      totalScore += 28;
      continue;
    }

    // 2. 同义词扩展匹配（中等权重）
    const synonyms = expandToken(token);
    let synHit = 0;
    for (const syn of synonyms) {
      if (syn === token) continue;
      if (entry.titleLower.includes(syn)) {
        synHit = Math.max(synHit, 26);
      } else if (entry.tagsLower.includes(syn)) {
        synHit = Math.max(synHit, 22);
      } else if (entry.fullBlob.includes(syn)) {
        synHit = Math.max(synHit, 14);
      }
    }
    if (synHit === 0) {
      return 0; // 多关键词 AND：任意词完全未命中则淘汰
    }
    totalScore += synHit;
  }

  // 精选与内置高清轻微加权，让开箱可用且高质量的素材靠前
  if (entry.item.embeddedFull) totalScore += 6;
  if (entry.item.featured) totalScore += 4;
  return totalScore;
}

export function searchGalleryItems(query: GallerySearchQuery): GalleryItem[] {
  const tokens = query.text
    .trim()
    .split(/[\s,，、/+]+/)
    .filter(Boolean);

  const scored: Array<{ item: GalleryItem; score: number }> = [];

  for (const entry of SEARCH_INDEX) {
    const it = entry.item;
    if (query.category !== 'all' && it.category !== query.category) continue;
    if (query.tag !== 'all' && !it.tags.includes(query.tag)) continue;
    if (query.flags.has('featured') && !it.featured) continue;
    if (query.flags.has('green') && !it.green) continue;
    if (query.flags.has('audio') && !it.hasAudio) continue;
    if (query.flags.has('open') && it.tier !== 'open') continue;
    if (query.flags.has('embedded') && !it.embeddedFull) continue;

    const score = scoreEntry(entry, tokens);
    if (score <= 0) continue;
    scored.push({ item: it, score });
  }

  const rank = (it: GalleryItem) => (it.featuredRank == null ? 99999 : it.featuredRank);

  if (query.sort === 'random') {
    return scored
      .map((s) => ({ item: s.item, k: Math.random() }))
      .sort((a, b) => a.k - b.k)
      .map((s) => s.item);
  }

  if (query.sort === 'duration-asc') {
    return scored
      .sort(
        (a, b) =>
          (a.item.duration ?? Infinity) - (b.item.duration ?? Infinity) ||
          a.item.order - b.item.order
      )
      .map((s) => s.item);
  }

  if (query.sort === 'duration-desc') {
    return scored
      .sort(
        (a, b) =>
          (b.item.duration ?? -1) - (a.item.duration ?? -1) ||
          a.item.order - b.item.order
      )
      .map((s) => s.item);
  }

  if (query.sort === 'size-asc') {
    return scored
      .sort((a, b) => a.item.bytes - b.item.bytes || a.item.order - b.item.order)
      .map((s) => s.item);
  }

  if (query.sort === 'category') {
    return scored.sort((a, b) => a.item.order - b.item.order).map((s) => s.item);
  }

  if (query.sort === 'featured') {
    return scored
      .sort(
        (a, b) =>
          rank(a.item) - rank(b.item) ||
          Number(b.item.embeddedFull) - Number(a.item.embeddedFull) ||
          a.item.order - b.item.order
      )
      .map((s) => s.item);
  }

  // 默认 'relevance'：有搜索词按相关度排序，无搜索词优先内置高清 + 精选
  if (tokens.length > 0) {
    return scored
      .sort(
        (a, b) =>
          b.score - a.score ||
          rank(a.item) - rank(b.item) ||
          a.item.order - b.item.order
      )
      .map((s) => s.item);
  }

  return scored
    .sort(
      (a, b) =>
        Number(b.item.embeddedFull) - Number(a.item.embeddedFull) ||
        rank(a.item) - rank(b.item) ||
        a.item.order - b.item.order
    )
    .map((s) => s.item);
}
