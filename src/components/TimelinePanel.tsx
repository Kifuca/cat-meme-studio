import React, { useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getGalleryThumbUrl } from '../store/galleryFolderBridge';
import { useProjectStore } from '../store/useProjectStore';
import { getProjectDuration } from '../types/project';

interface TimelinePanelProps {
  fullHeight?: boolean;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({ fullHeight = false }) => {
  const project = useProjectStore((s) => s.project);
  const currentTime = useProjectStore((s) => s.currentTime);
  const selectedSceneId = useProjectStore((s) => s.selectedSceneId);
  const isPlaying = useProjectStore((s) => s.isPlaying);

  const setCurrentTime = useProjectStore((s) => s.setCurrentTime);
  const setIsPlaying = useProjectStore((s) => s.setIsPlaying);
  const selectScene = useProjectStore((s) => s.selectScene);
  const addScene = useProjectStore((s) => s.addScene);
  const duplicateScene = useProjectStore((s) => s.duplicateScene);
  const deleteScene = useProjectStore((s) => s.deleteScene);
  const moveScene = useProjectStore((s) => s.moveScene);
  const updateScene = useProjectStore((s) => s.updateScene);

  const scrubberRef = useRef<HTMLDivElement | null>(null);

  const totalDuration = useMemo(() => Math.max(0.5, getProjectDuration(project)), [project]);
  const assetById = useMemo(() => new Map(project.assets.map((a) => [a.id, a])), [project.assets]);

  const sceneRanges = useMemo(() => {
    let cursor = 0;
    return project.scenes.map((scene) => {
      const dur = Math.max(0.5, scene.duration);
      const start = cursor;
      const end = cursor + dur;
      cursor = end;
      return { scene, start, end, dur };
    });
  }, [project.scenes]);

  const seekByClientX = (clientX: number) => {
    const bar = scrubberRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setCurrentTime(ratio * totalDuration);
  };

  const handleScrubDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPlaying) setIsPlaying(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    seekByClientX(e.clientX);
  };

