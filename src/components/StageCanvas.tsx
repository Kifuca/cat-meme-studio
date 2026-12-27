import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Repeat,
  SkipBack,
  Sparkles,
  Type,
} from 'lucide-react';
import { globalAudioMixer } from '../engine/audioMixer';
import { LayerRenderBounds, renderFrame } from '../engine/renderFrame';
import { runtimeAssetMap, useProjectStore } from '../store/useProjectStore';
import { getCanvasDimensions, getProjectDuration, getSceneAtTime } from '../types/project';

interface DragState {
  kind: 'move-layer' | 'scale-layer' | 'scale-x' | 'scale-y' | 'move-subtitle';
  sceneId: string;
  targetId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origScale: number;
  origScaleX: number;
  origScaleY: number;
  centerCanvasX: number;
  centerCanvasY: number;
  origDist: number;
  origLocalX: number;
  origLocalY: number;
  rotation: number;
}

type CursorType = 'default' | 'grab' | 'grabbing' | 'nwse-resize' | 'ew-resize' | 'ns-resize';

interface StageCanvasProps {
  compact?: boolean;
}

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({ compact = false }) => {
  const project = useProjectStore((s) => s.project);
  const currentTime = useProjectStore((s) => s.currentTime);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const loop = useProjectStore((s) => s.loop);
  const selectedLayerId = useProjectStore((s) => s.selectedLayerId);
  const selectedSubtitleId = useProjectStore((s) => s.selectedSubtitleId);
  const assetVersion = useProjectStore((s) => s.assetVersion);

  const setCurrentTime = useProjectStore((s) => s.setCurrentTime);
  const setIsPlaying = useProjectStore((s) => s.setIsPlaying);
  const toggleLoop = useProjectStore((s) => s.toggleLoop);
  const selectLayer = useProjectStore((s) => s.selectLayer);
  const selectSubtitle = useProjectStore((s) => s.selectSubtitle);
  const clearSelection = useProjectStore((s) => s.clearSelection);
  const updateLayer = useProjectStore((s) => s.updateLayer);
  const updateSubtitle = useProjectStore((s) => s.updateSubtitle);
  const addSubtitle = useProjectStore((s) => s.addSubtitle);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boundsRef = useRef<LayerRenderBounds[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const [cursorStyle, setCursorStyle] = useState<CursorType>('default');

  const totalDuration = useMemo(() => getProjectDuration(project), [project]);
  const dims = useMemo(() => getCanvasDimensions(project.aspectRatio, '720p'), [project.aspectRatio]);
  const timing = useMemo(() => getSceneAtTime(project, currentTime), [project, currentTime]);

  // 同步视频素材帧并重绘 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== dims.width || canvas.height !== dims.height) {
      canvas.width = dims.width;
      canvas.height = dims.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    for (const entry of runtimeAssetMap.values()) {
      if (entry.type === 'video' && entry.element instanceof HTMLVideoElement && entry.ready) {
        const dur = entry.element.duration;
        if (Number.isFinite(dur) && dur > 0) {
          const target = currentTime % dur;
          if (Math.abs(entry.element.currentTime - target) > 0.25) {
            try {
              entry.element.currentTime = target;
            } catch {
              // ignore
            }
          }
          if (isPlaying && entry.element.paused) {
            void entry.element.play().catch(() => {});
          } else if (!isPlaying && !entry.element.paused) {
            entry.element.pause();
          }
        }
      }
    }

    boundsRef.current = renderFrame(ctx, project, currentTime, runtimeAssetMap, {
      selectedLayerId,
      selectedSubtitleId,
      showSelection: !isPlaying,
      isPlaying,
    });
  }, [project, currentTime, dims, selectedLayerId, selectedSubtitleId, isPlaying, assetVersion]);

  // 播放时钟与音频同步
  useEffect(() => {
    if (!isPlaying) {
      globalAudioMixer.stopAll();
      return;
    }

    const storeState = useProjectStore.getState();
    let startTime = storeState.currentTime;
    if (startTime >= totalDuration - 0.05) {
      startTime = 0;
      setCurrentTime(0);
    }

    void globalAudioMixer.startTimeline(storeState.project, startTime);
    let lastPerf = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastPerf) / 1000);
      lastPerf = now;
      const state = useProjectStore.getState();
      const dur = getProjectDuration(state.project);
      const nextTime = state.currentTime + dt;

      if (nextTime >= dur) {
        if (state.loop) {
          state.setCurrentTime(0);
          void globalAudioMixer.startTimeline(state.project, 0);
        } else {
          state.setCurrentTime(dur);
          state.setIsPlaying(false);
          return;
        }
      } else {
        state.setCurrentTime(nextTime);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      globalAudioMixer.stopAll();
    };
  }, [isPlaying, totalDuration, setCurrentTime]);

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
      scaleX: canvas.width / rect.width,
      scaleY: canvas.height / rect.height,
    };
  };

  const toLocalPoint = (px: number, py: number, b: LayerRenderBounds) => {
    const rad = (-b.rotation * Math.PI) / 180;
    const dx = px - b.centerX;
    const dy = py - b.centerY;
    return {
      lx: dx * Math.cos(rad) - dy * Math.sin(rad),
      ly: dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  };

  const hitTestCornerHandle = (px: number, py: number, b: LayerRenderBounds): boolean => {
    const { lx, ly } = toLocalPoint(px, py, b);
    const corners = [
      [-b.width / 2, -b.height / 2],
      [b.width / 2, -b.height / 2],
      [b.width / 2, b.height / 2],
      [-b.width / 2, b.height / 2],
    ];
    return corners.some(([cx, cy]) => Math.hypot(lx - cx, ly - cy) <= 26);
  };

  const hitTestHorizontalHandle = (px: number, py: number, b: LayerRenderBounds): boolean => {
    const { lx, ly } = toLocalPoint(px, py, b);
    const edgeHitX = Math.abs(Math.abs(lx) - b.width / 2) <= 22;
    const edgeHitY = Math.abs(ly) <= Math.max(24, b.height * 0.24);
    return edgeHitX && edgeHitY;
  };

  const hitTestVerticalHandle = (px: number, py: number, b: LayerRenderBounds): boolean => {
    const { lx, ly } = toLocalPoint(px, py, b);
    const edgeHitY = Math.abs(Math.abs(ly) - b.height / 2) <= 22;
    const edgeHitX = Math.abs(lx) <= Math.max(24, b.width * 0.24);
    return edgeHitY && edgeHitX;
  };

  const hitTestBounds = (px: number, py: number, b: LayerRenderBounds): boolean => {
    const { lx, ly } = toLocalPoint(px, py, b);
    return Math.abs(lx) <= b.width / 2 && Math.abs(ly) <= b.height / 2;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!timing) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (isPlaying) {
      setIsPlaying(false);
    }

    const { scene, localTime } = timing;

    // 1. 优先检测已选中图层的手柄：四角等比 / 左右横向缩放 / 上下纵向缩放
    if (selectedLayerId) {
      const selBounds = boundsRef.current.find((b) => b.layerId === selectedLayerId);
      const selLayer = scene.layers.find((l) => l.id === selectedLayerId);
      if (selBounds && selLayer) {
        const local = toLocalPoint(pt.x, pt.y, selBounds);
        const baseDrag = {
          sceneId: scene.id,
          targetId: selLayer.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: selLayer.x,
          origY: selLayer.y,
          origScale: selLayer.scale,
          origScaleX: selLayer.scaleX ?? 1,
          origScaleY: selLayer.scaleY ?? 1,
          centerCanvasX: selBounds.centerX,
          centerCanvasY: selBounds.centerY,
          origDist: Math.max(10, Math.hypot(pt.x - selBounds.centerX, pt.y - selBounds.centerY)),
          origLocalX: Math.max(12, Math.abs(local.lx)),
          origLocalY: Math.max(12, Math.abs(local.ly)),
          rotation: selBounds.rotation,
        };

        if (hitTestCornerHandle(pt.x, pt.y, selBounds)) {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'scale-layer', ...baseDrag };
          setCursorStyle('nwse-resize');
          return;
        }
        if (hitTestHorizontalHandle(pt.x, pt.y, selBounds)) {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'scale-x', ...baseDrag };
          setCursorStyle('ew-resize');
          return;
        }
        if (hitTestVerticalHandle(pt.x, pt.y, selBounds)) {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'scale-y', ...baseDrag };
          setCursorStyle('ns-resize');
          return;
        }
      }
    }

    // 2. 检测活跃字幕命中
    const activeSubs = scene.subtitles.filter(
      (sub) => localTime >= sub.startTime && localTime <= sub.endTime
    );
    for (let i = activeSubs.length - 1; i >= 0; i -= 1) {
      const sub = activeSubs[i];
      const sx = sub.x * dims.width;
      const sy = sub.y * dims.height;
      if (Math.abs(pt.x - sx) <= dims.width * 0.38 && Math.abs(pt.y - sy) <= Math.max(46, sub.fontSize * 1.1)) {
        selectSubtitle(sub.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          kind: 'move-subtitle',
          sceneId: scene.id,
          targetId: sub.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: sub.x,
          origY: sub.y,
          origScale: 1,
          origScaleX: 1,
          origScaleY: 1,
          centerCanvasX: sx,
          centerCanvasY: sy,
          origDist: 1,
          origLocalX: 1,
          origLocalY: 1,
          rotation: 0,
        };
        setCursorStyle('grabbing');
        return;
      }
    }

    // 3. 检测角色图层
    for (let i = boundsRef.current.length - 1; i >= 0; i -= 1) {
      const b = boundsRef.current[i];
      if (hitTestBounds(pt.x, pt.y, b)) {
        const layer = scene.layers.find((l) => l.id === b.layerId);
        if (!layer) continue;
        selectLayer(layer.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          kind: 'move-layer',
          sceneId: scene.id,
          targetId: layer.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: layer.x,
          origY: layer.y,
          origScale: layer.scale,
          origScaleX: layer.scaleX ?? 1,
          origScaleY: layer.scaleY ?? 1,
          centerCanvasX: b.centerX,
          centerCanvasY: b.centerY,
          origDist: 1,
          origLocalX: 1,
          origLocalY: 1,
          rotation: b.rotation,
        };
        setCursorStyle('grabbing');
        return;
      }
    }

    clearSelection();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (!drag) {
      if (selectedLayerId) {
        const b = boundsRef.current.find((item) => item.layerId === selectedLayerId);
        if (b) {
          if (hitTestCornerHandle(pt.x, pt.y, b)) {
            setCursorStyle('nwse-resize');
            return;
          }
          if (hitTestHorizontalHandle(pt.x, pt.y, b)) {
            setCursorStyle('ew-resize');
            return;
          }
          if (hitTestVerticalHandle(pt.x, pt.y, b)) {
            setCursorStyle('ns-resize');
            return;
          }
        }
      }
      const hoveringLayer = boundsRef.current.some((b) => hitTestBounds(pt.x, pt.y, b));
      setCursorStyle(hoveringLayer ? 'grab' : 'default');
      return;
    }

    if (drag.kind === 'move-layer') {
      const dxCanvas = (e.clientX - drag.startClientX) * pt.scaleX;
      const dyCanvas = (e.clientY - drag.startClientY) * pt.scaleY;
      const nextX = Math.max(0.02, Math.min(0.98, drag.origX + dxCanvas / dims.width));
      const nextY = Math.max(0.02, Math.min(0.98, drag.origY + dyCanvas / dims.height));
      updateLayer(drag.sceneId, drag.targetId, {
        x: Math.round(nextX * 1000) / 1000,
        y: Math.round(nextY * 1000) / 1000,
      });
    } else if (drag.kind === 'scale-layer') {
      const curDist = Math.max(10, Math.hypot(pt.x - drag.centerCanvasX, pt.y - drag.centerCanvasY));
      const nextScale = Math.max(0.15, Math.min(2.8, drag.origScale * (curDist / drag.origDist)));
      updateLayer(drag.sceneId, drag.targetId, {
        scale: Math.round(nextScale * 100) / 100,
      });
    } else if (drag.kind === 'scale-x') {
      const rad = (-drag.rotation * Math.PI) / 180;
      const dx = pt.x - drag.centerCanvasX;
      const dy = pt.y - drag.centerCanvasY;
      const curLocalX = Math.max(10, Math.abs(dx * Math.cos(rad) - dy * Math.sin(rad)));
      const nextScaleX = Math.max(0.2, Math.min(3.0, drag.origScaleX * (curLocalX / drag.origLocalX)));
      updateLayer(drag.sceneId, drag.targetId, {
        scaleX: Math.round(nextScaleX * 100) / 100,
      });
    } else if (drag.kind === 'scale-y') {
      const rad = (-drag.rotation * Math.PI) / 180;
      const dx = pt.x - drag.centerCanvasX;
      const dy = pt.y - drag.centerCanvasY;
      const curLocalY = Math.max(10, Math.abs(dx * Math.sin(rad) + dy * Math.cos(rad)));
      const nextScaleY = Math.max(0.2, Math.min(3.0, drag.origScaleY * (curLocalY / drag.origLocalY)));
      updateLayer(drag.sceneId, drag.targetId, {
        scaleY: Math.round(nextScaleY * 100) / 100,
      });
    } else if (drag.kind === 'move-subtitle') {
      const dxCanvas = (e.clientX - drag.startClientX) * pt.scaleX;
      const dyCanvas = (e.clientY - drag.startClientY) * pt.scaleY;
      const nextX = Math.max(0.08, Math.min(0.92, drag.origX + dxCanvas / dims.width));
      const nextY = Math.max(0.06, Math.min(0.95, drag.origY + dyCanvas / dims.height));
      updateSubtitle(drag.sceneId, drag.targetId, {
        x: Math.round(nextX * 1000) / 1000,
        y: Math.round(nextY * 1000) / 1000,
      });
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setCursorStyle('default');
    }
  };

  return (
    <section className="flex-1 flex flex-col min-w-0 min-h-0 comic-stage-mat">
      {/* 顶部漫画分镜牌与快捷提示（compact 模式下隐藏以节省移动端高度） */}
      {!compact && (
        <div className="px-2.5 sm:px-3 pt-2 pb-1 flex items-center justify-between gap-2 shrink-0">
          {timing ? (
            <div className="px-2.5 sm:px-3 py-1 rounded-full bg-studio-panel border-2 border-studio-border shadow-comic-sm text-[11px] font-black text-studio-ink flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-studio-accent shrink-0" />
              <span className="truncate">
                第 {timing.sceneIndex + 1}/{project.scenes.length} 幕 · {timing.scene.name}
              </span>
            </div>
          ) : (
            <div />
          )}

          <div className="px-3 py-1 rounded-full bg-studio-panel/95 border-2 border-studio-border shadow-comic-sm text-[10px] font-bold text-studio-subink hidden xl:flex items-center gap-1 shrink-0">
            <Sparkles className="w-3 h-3 text-studio-accent" />
            <span>拖四角等比 · 拖左右橙条横向拉伸 · 拖上下蓝条纵向拉伸</span>
          </div>
        </div>
      )}

      {/* 画布居中舞台 */}
      <div
        className={`flex-1 min-h-0 flex items-center justify-center overflow-hidden relative ${
          compact ? 'px-3 py-1.5' : 'px-3 sm:px-5 pb-2.5 pt-1'
        }`}
      >
        <div
          className="relative flex items-center justify-center max-w-full max-h-full rounded-2xl overflow-hidden border-[3px] border-studio-border shadow-comic-lg bg-black"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            height: project.aspectRatio === '16:9' ? 'auto' : '100%',
            width: project.aspectRatio === '16:9' ? '100%' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ cursor: cursorStyle }}
            className="w-full h-full block touch-none"
          />
        </div>
      </div>

      {/* 底部拟物播放控制条 */}
      <div
        className={`${
          compact ? 'h-10 px-2.5' : 'h-12 px-3 sm:px-4'
        } shrink-0 bg-studio-panel border-t-2 border-studio-border flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            title="回到开头"
            className="comic-btn p-1.5 rounded-lg bg-studio-surface text-studio-ink"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            title="播放 / 暂停 (Space)"
            className={`comic-btn ${
              compact ? 'w-8 h-8' : 'w-9 h-9'
            } rounded-full bg-studio-accent hover:bg-studio-accentHover text-white flex items-center justify-center`}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleLoop}
            title={loop ? '循环播放：已开启' : '循环播放：已关闭'}
            className={`comic-btn p-1.5 rounded-lg ${
              loop ? 'bg-studio-pop text-[#18181b]' : 'bg-studio-surface text-studio-subink'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 时间码指示牌 */}
        <div className="px-2.5 py-1 rounded-lg bg-studio-muted border-2 border-studio-border font-mono text-[11px] sm:text-xs font-black tabular-nums text-studio-ink">
          <span className="text-studio-accent">{formatTimecode(currentTime)}</span>
          <span className="text-studio-subink mx-1">/</span>
          <span>{formatTimecode(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (timing) addSubtitle(timing.scene.id);
            }}
            className="comic-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-studio-surface text-[11px] sm:text-xs font-extrabold text-studio-ink"
          >
            <Type className="w-3.5 h-3.5 text-studio-sky" />
            <span>加台词</span>
          </button>
        </div>
      </div>
    </section>
  );
};
