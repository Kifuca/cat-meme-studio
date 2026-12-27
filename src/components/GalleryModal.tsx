import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FolderUp,
  Image as ImageIcon,
  Layers,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  GALLERY_COUNTS,
  GALLERY_TAGS,
  GalleryItem,
} from '../data/galleryCatalog';
import {
  GalleryFlagFilter,
  GallerySortKey,
  QUICK_SEARCH_CHIPS,
  searchGalleryItems,
} from '../engine/gallerySearch';
import {
  getGalleryThumbUrl,
  getMountedGalleryStats,
  resolveGalleryMedia,
} from '../store/galleryFolderBridge';
import { useProjectStore } from '../store/useProjectStore';

interface GalleryModalProps {
  open: boolean;
  bindTargetCharId?: string | null;
  onClose: () => void;
}

const PAGE_SIZE = 48;

function fmtBytes(n: number): string {
  if (!n || n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  open,
  bindTargetCharId = null,
  onClose,
}) => {
  const project = useProjectStore((s) => s.project);
  const galleryMountVersion = useProjectStore((s) => s.galleryMountVersion);
  const addGalleryItemToScene = useProjectStore((s) => s.addGalleryItemToScene);
  const setSceneBackgroundFromGallery = useProjectStore((s) => s.setSceneBackgroundFromGallery);
  const bindGalleryItemToCharacterSlot = useProjectStore((s) => s.bindGalleryItemToCharacterSlot);
  const mountLocalGalleryFolder = useProjectStore((s) => s.mountLocalGalleryFolder);
  const showToast = useProjectStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [tag, setTag] = useState('all');
  const [flags, setFlags] = useState<Set<GalleryFlagFilter>>(new Set());
  const [sort, setSort] = useState<GallerySortKey>('relevance');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  const folderRef = useRef<HTMLInputElement | null>(null);

  const mountStats = useMemo(() => {
    void galleryMountVersion;
    return getMountedGalleryStats();
  }, [galleryMountVersion]);

  const bindTargetChar = useMemo(
    () => (bindTargetCharId ? project.characters.find((c) => c.id === bindTargetCharId) ?? null : null),
    [bindTargetCharId, project.characters]
  );

  const results = useMemo(
    () =>
      searchGalleryItems({
        text: search,
        category,
        tag,
        flags,
        sort,
      }),
    [search, category, tag, flags, sort]
  );

  const visibleItems = useMemo(() => results.slice(0, visibleCount), [results, visibleCount]);

  if (!open) return null;

  const toggleFlag = (f: GalleryFlagFilter) => {
    setFlags((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
    setVisibleCount(PAGE_SIZE);
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setTag('all');
    setFlags(new Set());
    setSort('relevance');
    setVisibleCount(PAGE_SIZE);
  };

  const handleMountFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await mountLocalGalleryFolder(files);
    e.target.value = '';
  };

  const handleQuickUse = async (item: GalleryItem) => {
    if (bindTargetChar) {
      await bindGalleryItemToCharacterSlot(bindTargetChar.id, item.id);
      onClose();
      return;
    }
    if (item.category === 'background') {
      await setSceneBackgroundFromGallery(item.id);
    } else {
      await addGalleryItemToScene(item.id);
    }
    onClose();
  };

  const handleCopyPath = async (relPath: string) => {
    try {
      await navigator.clipboard.writeText(relPath);
      setCopiedPath(true);
      showToast(`已复制素材路径：${relPath}`);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      showToast('复制失败，请手动选中复制');
    }
  };

  const activeMedia = activeItem ? resolveGalleryMedia(activeItem) : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="comic-card w-full max-w-6xl h-[92dvh] rounded-2xl bg-studio-panel overflow-hidden shadow-comic-lg flex flex-col">
        {/* 顶栏 */}
        <div className="px-3 sm:px-5 py-3 border-b-2 border-studio-border bg-studio-pop flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-5 h-5 text-[#18181b] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-[#18181b] truncate">
                {bindTargetChar
                  ? `为「${bindTargetChar.name}」挑选画廊素材`
                  : `猫 MEME 内置素材档案馆 · ${GALLERY_COUNTS.groups} 条`}
              </div>
              <div className="text-[10px] font-bold text-[#18181b]/75 hidden sm:block">
                内置 465 条检索索引与高清预览 + 20 条绿幕猫视频开箱即用
                {mountStats.mounted
                  ? ` · 已挂载本地原文件 ${mountStats.matchedCount} 条`
                  : ' · 可挂载本地文件夹升级全量原视频/GIF'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => folderRef.current?.click()}
              className={`comic-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold ${
                mountStats.mounted
                  ? 'bg-studio-mint text-white'
                  : 'bg-studio-panel text-studio-ink'
              }`}
              title="选择本地「猫meme素材库」文件夹，一键将全部 465 条升级为完整原画 MP4/GIF"
            >
              <FolderUp className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {mountStats.mounted ? `已挂载 (${mountStats.matchedCount})` : '挂载原画文件夹'}
              </span>
            </button>
            <input
              ref={folderRef}
              type="file"
              multiple
              // @ts-expect-error webkitdirectory supported in Chromium/WebKit/Firefox
              webkitdirectory=""
              onChange={handleMountFolder}
              className="hidden"
            />
            <button
              type="button"
              onClick={onClose}
              className="comic-btn p-1.5 rounded-lg bg-studio-panel text-studio-ink"
              aria-label="关闭素材画廊"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 搜索 + 快捷同义词 + 分类与筛选 */}
        <div className="px-3 sm:px-5 py-2.5 border-b-2 border-studio-border bg-studio-muted/50 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-studio-subink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="智能搜索：老板 / 加班 / 破防 / 香蕉猫 / 绿幕 / 教室 / huh / happy..."
                className="comic-input w-full rounded-xl pl-9 pr-8 py-1.5 text-xs sm:text-sm font-bold"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-studio-subink hover:text-studio-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as GallerySortKey)}
              className="comic-input rounded-xl px-2.5 py-1.5 text-xs font-extrabold"
            >
              <option value="relevance">按相关度 / 推荐</option>
              <option value="featured">编辑精选优先</option>
              <option value="category">按编号顺序</option>
              <option value="duration-asc">时长：短 → 长</option>
              <option value="duration-desc">时长：长 → 短</option>
              <option value="size-asc">体积：小 → 大</option>
              <option value="random">随机逛逛</option>
            </select>

            <button
              type="button"
              onClick={() => {
                if (results.length > 0) {
                  setActiveItem(results[Math.floor(Math.random() * results.length)]);
                }
              }}
              className="comic-btn flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-studio-surface text-xs font-extrabold text-studio-ink"
              title="手气不错：随机抽一条"
            >
              <Shuffle className="w-3.5 h-3.5 text-studio-accent" />
              <span className="hidden sm:inline">随机抽一条</span>
            </button>
          </div>

          {/* 快捷同义词胶囊 + 特性筛选 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'embedded', label: '⚡ 内置高清直用' },
                { id: 'green', label: '🟢 绿幕可抠' },
                { id: 'audio', label: '🔊 有声' },
                { id: 'featured', label: '★ 编辑精选' },
                { id: 'open', label: '✓ 可商用' },
              ] as Array<{ id: GalleryFlagFilter; label: string }>
            ).map((fl) => {
              const on = flags.has(fl.id);
              return (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => toggleFlag(fl.id)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border-2 border-studio-border shrink-0 transition-colors ${
                    on
                      ? 'bg-studio-accent text-white'
                      : 'bg-studio-surface text-studio-ink hover:bg-studio-pop/40'
                  }`}
                >
                  {fl.label}
                </button>
              );
            })}
            <span className="text-studio-border/40 px-0.5">|</span>
            {QUICK_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setSearch(chip.query);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="px-2 py-0.5 rounded-full bg-studio-surface border border-studio-border/60 text-[10px] font-bold text-studio-subink hover:text-studio-ink hover:bg-studio-pop/40 shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* 分类标签行 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {GALLERY_CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border-2 border-studio-border shrink-0 transition-colors ${
                    active
                      ? 'bg-studio-pop text-[#18181b]'
                      : 'bg-studio-surface text-studio-subink hover:text-studio-ink'
                  }`}
                >
                  {c.label} <span className="opacity-70">{c.count}</span>
                </button>
              );
            })}
          </div>

          {/* 情绪标签行 */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setTag('all');
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 border border-studio-border/50 ${
                tag === 'all'
                  ? 'bg-studio-ink text-studio-panel'
                  : 'bg-studio-surface text-studio-subink hover:text-studio-ink'
              }`}
            >
              全部情绪
            </button>
            {GALLERY_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTag(t === tag ? 'all' : t);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border border-studio-border/40 ${
                  tag === t
                    ? 'bg-studio-sky text-white border-studio-border'
                    : 'bg-studio-surface text-studio-subink hover:text-studio-ink'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* 主体区域：左侧网格 + 右侧/弹窗详情预览 */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* 卡片网格 */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-studio-subink">
              <span>
                找到 <strong className="text-studio-ink">{results.length}</strong> 条素材
                {results.length > visibleItems.length ? `（当前展示 ${visibleItems.length} 条）` : ''}
              </span>
              {(search || category !== 'all' || tag !== 'all' || flags.size > 0) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-studio-accent hover:underline font-extrabold"
                >
                  重置全部筛选
                </button>
              )}
            </div>

            {results.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-studio-border/40 p-10 text-center space-y-2">
                <div className="text-sm font-black text-studio-ink">没有找到匹配的素材</div>
                <p className="text-xs text-studio-subink">
                  可以换一个口语关键词（如“加班 / 震惊 / 哭 / 无语 / 办公室”）或清空筛选条件
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="comic-btn px-3 py-1.5 rounded-xl bg-studio-pop text-[#18181b] text-xs font-extrabold"
                >
                  清空筛选
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                  {visibleItems.map((it) => {
                    const thumb = getGalleryThumbUrl(it.id);
                    const selected = activeItem?.id === it.id;
                    return (
                      <div
                        key={it.id}
                        onClick={() => setActiveItem(it)}
                        className={`comic-card group rounded-xl bg-studio-surface overflow-hidden cursor-pointer flex flex-col transition-transform hover:-translate-y-0.5 ${
                          selected ? 'ring-2 ring-studio-accent' : ''
                        }`}
                      >
                        <div className="relative h-28 bg-black/15 border-b-2 border-studio-border overflow-hidden">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={it.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-studio-subink">
                              无缩略图
                            </div>
                          )}
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[9px] font-bold">
                            {it.id}
                          </span>
                          <div className="absolute top-1 right-1 flex items-center gap-0.5">
                            {it.embeddedFull && (
                              <span className="px-1 py-0.5 rounded bg-studio-pop text-[#18181b] border border-[#18181b] text-[9px] font-black">
                                高清
                              </span>
                            )}
                            {it.featured && (
                              <span className="p-0.5 rounded bg-studio-accent text-white">
                                <Star className="w-2.5 h-2.5 fill-current" />
                              </span>
                            )}
                          </div>
                          <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between gap-1">
                            <span className="px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-bold">
                              {it.typeLabel}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {it.green && (
                                <span className="px-1 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-black">
                                  绿幕
                                </span>
                              )}
                              {it.hasAudio && (
                                <span className="p-0.5 rounded bg-sky-500 text-white">
                                  <Volume2 className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                          <div>
                            <div className="text-xs font-extrabold text-studio-ink truncate" title={it.title}>
                              {it.title}
                            </div>
                            <div className="text-[10px] text-studio-subink truncate">
                              {it.tags.slice(0, 2).join(' · ') || it.typeLabel}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleQuickUse(it);
                            }}
                            className="comic-btn w-full py-1 rounded-lg bg-studio-pop text-[#18181b] text-[10px] font-black"
                          >
                            {bindTargetChar
                              ? `设为${bindTargetChar.name}`
                              : it.category === 'background'
                                ? '设为当前背景'
                                : '+ 加入当前分镜'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {visibleItems.length < results.length && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                      className="comic-btn px-5 py-2 rounded-xl bg-studio-surface text-xs font-extrabold text-studio-ink"
                    >
                      加载更多（剩余 {results.length - visibleItems.length} 条）
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 右侧详情预览栏（大屏固定显示；移动端选中后浮层显示） */}
          {activeItem && activeMedia && (
            <div className="fixed inset-0 z-60 bg-black/60 lg:static lg:bg-transparent flex items-end lg:items-stretch justify-center lg:w-80 shrink-0 lg:border-l-2 border-studio-border">
              <div className="w-full max-h-[85dvh] lg:max-h-none bg-studio-panel rounded-t-2xl lg:rounded-none border-t-2 lg:border-t-0 border-studio-border flex flex-col overflow-hidden">
                <div className="px-3.5 py-2.5 border-b-2 border-studio-border bg-studio-muted/70 flex items-center justify-between shrink-0">
                  <span className="text-xs font-black text-studio-ink truncate">
                    {activeItem.id} · {activeItem.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveItem(null)}
                    className="p-1 rounded-md text-studio-subink hover:text-studio-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                  <div className="rounded-xl border-2 border-studio-border bg-black/85 overflow-hidden aspect-video flex items-center justify-center">
                    {activeMedia.mediaType === 'video' ? (
                      <video
                        key={activeMedia.url}
                        src={activeMedia.url}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <img
                        src={activeMedia.url}
                        alt={activeItem.title}
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    <span className="px-2 py-0.5 rounded-md bg-studio-muted text-[10px] font-extrabold text-studio-ink">
                      {activeItem.typeLabel}
                    </span>
                    {activeMedia.sourceMode === 'mounted' ? (
                      <span className="px-2 py-0.5 rounded-md bg-studio-mint text-white text-[10px] font-black">
                        已挂载原画
                      </span>
                    ) : activeMedia.sourceMode === 'embedded-full' ? (
                      <span className="px-2 py-0.5 rounded-md bg-studio-pop text-[#18181b] text-[10px] font-black">
                        内置高清原文件
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-studio-surface border border-studio-border text-[10px] font-bold text-studio-subink">
                        内置静帧预览（挂载文件夹可看原视频/GIF）
                      </span>
                    )}
                    {activeItem.green && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-black">
                        绿幕自动抠图
                      </span>
                    )}
                  </div>

                  {activeItem.subject && (
                    <p className="text-[11px] leading-relaxed text-studio-subink">{activeItem.subject}</p>
                  )}

                  <div className="rounded-xl bg-studio-surface border-2 border-studio-border p-2.5 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-studio-subink">原文件大小</span>
                      <span className="font-mono font-bold text-studio-ink">{fmtBytes(activeItem.bytes)}</span>
                    </div>
                    {activeItem.duration != null && (
                      <div className="flex justify-between">
                        <span className="text-studio-subink">时长</span>
                        <span className="font-mono font-bold text-studio-ink">{activeItem.duration}s</span>
                      </div>
                    )}
                    {activeItem.width && activeItem.height && (
                      <div className="flex justify-between">
                        <span className="text-studio-subink">尺寸</span>
                        <span className="font-mono font-bold text-studio-ink">
                          {activeItem.width}×{activeItem.height}
                        </span>
                      </div>
                    )}
                    <div className="pt-1 border-t border-studio-border/20 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-studio-subink truncate" title={activeItem.file}>
                        {activeItem.file}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyPath(activeItem.file)}
                        className="shrink-0 text-studio-sky font-extrabold flex items-center gap-0.5 text-[10px]"
                      >
                        {copiedPath ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedPath ? '已复制' : '复制路径'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleQuickUse(activeItem)}
                      className="comic-btn w-full py-2 rounded-xl bg-studio-accent text-white text-xs font-black flex items-center justify-center gap-1.5"
                    >
                      {activeItem.category === 'background' ? (
                        <>
                          <ImageIcon className="w-4 h-4" />
                          <span>设为当前分镜背景</span>
                        </>
                      ) : (
                        <>
                          <Layers className="w-4 h-4" />
                          <span>
                            {bindTargetChar
                              ? `绑定到「${bindTargetChar.name}」槽位`
                              : '加入当前分镜画布'}
                          </span>
                        </>
                      )}
                    </button>

                    {!bindTargetChar && activeItem.category !== 'background' && (
                      <button
                        type="button"
                        onClick={() => {
                          void setSceneBackgroundFromGallery(activeItem.id);
                          onClose();
                        }}
                        className="comic-btn w-full py-1.5 rounded-xl bg-studio-surface text-studio-ink text-xs font-extrabold"
                      >
                        作为当前分镜背景使用
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
