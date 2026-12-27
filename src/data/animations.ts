import { AnimationType } from '../types/project';

export interface LayerTransformDelta {
  offsetX: number; // 像素（基于画布宽度的比例，渲染时乘以 width）
  offsetY: number; // 比例（渲染时乘以 height）
  scaleMul: number;
  rotationDelta: number; // 角度
  opacityMul: number;
}

export interface AnimationPreset {
  id: AnimationType;
  label: string;
  description: string;
  evaluate: (localTime: number, sceneDuration: number) => LayerTransformDelta;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

export const ANIMATION_REGISTRY: Record<AnimationType, AnimationPreset> = {
  none: {
    id: 'none',
    label: '无动画',
    description: '保持静止',
    evaluate: () => ({
      offsetX: 0,
      offsetY: 0,
      scaleMul: 1,
      rotationDelta: 0,
      opacityMul: 1,
    }),
  },
  popIn: {
    id: 'popIn',
    label: '弹入 (Pop In)',
    description: '0.35s 弹性放大进场',
    evaluate: (localTime) => {
      const progress = Math.min(1, localTime / 0.35);
      const eased = easeOutBack(progress);
      return {
        offsetX: 0,
        offsetY: (1 - Math.min(1, eased)) * 0.05,
        scaleMul: Math.max(0.05, eased),
        rotationDelta: 0,
        opacityMul: Math.min(1, progress * 2.4),
      };
    },
  },
  slideLeft: {
    id: 'slideLeft',
    label: '右侧滑入',
    description: '从画面右侧快速滑入',
    evaluate: (localTime) => {
      const p = easeOutCubic(localTime / 0.35);
      return {
        offsetX: (1 - p) * 0.45,
        offsetY: 0,
        scaleMul: 1,
        rotationDelta: (1 - p) * 6,
        opacityMul: Math.min(1, p * 1.8),
      };
    },
  },
  slideRight: {
    id: 'slideRight',
    label: '左侧滑入',
    description: '从画面左侧快速滑入',
    evaluate: (localTime) => {
      const p = easeOutCubic(localTime / 0.35);
      return {
        offsetX: -(1 - p) * 0.45,
        offsetY: 0,
        scaleMul: 1,
        rotationDelta: -(1 - p) * 6,
        opacityMul: Math.min(1, p * 1.8),
      };
    },
  },
  bounce: {
    id: 'bounce',
    label: '魔性摇晃',
    description: '持续上下弹跳 + 轻微左右摇摆',
    evaluate: (localTime) => {
      const wave = Math.sin(localTime * Math.PI * 3.4);
      return {
        offsetX: 0,
        offsetY: -Math.abs(wave) * 0.032,
        scaleMul: 1 + Math.abs(wave) * 0.04,
        rotationDelta: Math.sin(localTime * Math.PI * 1.7) * 5,
        opacityMul: 1,
      };
    },
  },
  shake: {
    id: 'shake',
    label: '崩溃震动',
    description: '高频抖动，适合震惊/破防名场面',
    evaluate: (localTime) => {
      return {
        offsetX: Math.sin(localTime * 55) * 0.016,
        offsetY: Math.cos(localTime * 47) * 0.012,
        scaleMul: 1.03 + Math.sin(localTime * 28) * 0.025,
        rotationDelta: Math.sin(localTime * 41) * 3.5,
        opacityMul: 1,
      };
    },
  },
  zoomIn: {
    id: 'zoomIn',
    label: '特写推近',
    description: '随分镜缓慢放大，增强吐槽压迫感',
    evaluate: (localTime, sceneDuration) => {
      const dur = Math.max(0.5, sceneDuration);
      const ratio = Math.min(1, localTime / dur);
      return {
        offsetX: 0,
        offsetY: 0,
        scaleMul: 0.94 + ratio * 0.28,
        rotationDelta: 0,
        opacityMul: 1,
      };
    },
  },
};

export const ANIMATION_LIST: AnimationPreset[] = Object.values(ANIMATION_REGISTRY);

export function evaluateLayerAnimation(
  animation: AnimationType,
  localTime: number,
  sceneDuration: number,
  isSpeaking: boolean,
  speakingBounce: boolean
): LayerTransformDelta {
  const preset = ANIMATION_REGISTRY[animation] ?? ANIMATION_REGISTRY.none;
  const base = preset.evaluate(localTime, sceneDuration);

  if (isSpeaking && speakingBounce) {
    const talkPulse = Math.abs(Math.sin(localTime * Math.PI * 5.2));
    return {
      offsetX: base.offsetX,
      offsetY: base.offsetY - talkPulse * 0.02,
      scaleMul: base.scaleMul * (1 + talkPulse * 0.045),
      rotationDelta: base.rotationDelta + Math.sin(localTime * Math.PI * 2.6) * 2.2,
      opacityMul: base.opacityMul,
    };
  }

  return base;
}
