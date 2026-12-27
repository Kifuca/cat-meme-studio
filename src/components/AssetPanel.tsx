import React, { useMemo, useRef, useState } from 'react';
import {
  Cat,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FolderUp,
  Grid2x2,
  Image as ImageIcon,
  LayoutTemplate,
  Maximize2,
  Music,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { GALLERY_CATEGORIES, GALLERY_ITEMS } from '../data/galleryCatalog';
import { BACKGROUND_PRESETS } from '../data/presets';
import { MEME_TEMPLATES, TEMPLATE_CATEGORIES, TemplateCategory } from '../data/templates';
import { MANIFEST_EXAMPLE_JSON } from '../engine/assetLoader';
import { globalAudioMixer } from '../engine/audioMixer';
import {
  GalleryFlagFilter,
  QUICK_SEARCH_CHIPS,
  searchGalleryItems,
} from '../engine/gallerySearch';
import { getGalleryThumbUrl, getMountedGalleryStats } from '../store/galleryFolderBridge';
import { FolderImportReport, useProjectStore } from '../store/useProjectStore';
import { AssetItem } from '../types/project';

type PanelTab = 'gallery' | 'characters' | 'backgrounds' | 'audio' | 'templates';

interface AssetPanelProps {
  onOpenScriptFromCurrent: () => void;
  onOpenGalleryModal: (bindTargetCharId?: string | null) => void;
  onAssetApplied?: () => void;
}

export const AssetPanel: React.FC<AssetPanelProps> = ({
  onOpenScriptFromCurrent,
  onOpenGalleryModal,
  onAssetApplied,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('gallery');
  const [gallerySearch, setGallerySearch] = useState('');
  const [galleryCat, setGalleryCat] = useState('all');
  const [galleryFlags, setGalleryFlags] = useState<Set<GalleryFlagFilter>>(new Set());
  const [galleryLimit, setGalleryLimit] = useState(24);

  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCat, setTemplateCat] = useState<'全部' | TemplateCategory>('全部');
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [showManifestGuide, setShowManifestGuide] = useState(false);
  const [folderReport, setFolderReport] = useState<FolderImportReport | null>(null);

  const project = useProjectStore((s) => s.project);
  const selectedSceneId = useProjectStore((s) => s.selectedSceneId);
  const galleryMountVersion = useProjectStore((s) => s.galleryMountVersion);
  const addLayerFromAsset = useProjectStore((s) => s.addLayerFromAsset);
  const updateScene = useProjectStore((s) => s.updateScene);
  const addSfxToScene = useProjectStore((s) => s.addSfxToScene);
  const setBackgroundMusic = useProjectStore((s) => s.setBackgroundMusic);
  const updateBgmVolume = useProjectStore((s) => s.updateBgmVolume);
  const addGalleryItemToScene = useProjectStore((s) => s.addGalleryItemToScene);
  const setSceneBackgroundFromGallery = useProjectStore((s) => s.setSceneBackgroundFromGallery);
  const mountLocalGalleryFolder = useProjectStore((s) => s.mountLocalGalleryFolder);
  const uploadMediaFiles = useProjectStore((s) => s.uploadMediaFiles);
  const deleteUploadedAsset = useProjectStore((s) => s.deleteUploadedAsset);
  const replaceCharacterSlotAsset = useProjectStore((s) => s.replaceCharacterSlotAsset);
  const importAssetFolder = useProjectStore((s) => s.importAssetFolder);
  const applyTemplate = useProjectStore((s) => s.applyTemplate);
  const showToast = useProjectStore((s) => s.showToast);

  const charUploadRef = useRef<HTMLInputElement | null>(null);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const galleryMountInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetCharIdRef = useRef<string | null>(null);

  const currentSceneId = selectedSceneId ?? project.scenes[0]?.id ?? null;
  const assetById = useMemo(() => new Map(project.assets.map((a) => [a.id, a])), [project.assets]);

  const mountStats = useMemo(() => {
    void galleryMountVersion;
    return getMountedGalleryStats();
  }, [galleryMountVersion]);

  const galleryResults = useMemo(
    () =>
      searchGalleryItems({
        text: gallerySearch,
        category: galleryCat,
        tag: 'all',
        flags: galleryFlags,
        sort: 'relevance',
      }),
    [gallerySearch, galleryCat, galleryFlags]
  );

  const galleryBackgroundItems = useMemo(
    () => GALLERY_ITEMS.filter((it) => it.category === 'background'),
    []
  );

  const uploadedCharAssets = useMemo(
    () => project.assets.filter((a) => a.kind === 'character' && a.source === 'uploaded'),
    [project.assets]
  );
  const uploadedBgAssets = useMemo(
    () => project.assets.filter((a) => a.kind === 'background' && a.source !== 'gallery'),
    [project.assets]
  );
  const sfxAssets = useMemo(
    () => project.assets.filter((a) => a.kind === 'sfx'),
    [project.assets]
  );
  const bgmAssets = useMemo(
    () => project.assets.filter((a) => a.kind === 'bgm' || a.kind === 'sfx'),
    [project.assets]
  );

  const filteredTemplates = useMemo(() => {
    const kw = templateSearch.trim().toLowerCase();
    return MEME_TEMPLATES.filter((t) => {
      if (templateCat !== '全部' && t.category !== templateCat) return false;
      if (!kw) return true;
      const blob = `${t.name} ${t.category} ${t.description} ${t.tags.join(' ')} ${t.aspectRatio}`.toLowerCase();
      return kw.split(/\s+/).every((tok) => blob.includes(tok));
    });
  }, [templateCat, templateSearch]);

  const toggleGalleryFlag = (flag: GalleryFlagFilter) => {
    setGalleryFlags((prev) => {
      const next = new Set(prev);
      if (next.has(flag)) next.delete(flag);
      else next.add(flag);
      return next;
    });
    setGalleryLimit(24);
  };

  const triggerReplaceCharacter = (charId: string) => {
    replaceTargetCharIdRef.current = charId;
    replaceInputRef.current?.click();
  };

  const handleReplaceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const charId = replaceTargetCharIdRef.current;
    if (!file || !charId) return;
    await replaceCharacterSlotAsset(charId, file);
  };

  const handleFolderImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const report = await importAssetFolder(files);
    e.target.value = '';
    setFolderReport(report);
    showToast(
      `文件夹导入完成：匹配 ${report.matchedSlots.length} 个角色槽位，新增 ${report.addedLibraryCount} 个素材`
    );
  };

  const handleGalleryMount = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await mountLocalGalleryFolder(files);
    e.target.value = '';
  };

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(MANIFEST_EXAMPLE_JSON);
      showToast('已复制 manifest.json 示例到剪贴板');
    } catch {
      showToast('复制失败，请手动展开复制');
    }
  };

  const renderMediaThumb = (asset?: AssetItem, emptyLabel = '点击上传素材') => {
    if (!asset?.url) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-studio-subink border-2 border-dashed border-studio-border/35 rounded-md">
          <Upload className="w-3.5 h-3.5 opacity-70" />
          <span>{emptyLabel}</span>
        </div>
      );
    }
    if (asset.mediaType === 'video') {
      const poster = asset.galleryId ? getGalleryThumbUrl(asset.galleryId) : undefined;
      return (
        <video
          src={asset.url}
          poster={poster}
          muted
          playsInline
          preload="metadata"
          className="w-full h-full object-contain bg-black/20"
        />
      );
    }
    return <img src={asset.url} alt={asset.name} className="w-full h-full object-contain" />;
  };

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'gallery', label: '画廊', icon: <Grid2x2 className="w-4 h-4" /> },
    { id: 'characters', label: '角色', icon: <Cat className="w-4 h-4" /> },
    { id: 'backgrounds', label: '背景', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'audio', label: '音效', icon: <Music className="w-4 h-4" /> },
    { id: 'templates', label: '模板', icon: <LayoutTemplate className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-full lg:w-[300px] shrink-0 bg-studio-panel lg:border-r-2 border-studio-border flex flex-col min-h-0 h-full">
      {/* 顶部波普 5 标签切换 */}
      <div className="grid grid-cols-5 border-b-2 border-studio-border bg-studio-muted p-1.5 gap-1 shrink-0">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-extrabold transition-all ${
                active
                  ? 'bg-studio-pop text-[#18181b] border-2 border-studio-border shadow-comic-sm'
                  : 'text-studio-subink hover:text-studio-ink border-2 border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 内容滚动区 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5 min-h-0">
        {/* ================= 内置素材画廊 (465 条) ================= */}
        {activeTab === 'gallery' && (
          <>
            {/* 智能搜索框 */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-studio-subink absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={gallerySearch}
                onChange={(e) => {
                  setGallerySearch(e.target.value);
                  setGalleryLimit(24);
                }}
                placeholder="搜：老板/加班/破防/哭/绿幕/教室..."
                className="comic-input w-full rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold"
              />
              {gallerySearch && (
                <button
                  type="button"
                  onClick={() => setGallerySearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subink hover:text-studio-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* 全屏画廊 + 挂载原文件按钮 */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onOpenGalleryModal(null)}
                className="comic-btn flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-studio-pop text-[#18181b] text-[11px] font-black"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>展开完整画廊</span>
              </button>
              <button
                type="button"
                onClick={() => galleryMountInputRef.current?.click()}
                className={`comic-btn flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold ${
                  mountStats.mounted
                    ? 'bg-studio-mint text-white'
                    : 'bg-studio-surface text-studio-ink'
                }`}
                title="选择 D:\676767\猫meme素材库 文件夹，解锁全部 465 条原始 MP4 / GIF"
              >
                <FolderUp className="w-3.5 h-3.5" />
                <span>{mountStats.mounted ? `已挂 ${mountStats.matchedCount}` : '挂载原画包'}</span>
              </button>
            </div>
            <input
              ref={galleryMountInputRef}
              type="file"
              multiple
              // @ts-expect-error webkitdirectory
              webkitdirectory=""
              onChange={handleGalleryMount}
              className="hidden"
            />

            {/* 快捷同义词胶囊 */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {QUICK_SEARCH_CHIPS.map((chip) => {
                const active = gallerySearch.trim() === chip.query;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setGallerySearch(active ? '' : chip.query);
                      setGalleryLimit(24);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-studio-border shrink-0 transition-colors ${
                      active
                        ? 'bg-studio-accent text-white'
                        : 'bg-studio-surface text-studio-subink hover:text-studio-ink'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* 特性筛选 + 分区下拉 */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <select
                value={galleryCat}
                onChange={(e) => {
                  setGalleryCat(e.target.value);
                  setGalleryLimit(24);
                }}
                className="comic-input flex-1 min-w-[120px] rounded-lg px-2 py-1 text-[11px] font-extrabold"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.count})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => toggleGalleryFlag('embedded')}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border-2 border-studio-border ${
                  galleryFlags.has('embedded')
                    ? 'bg-studio-pop text-[#18181b]'
                    : 'bg-studio-surface text-studio-subink'
                }`}
                title="仅显示内置高清原视频/背景/透明PNG"
              >
                ⚡高清
              </button>
              <button
                type="button"
                onClick={() => toggleGalleryFlag('green')}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border-2 border-studio-border ${
                  galleryFlags.has('green')
                    ? 'bg-emerald-500 text-white'
                    : 'bg-studio-surface text-studio-subink'
                }`}
              >
                绿幕
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] font-bold text-studio-subink">
              <span>命中 {galleryResults.length} 条 · 点击直接加入画布</span>
              {(gallerySearch || galleryCat !== 'all' || galleryFlags.size > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setGallerySearch('');
                    setGalleryCat('all');
                    setGalleryFlags(new Set());
                  }}
                  className="text-studio-accent hover:underline font-extrabold"
                >
                  清空
                </button>
              )}
            </div>

            {galleryResults.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-studio-border/40 p-5 text-center text-[11px] text-studio-subink">
                没有找到匹配素材，试试搜「老板」「哭」「震惊」「跳舞」
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {galleryResults.slice(0, galleryLimit).map((it) => {
                    const thumb = getGalleryThumbUrl(it.id);
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => {
                          void addGalleryItemToScene(it.id);
                          onAssetApplied?.();
                        }}
                        className="comic-card group rounded-xl bg-studio-surface overflow-hidden text-left hover:-translate-y-0.5 transition-transform"
                      >
                        <div className="relative h-20 bg-black/15 border-b-2 border-studio-border overflow-hidden">
                          {thumb && (
                            <img
                              src={thumb}
                              alt={it.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/75 text-white font-mono text-[8px] font-bold">
                            {it.id}
                          </span>
                          {it.embeddedFull && (
                            <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-studio-pop text-[#18181b] border border-[#18181b] text-[8px] font-black">
                              高清
                            </span>
                          )}
                          {it.green && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-emerald-500 text-white text-[8px] font-black">
                              绿幕
                            </span>
                          )}
                        </div>
                        <div className="p-1.5">
                          <div className="text-[11px] font-extrabold text-studio-ink truncate">
                            {it.title}
                          </div>
                          <div className="text-[9px] font-bold text-studio-subink truncate">
                            {it.tags[0] || it.typeLabel}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {galleryLimit < galleryResults.length && (
                  <button
                    type="button"
                    onClick={() => setGalleryLimit((n) => n + 24)}
                    className="comic-btn w-full py-1.5 rounded-xl bg-studio-surface text-xs font-extrabold text-studio-ink"
                  >
                    加载更多（剩余 {galleryResults.length - galleryLimit} 条）
                  </button>
                )}
              </>
            )}
          </>
        )}

        {/* ================= 角色槽位 & 上传 ================= */}
        {activeTab === 'characters' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => charUploadRef.current?.click()}
                className="comic-btn flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-studio-accent text-white text-xs font-extrabold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>上传猫素材</span>
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="comic-btn flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-studio-surface text-studio-ink text-xs font-extrabold"
                title="选择包含猫素材的文件夹批量导入"
              >
                <FolderUp className="w-3.5 h-3.5 text-studio-sky" />
                <span>导入文件夹</span>
              </button>
            </div>

            <input
              ref={charUploadRef}
              type="file"
              multiple
              accept="image/*,video/webm,video/mp4"
              onChange={(e) => {
                if (e.target.files) void uploadMediaFiles(e.target.files, 'character');
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              // @ts-expect-error webkitdirectory supported in Chromium/WebKit/Firefox
              webkitdirectory=""
              onChange={handleFolderImport}
              className="hidden"
            />
            <input
              ref={replaceInputRef}
              type="file"
              accept="image/*,video/webm,video/mp4"
              onChange={handleReplaceFileChange}
              className="hidden"
            />

            {folderReport && (
              <div className="comic-card rounded-xl bg-studio-pop/25 p-2.5 text-[11px] space-y-1.5">
                <div className="flex items-center justify-between font-extrabold text-studio-ink">
                  <span>素材包导入结果</span>
                  <button
                    type="button"
                    onClick={() => setFolderReport(null)}
                    className="text-studio-subink hover:text-studio-ink underline"
                  >
                    关闭
                  </button>
                </div>
                {folderReport.matchedSlots.length > 0 ? (
                  <ul className="space-y-0.5 text-studio-ink">
                    {folderReport.matchedSlots.map((m, idx) => (
                      <li key={`${m.slotId}_${idx}`} className="truncate">
                        • <span className="font-extrabold">{m.slotId}</span> ← {m.filename}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-studio-subink">未按文件名匹配槽位，已全部放入自定义库。</p>
                )}
                <p className="text-studio-subink">
                  新增库素材 {folderReport.addedLibraryCount} 个 · 跳过 {folderReport.skippedCount} 个
                </p>
              </div>
            )}

            {/* 6 个常用角色槽位（已默认绑定绿幕真猫，可从画廊换装或本地上传） */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-studio-ink">常用角色槽位</span>
                <span className="text-[10px] font-bold text-studio-subink">点击加入 · 右上换装</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {project.characters
                  .filter((c) => c.slotId)
                  .map((char) => {
                    const asset = char.defaultAssetId ? assetById.get(char.defaultAssetId) : undefined;
                    const isBound = Boolean(asset?.url);
                    return (
                      <div
                        key={char.id}
                        className="comic-card group relative rounded-xl bg-studio-surface overflow-hidden hover:-translate-y-0.5 transition-transform"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isBound && asset) {
                              addLayerFromAsset(asset.id, char.id);
                              onAssetApplied?.();
                            } else {
                              triggerReplaceCharacter(char.id);
                            }
                          }}
                          title={isBound ? '点击加入当前分镜' : '点击上传并绑定此角色素材'}
                          className="w-full p-2 flex flex-col items-center gap-1.5 text-left"
                        >
                          <div className="w-full h-20 rounded-lg bg-studio-muted/70 border border-studio-border/25 flex items-center justify-center overflow-hidden p-1">
                            {renderMediaThumb(asset, '上传绑定')}
                          </div>
                          <div className="w-full flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-studio-ink truncate">
                              {char.name}
                            </span>
                            <span className="text-[9px] font-mono font-bold px-1 rounded bg-studio-muted text-studio-subink">
                              {char.slotId}
                            </span>
                          </div>
                        </button>
                        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenGalleryModal(char.id);
                            }}
                            title="从内置画廊挑一只猫替换"
                            className="p-1 rounded-lg bg-studio-pop text-[#18181b] border-2 border-studio-border shadow-comic-sm"
                          >
                            <Sparkles className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerReplaceCharacter(char.id);
                            }}
                            title="上传本地文件替换此角色"
                            className="p-1 rounded-lg bg-studio-panel hover:bg-studio-pop text-studio-ink hover:text-[#18181b] border-2 border-studio-border shadow-comic-sm transition-colors"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* 我的上传素材 */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-studio-ink">
                  我的上传素材 ({uploadedCharAssets.length})
                </span>
                <span className="text-[10px] font-bold text-studio-subink">本地缓存</span>
              </div>
              {uploadedCharAssets.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-studio-border/45 bg-studio-muted/40 p-3 text-center text-[11px] font-medium text-studio-subink leading-relaxed">
                  支持 PNG / GIF / 绿幕 WebM / MP4
                  <br />
                  上传视频自动开启绿幕抠图
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {uploadedCharAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="comic-card group relative rounded-xl bg-studio-surface overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          addLayerFromAsset(asset.id);
                          onAssetApplied?.();
                        }}
                        className="w-full p-2 flex flex-col items-center gap-1"
                      >
                        <div className="w-full h-16 rounded-lg bg-studio-muted/70 overflow-hidden flex items-center justify-center">
                          {renderMediaThumb(asset)}
                        </div>
                        <span className="w-full text-[11px] font-bold text-studio-ink truncate text-left">
                          {asset.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteUploadedAsset(asset.id)}
                        title="删除此素材"
                        className="absolute top-1 right-1 p-1 rounded-lg bg-studio-panel border border-studio-border text-studio-subink hover:text-studio-rose opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* manifest.json 本地素材包说明 */}
            <div className="rounded-xl bg-studio-muted/60 border-2 border-studio-border overflow-hidden">
              <button
                type="button"
                onClick={() => setShowManifestGuide((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-extrabold text-studio-ink hover:bg-studio-muted"
              >
                <span>本地素材包清单 (manifest.json)</span>
                {showManifestGuide ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
              {showManifestGuide && (
                <div className="px-3 pb-3 space-y-2 border-t-2 border-studio-border pt-2 bg-studio-surface">
                  <p className="text-[10px] leading-relaxed text-studio-subink">
                    单文件 HTML 直接点「画廊 → 挂载原画包」即可；工程版可放进{' '}
                    <code className="font-bold text-studio-accent">public/assets/cats/</code>。
                  </p>
                  <pre className="p-2 rounded-lg bg-studio-muted text-[10px] text-studio-ink overflow-x-auto leading-relaxed font-mono border border-studio-border/30">
                    {MANIFEST_EXAMPLE_JSON}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void handleCopyManifest()}
                    className="comic-btn w-full py-1.5 rounded-lg bg-studio-pop text-[#18181b] text-[11px] font-extrabold flex items-center justify-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>复制 manifest.json 示例</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= 背景（18 张实景 + 渐变 + 上传） ================= */}
        {activeTab === 'backgrounds' && (
          <>
            <button
              type="button"
              onClick={() => bgUploadRef.current?.click()}
              className="comic-btn w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-studio-accent text-white text-xs font-extrabold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>上传本地背景图 / 视频</span>
            </button>
            <input
              ref={bgUploadRef}
              type="file"
              multiple
              accept="image/*,video/webm,video/mp4"
              onChange={(e) => {
                if (e.target.files) void uploadMediaFiles(e.target.files, 'background');
                e.target.value = '';
              }}
              className="hidden"
            />

            {/* 内置 18 张真实场景背景 */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-studio-ink">
                  内置实景背景 ({galleryBackgroundItems.length})
                </span>
                <span className="text-[10px] font-bold text-studio-subink">点击应用到本幕</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {galleryBackgroundItems.map((bg) => {
                  const thumb = getGalleryThumbUrl(bg.id);
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        void setSceneBackgroundFromGallery(bg.id);
                        onAssetApplied?.();
                      }}
                      className="comic-card rounded-xl overflow-hidden text-left bg-studio-surface hover:-translate-y-0.5 transition-transform"
                    >
                      <div className="h-16 w-full bg-black/20 border-b-2 border-studio-border overflow-hidden">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={bg.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="px-2 py-1 text-[11px] font-extrabold text-studio-ink truncate">
                        {bg.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 纯色与渐变 */}
            <div>
              <div className="text-xs font-black text-studio-ink mb-2">纯色与渐变底色</div>
              <div className="grid grid-cols-2 gap-2">
                {BACKGROUND_PRESETS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => {
                      if (!currentSceneId) return;
                      updateScene(currentSceneId, {
                        background: { type: bg.type, value: bg.value },
                      });
                      onAssetApplied?.();
                    }}
                    className="comic-card rounded-xl overflow-hidden text-left bg-studio-surface hover:-translate-y-0.5 transition-transform"
                  >
                    <div
                      className="h-12 w-full border-b-2 border-studio-border"
                      style={{ background: bg.value }}
                    />
                    <div className="px-2 py-1 text-[11px] font-extrabold text-studio-ink truncate">
                      {bg.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {uploadedBgAssets.length > 0 && (
              <div>
                <div className="text-xs font-black text-studio-ink mb-2">已上传背景</div>
                <div className="grid grid-cols-2 gap-2">
                  {uploadedBgAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="comic-card group relative rounded-xl overflow-hidden bg-studio-surface"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentSceneId) return;
                          updateScene(currentSceneId, {
                            background: {
                              type: asset.mediaType === 'video' ? 'video' : 'image',
                              value: asset.id,
                            },
                          });
                          onAssetApplied?.();
                        }}
                        className="w-full text-left"
                      >
                        <div className="h-14 w-full bg-black/20 border-b-2 border-studio-border overflow-hidden">
                          {renderMediaThumb(asset)}
                        </div>
                        <div className="px-2 py-1 text-[11px] font-bold text-studio-ink truncate">
                          {asset.name}
                        </div>
                      </button>
                      {asset.source === 'uploaded' && (
                        <button
                          type="button"
                          onClick={() => void deleteUploadedAsset(asset.id)}
                          className="absolute top-1 right-1 p-1 rounded-lg bg-studio-panel border border-studio-border text-studio-subink hover:text-studio-rose opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ================= 音效与 BGM ================= */}
        {activeTab === 'audio' && (
          <>
            <button
              type="button"
              onClick={() => audioUploadRef.current?.click()}
              className="comic-btn w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-studio-accent text-white text-xs font-extrabold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>上传本地音效 / BGM</span>
            </button>
            <input
              ref={audioUploadRef}
              type="file"
              multiple
              accept="audio/*"
              onChange={(e) => {
                if (e.target.files) void uploadMediaFiles(e.target.files, 'sfx');
                e.target.value = '';
              }}
              className="hidden"
            />

            {/* 全局 BGM */}
            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-studio-ink flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-studio-accent" />
                  全局背景音乐 (BGM)
                </span>
                {project.backgroundMusic && (
                  <button
                    type="button"
                    onClick={() => setBackgroundMusic(null)}
                    className="text-[10px] font-bold text-studio-rose hover:underline"
                  >
                    关闭
                  </button>
                )}
              </div>
              <select
                value={project.backgroundMusic?.assetId ?? ''}
                onChange={(e) => setBackgroundMusic(e.target.value || null)}
                className="comic-input w-full rounded-lg px-2 py-1.5 text-xs font-bold"
              >
                <option value="">无背景音乐</option>
                {bgmAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {project.backgroundMusic && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink">
                    <span>BGM 音量</span>
                    <span>{Math.round(project.backgroundMusic.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={project.backgroundMusic.volume}
                    onChange={(e) => updateBgmVolume(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* 分镜特效音 */}
            <div>
              <div className="text-xs font-black text-studio-ink mb-2">
                分镜音效库 ({sfxAssets.length})
              </div>
              {sfxAssets.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-studio-border/45 bg-studio-muted/40 p-3 text-center text-[11px] font-medium text-studio-subink leading-relaxed">
                  已关闭默认合成音效，暂未上传本地音频
                  <br />
                  上传 MP3 / WAV 后可试听并加入分镜或设为 BGM
                </div>
              ) : (
                <div className="space-y-2">
                  {sfxAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="comic-card flex items-center justify-between gap-2 rounded-xl bg-studio-surface px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => void globalAudioMixer.previewAsset(asset)}
                        title="试听音效"
                        className="comic-btn p-1.5 rounded-full bg-studio-pop text-[#18181b] shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-studio-ink truncate">{asset.name}</div>
                        <div className="text-[10px] font-medium text-studio-subink">本地音频</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (currentSceneId) addSfxToScene(currentSceneId, asset.id);
                        }}
                        className="comic-btn p-1.5 rounded-lg bg-studio-surface hover:bg-studio-accent hover:text-white text-studio-ink shrink-0"
                        title="添加到当前分镜"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= 升级版内置模板（8 套实景真猫） ================= */}
        {activeTab === 'templates' && (
          <>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-studio-subink absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="搜索模板：加班 / 周五 / 减肥 / 横屏..."
                className="comic-input w-full rounded-xl pl-8 pr-7 py-1.5 text-xs font-bold"
              />
              {templateSearch && (
                <button
                  type="button"
                  onClick={() => setTemplateSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subink hover:text-studio-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenScriptFromCurrent}
              className="comic-btn w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-studio-pop text-[#18181b] text-xs font-extrabold"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>导出当前模板台词去剧本改写</span>
            </button>

            {/* 分类筛选 */}
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTemplateCat(cat)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border-2 border-studio-border transition-colors ${
                    templateCat === cat
                      ? 'bg-studio-accent text-white shadow-comic-sm'
                      : 'bg-studio-surface text-studio-subink hover:text-studio-ink'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* 模板卡片 */}
            <div className="space-y-3">
              {filteredTemplates.map((tpl) => {
                const confirming = pendingTemplateId === tpl.id;
                const coverThumb = tpl.coverGalleryId ? getGalleryThumbUrl(tpl.coverGalleryId) : '';
                return (
                  <div
                    key={tpl.id}
                    className="comic-card rounded-2xl bg-studio-surface overflow-hidden"
                  >
                    <div
                      className="relative h-20 px-3 flex items-center justify-between border-b-2 border-studio-border overflow-hidden"
                      style={{
                        background: `linear-gradient(125deg, ${tpl.accentColor} 0%, ${tpl.accentColor}cc 100%)`,
                      }}
                    >
                      {coverThumb && (
                        <img
                          src={coverThumb}
                          alt={tpl.name}
                          className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity"
                        />
                      )}
                      <div className="relative z-10 min-w-0 pr-2">
                        <div className="text-xs font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] font-bold text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
                          {tpl.durationHint}
                        </div>
                      </div>
                      <span className="relative z-10 px-2 py-0.5 rounded-md bg-white text-[#18181b] border-2 border-[#18181b] text-[10px] font-mono font-black shrink-0">
                        {tpl.aspectRatio}
                      </span>
                    </div>

                    <div className="p-2.5 space-y-2">
                      <p className="text-[11px] font-medium text-studio-subink leading-relaxed">
                        {tpl.description}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {tpl.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded-md bg-studio-muted text-[10px] font-bold text-studio-subink"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      {confirming ? (
                        <div className="rounded-xl bg-studio-pop/25 border-2 border-studio-border p-2 space-y-1.5">
                          <div className="text-[10px] font-bold text-studio-ink">
                            替换当前分镜，<strong>保留已上传素材</strong>（可撤销）
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                applyTemplate(tpl.id, true);
                                setPendingTemplateId(null);
                                onAssetApplied?.();
                              }}
                              className="comic-btn py-1 rounded-lg bg-studio-accent text-white text-[11px] font-extrabold"
                            >
                              确认套用
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingTemplateId(null)}
                              className="comic-btn py-1 rounded-lg bg-studio-surface text-studio-ink text-[11px] font-bold"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingTemplateId(tpl.id)}
                          className="comic-btn w-full py-1.5 rounded-xl bg-studio-muted hover:bg-studio-pop text-studio-ink hover:text-[#18181b] text-xs font-extrabold"
                        >
                          套用此模板
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
