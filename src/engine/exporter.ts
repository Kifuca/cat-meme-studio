import { ProjectData, getCanvasDimensions, getProjectDuration } from '../types/project';
import { AudioMixer } from './audioMixer';
import { AssetRuntimeMap, renderFrame } from './renderFrame';

export type ExportQuality = '720p' | '1080p';

export interface ExportOptions {
  quality: ExportQuality;
  fps: number;
  includeAudio: boolean;
  onProgress?: (ratio: number, label: string) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: string;
  duration: number;
}

/**
 * 可扩展导出器接口：后续如需通过 ffmpeg.wasm 新增 MP4 导出，只需实现此接口即可。
 */
export interface VideoExporter {
  readonly formatId: string;
  readonly label: string;
  exportProject(
    project: ProjectData,
    assetMap: AssetRuntimeMap,
    options: ExportOptions
  ): Promise<ExportResult>;
}

function pickSupportedWebMMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

function syncVideoElementsForTime(assetMap: AssetRuntimeMap, currentTime: number): void {
  for (const entry of assetMap.values()) {
    if (entry.type === 'video' && entry.element instanceof HTMLVideoElement && entry.ready) {
      const dur = entry.element.duration;
      if (Number.isFinite(dur) && dur > 0) {
        const target = currentTime % dur;
        if (Math.abs(entry.element.currentTime - target) > 0.18) {
          try {
            entry.element.currentTime = target;
          } catch {
            // ignore seek restrictions
          }
        }
        if (entry.element.paused) {
          void entry.element.play().catch(() => {});
        }
      }
    }
  }
}

export class WebMExporter implements VideoExporter {
  public readonly formatId = 'webm';
  public readonly label = 'WebM (浏览器原生直出)';

  public async exportProject(
    project: ProjectData,
    assetMap: AssetRuntimeMap,
    options: ExportOptions
  ): Promise<ExportResult> {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('当前浏览器不支持 MediaRecorder，请使用最新版 Chrome 或 Edge 导出视频。');
    }

    const totalDuration = Math.max(0.5, getProjectDuration(project));
    const { width, height } = getCanvasDimensions(project.aspectRatio, options.quality);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法初始化导出画布 2D 上下文。');
    }

    const videoStream = canvas.captureStream(options.fps);
    const combinedStream = new MediaStream(videoStream.getVideoTracks());

    let exportAudioCtx: AudioContext | null = null;
    const mixer = new AudioMixer();

    if (options.includeAudio) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        exportAudioCtx = new AudioCtx();
        const audioDest = exportAudioCtx.createMediaStreamDestination();
        await mixer.startTimeline(project, 0, exportAudioCtx, audioDest);
        for (const track of audioDest.stream.getAudioTracks()) {
          combinedStream.addTrack(track);
        }
      } catch {
        // 若音频初始化失败，降级为静音视频导出
      }
    }

    const mimeType = pickSupportedWebMMimeType();
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: options.quality === '1080p' ? 6_500_000 : 3_500_000,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const stopPromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };
      recorder.onerror = () => {
        reject(new Error('视频编码过程中发生错误。'));
      };
    });

    // 先渲染第 0 帧，防止首帧黑屏
    renderFrame(ctx, project, 0, assetMap, { showSelection: false });
    recorder.start(250);

    const startPerf = performance.now();
    const frameIntervalMs = 1000 / Math.max(12, options.fps);

    try {
      await new Promise<void>((resolve, reject) => {
        let rafId = 0;
        let lastDraw = -Infinity;

        const cleanup = () => {
          if (rafId) cancelAnimationFrame(rafId);
          options.signal?.removeEventListener('abort', onAbort);
        };

        const onAbort = () => {
          cleanup();
          reject(new Error('EXPORT_ABORTED'));
        };

        if (options.signal?.aborted) {
          onAbort();
          return;
        }
        options.signal?.addEventListener('abort', onAbort);

        const step = (now: number) => {
          const elapsedSec = (now - startPerf) / 1000;
          if (elapsedSec >= totalDuration) {
            renderFrame(ctx, project, totalDuration, assetMap, { showSelection: false });
            options.onProgress?.(0.98, '正在封装 WebM 视频文件...');
            cleanup();
            resolve();
            return;
          }

          if (now - lastDraw >= frameIntervalMs * 0.85) {
            lastDraw = now;
            syncVideoElementsForTime(assetMap, elapsedSec);
            renderFrame(ctx, project, elapsedSec, assetMap, { showSelection: false });
            const ratio = Math.min(0.96, elapsedSec / totalDuration);
            options.onProgress?.(
              ratio,
              `正在录制 ${elapsedSec.toFixed(1)}s / ${totalDuration.toFixed(1)}s`
            );
          }
          rafId = requestAnimationFrame(step);
        };

        rafId = requestAnimationFrame(step);
      });
    } finally {
      mixer.stopAll();
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      combinedStream.getTracks().forEach((t) => t.stop());
      if (exportAudioCtx) {
        void exportAudioCtx.close().catch(() => {});
      }
    }

    const blob = await stopPromise;
    options.onProgress?.(1, '导出完成');
    return {
      blob,
      mimeType,
      extension: 'webm',
      duration: totalDuration,
    };
  }
}

export const defaultExporter: VideoExporter = new WebMExporter();

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
