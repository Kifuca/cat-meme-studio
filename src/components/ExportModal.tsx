import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import {
  ExportQuality,
  defaultExporter,
  triggerBlobDownload,
} from '../engine/exporter';
import { runtimeAssetMap, useProjectStore } from '../store/useProjectStore';
import { getCanvasDimensions, getProjectDuration } from '../types/project';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose }) => {
  const project = useProjectStore((s) => s.project);
  const setIsPlaying = useProjectStore((s) => s.setIsPlaying);
  const showToast = useProjectStore((s) => s.showToast);

  const [quality, setQuality] = useState<ExportQuality>('720p');
  const [fps, setFps] = useState<number>(30);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [status, setStatus] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastBlob, setLastBlob] = useState<{ blob: Blob; filename: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const dims = useMemo(
    () => getCanvasDimensions(project.aspectRatio, quality),
    [project.aspectRatio, quality]
  );
  const duration = useMemo(() => getProjectDuration(project), [project]);

  if (!open) return null;

  const handleStartExport = async () => {
    setIsPlaying(false);
    setStatus('exporting');
    setProgress(0);
    setProgressLabel('正在初始化导出画布与音轨...');
    setErrorMsg(null);
    setLastBlob(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await defaultExporter.exportProject(project, runtimeAssetMap, {
        quality,
        fps,
        includeAudio,
        signal: controller.signal,
        onProgress: (ratio, label) => {
          setProgress(ratio);
          setProgressLabel(label);
        },
      });
      const safeName = (project.title || 'cat-meme').replace(/[\\/:*?"<>|]/g, '_');
      const filename = `${safeName}_${quality}_${fps}fps.${result.extension}`;
      setLastBlob({ blob: result.blob, filename });
      setStatus('done');
      triggerBlobDownload(result.blob, filename);
      showToast(`视频导出成功：${filename}`);
    } catch (err) {
      if (err instanceof Error && err.message === 'EXPORT_ABORTED') {
        setStatus('idle');
        setProgress(0);
        setProgressLabel('');
        showToast('已取消导出');
      } else {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : '导出失败，请重试');
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleCancelOrClose = () => {
    if (status === 'exporting' && abortRef.current) {
      abortRef.current.abort();
      return;
    }
    setStatus('idle');
    setProgress(0);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="comic-card w-full max-w-md rounded-2xl bg-studio-panel overflow-hidden shadow-comic-lg">
        <div className="px-5 py-3.5 border-b-2 border-studio-border bg-studio-accent flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-black text-white">
            <Film className="w-4 h-4 stroke-[2.5]" />
            <span>导出猫 Meme 视频 (WebM)</span>
          </div>
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="comic-btn p-1 rounded-lg bg-studio-panel text-studio-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="comic-card rounded-xl bg-studio-surface p-3 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[10px] font-bold text-studio-subink">画幅分辨率</div>
              <div className="font-mono font-black text-studio-ink mt-0.5">
                {dims.width}×{dims.height}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-studio-subink">总时长</div>
              <div className="font-mono font-black text-studio-accent mt-0.5">
                {duration.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-studio-subink">封装格式</div>
              <div className="font-mono font-black text-studio-ink mt-0.5">WebM</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-studio-subink">清晰度</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['720p', '1080p'] as ExportQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={status === 'exporting'}
                    onClick={() => setQuality(q)}
                    className={`comic-btn py-2 rounded-xl font-extrabold ${
                      quality === q
                        ? 'bg-studio-pop text-[#18181b]'
                        : 'bg-studio-surface text-studio-ink'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-studio-subink">帧率 (FPS)</label>
              <div className="grid grid-cols-2 gap-1.5">
                {[24, 30].map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={status === 'exporting'}
                    onClick={() => setFps(val)}
                    className={`comic-btn py-2 rounded-xl font-extrabold ${
                      fps === val
                        ? 'bg-studio-pop text-[#18181b]'
                        : 'bg-studio-surface text-studio-ink'
                    }`}
                  >
                    {val} fps
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="comic-card flex items-center justify-between rounded-xl bg-studio-surface px-3 py-2.5 cursor-pointer">
            <div>
              <div className="text-studio-ink font-extrabold">混入 BGM 与分镜音效</div>
              <div className="text-[10px] font-medium text-studio-subink">
                使用 Web Audio 实时混音写入视频音轨
              </div>
            </div>
            <input
              type="checkbox"
              disabled={status === 'exporting'}
              checked={includeAudio}
              onChange={(e) => setIncludeAudio(e.target.checked)}
              className="accent-studio-accent w-4 h-4"
            />
          </label>

          {status === 'exporting' && (
            <div className="comic-card space-y-2 rounded-xl bg-studio-pop/25 p-3">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-studio-ink">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-studio-accent" />
                  {progressLabel}
                </span>
                <span className="font-mono">{Math.round(progress * 100)}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-studio-surface border-2 border-studio-border overflow-hidden">
                <div
                  className="h-full bg-studio-accent transition-all duration-150"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <p className="text-[10px] font-medium text-studio-subink">
                导出期间请保持当前标签页处于前台以获得稳定帧率。
              </p>
            </div>
          )}

          {status === 'done' && lastBlob && (
            <div className="comic-card rounded-xl bg-studio-mint/15 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-studio-mint font-extrabold min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">已生成 {lastBlob.filename}</span>
              </div>
              <button
                type="button"
                onClick={() => triggerBlobDownload(lastBlob.blob, lastBlob.filename)}
                className="comic-btn px-2.5 py-1 rounded-lg bg-studio-mint text-white font-extrabold shrink-0"
              >
                再次下载
              </button>
            </div>
          )}

          {status === 'error' && errorMsg && (
            <div className="rounded-xl bg-studio-rose/15 border-2 border-studio-rose p-3 font-bold text-studio-rose">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t-2 border-studio-border bg-studio-muted/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="comic-btn px-4 py-1.5 rounded-xl bg-studio-surface text-xs font-extrabold text-studio-ink"
          >
            {status === 'exporting' ? '取消导出' : '关闭'}
          </button>
          <button
            type="button"
            disabled={status === 'exporting'}
            onClick={() => void handleStartExport()}
            className="comic-btn flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-studio-accent text-white text-xs font-black"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{status === 'exporting' ? '正在导出...' : '开始导出 WebM'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
