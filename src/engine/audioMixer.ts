import { AssetItem, ProjectData, getProjectDuration } from '../types/project';

interface ScheduledStop {
  stop: () => void;
}

/**
 * Web Audio API 混音控制器。
 * 仅播放与混音用户上传或本地挂载的真实音频素材（已移除默认合成音效）。
 */
export class AudioMixer {
  private ctx: AudioContext | null = null;
  private activeNodes: ScheduledStop[] = [];
  private bufferCache = new Map<string, AudioBuffer>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stopAll(): void {
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.activeNodes = [];
  }

  public async decodeAudioUrl(ctx: BaseAudioContext, url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;
    try {
      const res = await fetch(url);
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.bufferCache.set(url, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  /**
   * 试听单个音效或 BGM（左侧素材面板点击试听用）。
   */
  public async previewAsset(asset: AssetItem): Promise<void> {
    this.stopAll();
    if (!asset.url || asset.mediaType !== 'audio') return;

    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.02;
    const buf = await this.decodeAudioUrl(ctx, asset.url);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = 0.75;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0, Math.min(buf.duration, 6));
    this.activeNodes.push({
      stop: () => {
        src.stop();
        src.disconnect();
      },
    });
  }

  /**
   * 从指定项目时间点开始播放（用于预览或导出）。
   */
  public async startTimeline(
    project: ProjectData,
    fromProjectTime: number,
    targetCtx?: AudioContext,
    destination?: AudioNode
  ): Promise<void> {
    this.stopAll();
    const ctx = targetCtx ?? this.ensureContext();
    const dest = destination ?? ctx.destination;
    const startAt = ctx.currentTime + 0.04;
    const totalDuration = getProjectDuration(project);
    const remainingDuration = Math.max(0.1, totalDuration - fromProjectTime);
    const assetById = new Map(project.assets.map((a) => [a.id, a]));

    // 1. 调度 BGM
    if (project.backgroundMusic) {
      const bgmTrack = project.backgroundMusic;
      const bgmAsset = assetById.get(bgmTrack.assetId);
      if (bgmAsset && bgmAsset.mediaType === 'audio' && bgmAsset.url) {
        const vol = Math.max(0, Math.min(1, bgmTrack.volume));
        const buf = await this.decodeAudioUrl(ctx, bgmAsset.url);
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = bgmTrack.loop ?? true;
          const gain = ctx.createGain();
          gain.gain.value = vol;
          src.connect(gain);
          gain.connect(dest);
          const offset = Math.max(
            0,
            (fromProjectTime - bgmTrack.startTime) % Math.max(0.1, buf.duration)
          );
          src.start(startAt, offset, remainingDuration);
          this.activeNodes.push({
            stop: () => {
              src.stop();
              src.disconnect();
            },
          });
        }
      }
    }

    // 2. 调度各分镜 SFX
    let sceneCursor = 0;
    for (const scene of project.scenes) {
      const sceneDur = Math.max(0.5, scene.duration);
      for (const sfx of scene.sfxTracks) {
        const absStart = sceneCursor + sfx.startTime;
        if (absStart < fromProjectTime - 0.08) continue;
        const delay = Math.max(0, absStart - fromProjectTime);
        const asset = assetById.get(sfx.assetId);
        if (!asset || asset.mediaType !== 'audio' || !asset.url) continue;
        const vol = Math.max(0, Math.min(1, sfx.volume));

        const buf = await this.decodeAudioUrl(ctx, asset.url);
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const gain = ctx.createGain();
          gain.gain.value = vol;
          src.connect(gain);
          gain.connect(dest);
          src.start(startAt + delay);
          this.activeNodes.push({
            stop: () => {
              src.stop();
              src.disconnect();
            },
          });
        }
      }
      sceneCursor += sceneDur;
    }
  }
}

export const globalAudioMixer = new AudioMixer();