  const handleScrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    seekByClientX(e.clientX);
  };

  const playheadPercent = Math.max(0, Math.min(100, (currentTime / totalDuration) * 100));

  return (
    <section
      className={`${
        fullHeight ? 'h-full flex-1' : 'h-48 shrink-0 border-t-2'
      } bg-studio-panel border-studio-border flex flex-col select-none min-h-0`}
    >
      {/* 顶部全局进度条与操作栏 */}
      <div className="h-10 shrink-0 px-3 border-b-2 border-studio-border bg-studio-muted/70 flex items-center gap-2 sm:gap-3">
        <span className="text-[11px] sm:text-xs font-black text-studio-ink shrink-0">
          时间轴 · {project.scenes.length} 幕 ({totalDuration.toFixed(1)}s)
        </span>

        {/* 触感可拖动总进度条 */}
        <div
          ref={scrubberRef}
          onPointerDown={handleScrubDown}
          onPointerMove={handleScrubMove}
          className="relative flex-1 h-6 flex items-center cursor-ew-resize touch-none"
          title="点击或拖动调整播放时间"
        >
          <div className="w-full h-2.5 rounded-full bg-studio-surface border-2 border-studio-border overflow-hidden">
            <div
              className="h-full bg-studio-accent"
              style={{ width: `${playheadPercent}%` }}
            />
          </div>
          {sceneRanges.slice(1).map((r) => (
            <div
              key={`tick_${r.scene.id}`}
              className="absolute top-1.5 bottom-1.5 w-0.5 bg-studio-border/60 pointer-events-none"
              style={{ left: `${(r.start / totalDuration) * 100}%` }}
            />
          ))}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-studio-pop border-2 border-studio-border shadow-comic-sm pointer-events-none"
            style={{ left: `${playheadPercent}%` }}
          />
        </div>

        <button
          type="button"
          onClick={addScene}
          className="comic-btn flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-studio-pop text-[#18181b] text-[11px] sm:text-xs font-extrabold shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>新增分镜</span>
        </button>
      </div>

      {/* 分镜卡片轨道（移动端全高模式支持网格/纵向滚动，桌面横向滑轨） */}
      <div
        className={`flex-1 p-2.5 ${
          fullHeight
            ? 'overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start'
            : 'overflow-x-auto overflow-y-hidden flex items-stretch gap-3'
        }`}
      >
        {sceneRanges.map(({ scene, start, end, dur }, index) => {
          const isSelected = scene.id === selectedSceneId;
          const isCurrentPlay =
            currentTime >= start && (currentTime < end || index === sceneRanges.length - 1);
          const firstSub = scene.subtitles[0]?.text;
          const cardWidth = Math.max(186, Math.min(280, Math.round(dur * 58)));

          let bgThumbUrl = '';
          if (scene.background.type === 'image' || scene.background.type === 'video') {
            const bgAsset = assetById.get(scene.background.value);
            if (bgAsset?.galleryId) {
              bgThumbUrl = getGalleryThumbUrl(bgAsset.galleryId);
            } else if (bgAsset?.url && bgAsset.mediaType !== 'video') {
              bgThumbUrl = bgAsset.url;
            }
          }

          return (
            <div
              key={scene.id}
              onClick={() => selectScene(scene.id, true)}
              style={fullHeight ? undefined : { width: `${cardWidth}px` }}
              className={`shrink-0 rounded-2xl border-2 border-studio-border p-2.5 flex flex-col justify-between cursor-pointer transition-all relative ${
                isSelected
                  ? 'bg-studio-pop/25 shadow-comic -translate-y-0.5'
                  : isCurrentPlay
                    ? 'bg-studio-surface shadow-comic-sm'
                    : 'bg-studio-surface/90 hover:bg-studio-surface'
              }`}
            >
              {/* 卡片顶部：幕号 + 名称 + 排序复制删除 */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded-md border border-studio-border text-[10px] font-black shrink-0 ${
                      isSelected
                        ? 'bg-studio-accent text-white'
                        : 'bg-studio-pop text-[#18181b]'
                    }`}
                  >
                    #{index + 1}
                  </span>
                  <span className="text-xs font-extrabold text-studio-ink truncate">
                    {scene.name}
                  </span>
                </div>

                <div
                  className="flex items-center gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveScene(scene.id, -1)}
                    title="前移分镜"
                    className="p-0.5 rounded text-studio-subink hover:text-studio-ink hover:bg-studio-muted disabled:opacity-25"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === sceneRanges.length - 1}
                    onClick={() => moveScene(scene.id, 1)}
                    title="后移分镜"
                    className="p-0.5 rounded text-studio-subink hover:text-studio-ink hover:bg-studio-muted disabled:opacity-25"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateScene(scene.id)}
                    title="复制分镜"
                    className="p-0.5 rounded text-studio-subink hover:text-studio-accent hover:bg-studio-muted"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteScene(scene.id)}
                    title="删除分镜"
                    className="p-0.5 rounded text-studio-subink hover:text-studio-rose hover:bg-studio-muted"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 中间缩略信息 */}
              <div className="my-1.5 flex items-center gap-2 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg shrink-0 border-2 border-studio-border overflow-hidden bg-studio-muted"
                  style={
                    !bgThumbUrl
                      ? {
                          background:
                            scene.background.type === 'color' || scene.background.type === 'gradient'
                              ? scene.background.value
                              : '#1e293b',
                        }
                      : undefined
                  }
                >
                  {bgThumbUrl && (
                    <img src={bgThumbUrl} alt={scene.name} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-studio-ink truncate">
                    {firstSub || '（无台词）'}
                  </div>
                  <div className="text-[10px] font-bold text-studio-subink flex items-center gap-1.5 mt-0.5">
                    <span>{scene.layers.length} 图层</span>
                    <span>·</span>
                    <span>{scene.transition === 'none' ? '无转场' : scene.transition}</span>
                    {scene.sfxTracks.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-studio-accent">
                        <Volume2 className="w-2.5 h-2.5" />
                        {scene.sfxTracks.length}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 底部时间范围与时长微调 */}
              <div
                className="flex items-center justify-between text-[10px] font-bold text-studio-subink pt-1 border-t border-studio-border/20"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="font-mono">
                  {start.toFixed(1)}s - {end.toFixed(1)}s
                </span>
                <label className="flex items-center gap-1">
                  <span>时长</span>
                  <input
                    type="number"
                    min={0.5}
                    max={30}
                    step={0.5}
                    value={scene.duration}
                    onChange={(e) =>
                      updateScene(scene.id, {
                        duration: Math.max(0.5, parseFloat(e.target.value) || 1),
                      })
                    }
                    className="w-12 rounded-md bg-studio-bg border border-studio-border px-1 py-0.5 text-[10px] font-extrabold text-studio-ink text-right outline-none"
                  />
                  <span>s</span>
                </label>
              </div>
            </div>
          );
        })}

        {/* 末尾添加分镜卡片 */}
        <button
          type="button"
          onClick={addScene}
          className={`${
            fullHeight ? 'py-4' : 'w-24'
          } shrink-0 rounded-2xl border-2 border-dashed border-studio-border/50 hover:border-studio-border hover:bg-studio-pop/25 flex flex-col items-center justify-center gap-1 text-studio-subink hover:text-studio-ink font-extrabold transition-colors`}
        >
          <Plus className="w-5 h-5" />
          <span className="text-[11px]">加一幕</span>
        </button>
      </div>
    </section>
  );
};
