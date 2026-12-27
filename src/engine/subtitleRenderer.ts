import { Subtitle } from '../types/project';

const FONT_FAMILY = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function renderSubtitle(
  ctx: CanvasRenderingContext2D,
  subtitle: Subtitle,
  canvasWidth: number,
  canvasHeight: number,
  isSelected = false
): void {
  const content = subtitle.text.trim();
  if (!content) return;

  const shortSide = Math.min(canvasWidth, canvasHeight);
  const scaleFactor = shortSide / 1080;
  const fontPx = Math.max(14, Math.round(subtitle.fontSize * scaleFactor));
  const lineHeight = Math.round(fontPx * 1.32);
  const maxWidth = canvasWidth * (subtitle.stylePreset === 'bubble' ? 0.72 : 0.86);

  ctx.save();
  ctx.font = `800 ${fontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapText(ctx, content, maxWidth);
  const maxLineWidth = lines.reduce((acc, line) => Math.max(acc, ctx.measureText(line).width), 0);
  const blockHeight = lines.length * lineHeight;

  const centerX = subtitle.x * canvasWidth;
  const centerY = subtitle.y * canvasHeight;
  const startY = centerY - blockHeight / 2 + lineHeight / 2;

  if (subtitle.stylePreset === 'bubble') {
    const padX = Math.round(fontPx * 0.7);
    const padY = Math.round(fontPx * 0.45);
    const boxW = Math.min(canvasWidth * 0.86, maxLineWidth + padX * 2);
    const boxH = blockHeight + padY * 2;
    const boxX = Math.max(16, Math.min(canvasWidth - boxW - 16, centerX - boxW / 2));
    const boxY = Math.max(16, Math.min(canvasHeight - boxH - 24, centerY - boxH / 2));
    const radius = Math.round(fontPx * 0.55);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = Math.round(14 * scaleFactor);
    ctx.shadowOffsetY = Math.round(6 * scaleFactor);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, Math.round(5 * scaleFactor));

    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
    ctx.fill();
    ctx.stroke();

    // 气泡小尾巴
    const tailX = Math.max(boxX + 26, Math.min(boxX + boxW - 26, centerX));
    const tailSize = Math.round(fontPx * 0.45);
    ctx.beginPath();
    ctx.moveTo(tailX - tailSize * 0.6, boxY + boxH - 2);
    ctx.lineTo(tailX, boxY + boxH + tailSize);
    ctx.lineTo(tailX + tailSize * 0.6, boxY + boxH - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = subtitle.color || '#0f172a';
    const textCenterX = boxX + boxW / 2;
    const textStartY = boxY + padY + lineHeight / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, textCenterX, textStartY + idx * lineHeight);
    });

    if (isSelected) {
      drawSelectionOutline(ctx, boxX - 6, boxY - 6, boxW + 12, boxH + 12);
    }
  } else if (subtitle.stylePreset === 'banner') {
    const padX = Math.round(fontPx * 0.75);
    const padY = Math.round(fontPx * 0.36);
    const boxW = Math.min(canvasWidth * 0.92, maxLineWidth + padX * 2);
    const boxH = blockHeight + padY * 2;
    const boxX = Math.max(12, Math.min(canvasWidth - boxW - 12, centerX - boxW / 2));
    const boxY = Math.max(12, Math.min(canvasHeight - boxH - 12, centerY - boxH / 2));

    ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(fontPx * 0.32));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, Math.round(2 * scaleFactor));
    ctx.stroke();

    ctx.fillStyle = subtitle.color || '#f8fafc';
    const textCenterX = boxX + boxW / 2;
    const textStartY = boxY + padY + lineHeight / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, textCenterX, textStartY + idx * lineHeight);
    });

    if (isSelected) {
      drawSelectionOutline(ctx, boxX - 6, boxY - 6, boxW + 12, boxH + 12);
    }
  } else {
    // classic 或 emphasis
    const isEmphasis = subtitle.stylePreset === 'emphasis';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = Math.max(4, Math.round(fontPx * (isEmphasis ? 0.24 : 0.2)));
    ctx.strokeStyle = isEmphasis ? '#1c0f0a' : '#000000';
    ctx.shadowColor = isEmphasis ? 'rgba(239, 68, 68, 0.45)' : 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = Math.round((isEmphasis ? 16 : 8) * scaleFactor);
    ctx.shadowOffsetY = Math.round(4 * scaleFactor);
    ctx.fillStyle = subtitle.color || (isEmphasis ? '#fde047' : '#ffffff');

    lines.forEach((line, idx) => {
      const y = startY + idx * lineHeight;
      ctx.strokeText(line, centerX, y);
      ctx.fillText(line, centerX, y);
    });

    if (isSelected) {
      const pad = Math.round(14 * scaleFactor);
      drawSelectionOutline(
        ctx,
        centerX - maxLineWidth / 2 - pad,
        centerY - blockHeight / 2 - pad,
        maxLineWidth + pad * 2,
        blockHeight + pad * 2
      );
    }
  }

  ctx.restore();
}

function drawSelectionOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}
