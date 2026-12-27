import { evaluateLayerAnimation } from '../data/animations';
import {
  ActorLayer,
  ProjectData,
  SceneBackground,
  getSceneAtTime,
} from '../types/project';
import { applyChromaKey } from './chromaKey';
import { renderSubtitle } from './subtitleRenderer';

export interface LoadedAssetEntry {
  assetId: string;
  type: 'image' | 'video' | 'audio';
  element?: HTMLImageElement | HTMLVideoElement;
  url?: string;
  width?: number;
  height?: number;
  audioBuffer?: AudioBuffer;
  ready: boolean;
}

export type AssetRuntimeMap = Map<string, LoadedAssetEntry>;

export interface RenderFrameOptions {
  selectedLayerId?: string | null;
  selectedSubtitleId?: string | null;
  showSelection?: boolean;
  /** 编辑静止态（非播放/非导出）在分镜第 0 秒时展示进场后的完整姿态，方便直接拖拽 */ 
  isPlaying?: boolean;
}

export interface LayerRenderBounds {
  layerId: string;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  rotation: number;
}

interface ParsedGradientStop {
  color: string;
  pos: number;
}

function parseLinearGradient(css: string): { angleDeg: number; stops: ParsedGradientStop[] } | null {
  const match = css.match(/linear-gradient\(([^)]+)\)/i);
  if (!match) return null;
  const parts = match[1].split(',').map((s) => s.trim());
  if (parts.length < 2) return null;

  let angleDeg = 180;
  let stopParts = parts;
  const angleMatch = parts[0].match(/^(-?\d+(?:\.\d+)?)deg$/i);
  if (angleMatch) {
    angleDeg = parseFloat(angleMatch[1]);
    stopParts = parts.slice(1);
  }

  const stops: ParsedGradientStop[] = stopParts.map((part, idx) => {
    const tokens = part.split(/\s+/);
    const color = tokens[0] || '#1e293b';
    let pos = stopParts.length > 1 ? idx / (stopParts.length - 1) : 0;
    if (tokens[1] && tokens[1].endsWith('%')) {
      const parsed = parseFloat(tokens[1]);
      if (!Number.isNaN(parsed)) pos = Math.max(0, Math.min(1, parsed / 100));
    }
    return { color, pos };
  });

  return { angleDeg, stops };
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): void {
  if (srcW <= 0 || srcH <= 0) return;
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const offsetX = (dstW - drawW) / 2;
  const offsetY = (dstH - drawH) / 2;
  ctx.drawImage(source, offsetX, offsetY, drawW, drawH);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: SceneBackground,
  width: number,
  height: number,
  assetMap: AssetRuntimeMap
): void {
  if (bg.type === 'color') {
    ctx.fillStyle = bg.value || '#181c24';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (bg.type === 'gradient') {
    const parsed = parseLinearGradient(bg.value);
    if (parsed) {
      const rad = ((parsed.angleDeg - 90) * Math.PI) / 180;
      const cx = width / 2;
      const cy = height / 2;
      const halfLen = Math.hypot(width, height) / 2;
      const x0 = cx - Math.cos(rad) * halfLen;
      const y0 = cy - Math.sin(rad) * halfLen;
      const x1 = cx + Math.cos(rad) * halfLen;
      const y1 = cy + Math.sin(rad) * halfLen;
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      for (const stop of parsed.stops) {
        grad.addColorStop(stop.pos, stop.color);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      return;
    }
  }

  if (bg.type === 'image' || bg.type === 'video') {
    const loaded = assetMap.get(bg.value);
    if (loaded?.ready && loaded.element) {
      const srcW = loaded.width || width;
      const srcH = loaded.height || height;
      drawCoverMedia(ctx, loaded.element, srcW, srcH, width, height);
      return;
    }
  }

  // 回退默认底色
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, width, height);
}

function getLayerDrawDimensions(
  layer: ActorLayer,
  width: number,
  height: number,
  assetMap: AssetRuntimeMap
): { drawW: number; drawH: number; srcW: number; srcH: number; element?: HTMLImageElement | HTMLVideoElement } {
  const loaded = assetMap.get(layer.assetId);
  const shortSide = Math.min(width, height);
  const baseBox = shortSide * 0.56;
  const sx = layer.scaleX ?? 1;
  const sy = layer.scaleY ?? 1;

  if (loaded?.ready && loaded.element && loaded.width && loaded.height) {
    const ratio = loaded.width / loaded.height;
    let drawW = baseBox;
    let drawH = baseBox;
    if (ratio >= 1) {
      drawH = baseBox / ratio;
    } else {
      drawW = baseBox * ratio;
    }
    return {
      drawW: drawW * layer.scale * sx,
      drawH: drawH * layer.scale * sy,
      srcW: loaded.width,
      srcH: loaded.height,
      element: loaded.element,
    };
  }

  return {
    drawW: baseBox * 0.72 * layer.scale * sx,
    drawH: baseBox * 0.72 * layer.scale * sy,
    srcW: 360,
    srcH: 360,
  };
}

/**
 * 确定性纯渲染函数：预览画布与 WebM 导出完全共用此逻辑。
 * 返回本帧渲染的图层包围盒列表，方便交互层精确做命中检测与选中框绘制。
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  project: ProjectData,
  currentTime: number,
  assetMap: AssetRuntimeMap,
  options: RenderFrameOptions = {}
): LayerRenderBounds[] {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const boundsList: LayerRenderBounds[] = [];

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const timing = getSceneAtTime(project, currentTime);
  if (!timing) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return boundsList;
  }

  const { scene, localTime } = timing;

  // 1. 转场镜头震动（前 0.35s）
  if (scene.transition === 'shake' && localTime < 0.35) {
    const decay = 1 - localTime / 0.35;
    const amp = Math.min(width, height) * 0.025 * decay;
    ctx.translate(
      Math.sin(localTime * 80) * amp,
      Math.cos(localTime * 67) * amp
    );
  }

  // 2. 绘制背景
  drawBackground(ctx, scene.background, width, height, assetMap);

  // 轻微暗角让主体与字幕更聚焦
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.hypot(width, height) * 0.65
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // 3. 计算当前正在说话的角色 ID 集合（用于猫 meme 说话弹跳联动）
  const activeSubtitles = scene.subtitles.filter(
    (sub) => localTime >= sub.startTime && localTime <= sub.endTime
  );
  const speakingCharIds = new Set<string>();
  for (const sub of activeSubtitles) {
    if (sub.speakerId) speakingCharIds.add(sub.speakerId);
  }

  // 4. 逐层绘制角色/贴纸
  const isStaticEditStart = options.isPlaying === false && localTime < 0.02;
  for (const layer of scene.layers) {
    const isSpeaking = Boolean(layer.characterId && speakingCharIds.has(layer.characterId));
    const isEntryAnim =
      layer.animation === 'popIn' ||
      layer.animation === 'slideLeft' ||
      layer.animation === 'slideRight';
    const animTime = isStaticEditStart && isEntryAnim ? 0.4 : localTime;
    const delta = evaluateLayerAnimation(
      layer.animation,
      animTime,
      scene.duration,
      isSpeaking,
      layer.speakingBounce
    );

    const { drawW, drawH, srcW, srcH, element } = getLayerDrawDimensions(
      layer,
      width,
      height,
      assetMap
    );

    const finalW = drawW * delta.scaleMul;
    const finalH = drawH * delta.scaleMul;
    const centerX = (layer.x + delta.offsetX) * width;
    const centerY = (layer.y + delta.offsetY) * height;
    const finalRot = layer.rotation + delta.rotationDelta;
    const finalOpacity = Math.max(0, Math.min(1, layer.opacity * delta.opacityMul));

    boundsList.push({
      layerId: layer.id,
      centerX,
      centerY,
      width: finalW,
      height: finalH,
      rotation: finalRot,
    });

    ctx.save();
    ctx.globalAlpha = finalOpacity;
    ctx.translate(centerX, centerY);
    ctx.rotate((finalRot * Math.PI) / 180);
    if (layer.flipX) {
      ctx.scale(-1, 1);
    }

    if (element) {
      const drawable = layer.chromaKey.enabled
        ? applyChromaKey(element, srcW, srcH, layer.chromaKey, layer.id)
        : element;
      ctx.drawImage(drawable, -finalW / 2, -finalH / 2, finalW, finalH);
    } else if (options.showSelection) {
      // 仅在编辑静止态绘制极简空槽位虚线框；播放与导出时不绘制默认占位图
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.strokeStyle = 'rgba(255, 210, 63, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 6]);
      ctx.fillRect(-finalW / 2, -finalH / 2, finalW, finalH);
      ctx.strokeRect(-finalW / 2, -finalH / 2, finalW, finalH);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.name || '未绑定角色', 0, -14);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('请在左侧上传或绑定素材', 0, 18);
    }
    ctx.restore();

    // 5. 编辑态选中框（导出时 options.showSelection 为 false）
    if (options.showSelection && options.selectedLayerId === layer.id) {
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate((finalRot * Math.PI) / 180);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 4]);
      ctx.strokeRect(-finalW / 2, -finalH / 2, finalW, finalH);

      // 四角等比缩放手柄（亮黄方块）
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd23f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      const handleSize = 11;
      const corners: Array<[number, number]> = [
        [-finalW / 2, -finalH / 2],
        [finalW / 2, -finalH / 2],
        [finalW / 2, finalH / 2],
        [-finalW / 2, finalH / 2],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
        ctx.strokeRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
      }

      // 左右边中点：横向缩放拉伸手柄（橙色竖条）
      ctx.fillStyle = '#ff6b35';
      const hBarW = 8;
      const hBarH = Math.max(18, Math.min(30, finalH * 0.22));
      for (const edgeX of [-finalW / 2, finalW / 2]) {
        ctx.fillRect(edgeX - hBarW / 2, -hBarH / 2, hBarW, hBarH);
        ctx.strokeRect(edgeX - hBarW / 2, -hBarH / 2, hBarW, hBarH);
      }

      // 上下边中点：纵向缩放拉伸手柄（天蓝横条）
      ctx.fillStyle = '#38bdf8';
      const vBarW = Math.max(18, Math.min(30, finalW * 0.22));
      const vBarH = 8;
      for (const edgeY of [-finalH / 2, finalH / 2]) {
        ctx.fillRect(-vBarW / 2, edgeY - vBarH / 2, vBarW, vBarH);
        ctx.strokeRect(-vBarW / 2, edgeY - vBarH / 2, vBarW, vBarH);
      }
      ctx.restore();
    }
  }

  // 6. 闪白转场（前 0.22s）
  if (scene.transition === 'flash' && localTime < 0.22) {
    const alpha = Math.pow(1 - localTime / 0.22, 1.5) * 0.92;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(-width * 0.1, -height * 0.1, width * 1.2, height * 1.2);
  }

  // 7. 绘制字幕（最顶层）
  for (const sub of activeSubtitles) {
    renderSubtitle(
      ctx,
      sub,
      width,
      height,
      Boolean(options.showSelection && options.selectedSubtitleId === sub.id)
    );
  }

  ctx.restore();
  return boundsList;
}
