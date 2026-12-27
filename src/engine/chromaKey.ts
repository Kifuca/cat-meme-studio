import { ChromaKeyConfig } from '../types/project';

interface OffscreenBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const bufferPool = new Map<string, OffscreenBuffer>();

function getOffscreenBuffer(key: string, width: number, height: number): OffscreenBuffer | null {
  let entry = bufferPool.get(key);
  if (!entry) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    entry = { canvas, ctx };
    bufferPool.set(key, entry);
  }
  if (entry.canvas.width !== width || entry.canvas.height !== height) {
    entry.canvas.width = width;
    entry.canvas.height = height;
  }
  return entry;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(normalized, 16);
  if (Number.isNaN(num)) return [0, 255, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * 对图片或视频帧应用实时绿幕（色度键）抠图。
 * 复用按 layerId 隔离的离屏 Canvas，避免每帧重复分配内存。
 */
export function applyChromaKey(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  config: ChromaKeyConfig,
  cacheKey: string
): CanvasImageSource {
  if (!config.enabled || sourceWidth <= 0 || sourceHeight <= 0) {
    return source;
  }

  // 限制最大处理分辨率，保证实时预览与导出流畅
  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const w = Math.max(1, Math.round(sourceWidth * scale));
  const h = Math.max(1, Math.round(sourceHeight * scale));

  const buf = getOffscreenBuffer(cacheKey, w, h);
  if (!buf) return source;

  const { canvas, ctx } = buf;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const [tr, tg, tb] = hexToRgb(config.color);
    const tol = Math.max(0, config.tolerance);
    const smooth = Math.max(1, config.smoothness);
    const outer = tol + smooth;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // 欧氏距离近似，对纯绿/蓝幕边缘平滑过渡
      const dr = r - tr;
      const dg = g - tg;
      const db = b - tb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      if (dist <= tol) {
        data[i + 3] = 0;
      } else if (dist < outer) {
        const alphaFactor = (dist - tol) / smooth;
        data[i + 3] = Math.round(a * alphaFactor);
        // 轻微去溢色（despill）：降低边缘绿光残留
        if (tg > tr && tg > tb && g > Math.max(r, b)) {
          data[i + 1] = Math.round(g * alphaFactor + Math.max(r, b) * (1 - alphaFactor));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } catch {
    // 如果因异常资源触发安全限制，安全回退原图
    return source;
  }
}

export function clearChromaKeyCache(): void {
  bufferPool.clear();
}
