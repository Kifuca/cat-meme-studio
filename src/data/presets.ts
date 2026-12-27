import { AspectRatio, SubtitleStyleId, TransitionType } from '../types/project';

export interface AspectRatioPreset {
  id: AspectRatio;
  label: string;
  hint: string;
}

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  { id: '9:16', label: '9:16 竖屏', hint: '抖音 / 小红书 / Reels' },
  { id: '16:9', label: '16:9 横屏', hint: 'B站 / YouTube 小剧场' },
  { id: '1:1', label: '1:1 方形', hint: '朋友圈 / 动态卡片' },
];

export interface BackgroundPreset {
  id: string;
  name: string;
  type: 'color' | 'gradient';
  value: string;
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'bg_office',
    name: '办公室暖灰',
    type: 'gradient',
    value: 'linear-gradient(160deg, #475569 0%, #1e293b 100%)',
  },
  {
    id: 'bg_midnight',
    name: '深夜加班蓝',
    type: 'gradient',
    value: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 60%, #020617 100%)',
  },
  {
    id: 'bg_shock',
    name: '破防红黑',
    type: 'gradient',
    value: 'linear-gradient(155deg, #7f1d1d 0%, #1c1917 75%)',
  },
  {
    id: 'bg_gold',
    name: '发薪金橙',
    type: 'gradient',
    value: 'linear-gradient(145deg, #f59e0b 0%, #b45309 65%, #451a03 100%)',
  },
  {
    id: 'bg_campus',
    name: '校园薄荷',
    type: 'gradient',
    value: 'linear-gradient(155deg, #0f766e 0%, #134e4a 55%, #0f172a 100%)',
  },
  {
    id: 'bg_purple',
    name: '微醺暗紫',
    type: 'gradient',
    value: 'linear-gradient(155deg, #4c1d95 0%, #1e1b4b 70%, #090d16 100%)',
  },
  {
    id: 'bg_chat',
    name: '清爽聊天灰',
    type: 'gradient',
    value: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
  },
  {
    id: 'bg_dark',
    name: '极简深灰',
    type: 'color',
    value: '#181c24',
  },
  {
    id: 'bg_greenscreen',
    name: '标准绿幕',
    type: 'color',
    value: '#00ff00',
  },
];

export interface SubtitleStylePreset {
  id: SubtitleStyleId;
  label: string;
  description: string;
  defaultColor: string;
  defaultFontSize: number;
  defaultY: number;
}

export const SUBTITLE_STYLE_PRESETS: SubtitleStylePreset[] = [
  {
    id: 'classic',
    label: '经典白字黑边',
    description: '高对比粗黑描边，抖音猫 meme 标配',
    defaultColor: '#ffffff',
    defaultFontSize: 44,
    defaultY: 0.84,
  },
  {
    id: 'emphasis',
    label: '黄色强调大字',
    description: '醒目亮黄配深阴影，适合爆梗与金额冲击',
    defaultColor: '#fde047',
    defaultFontSize: 52,
    defaultY: 0.8,
  },
  {
    id: 'bubble',
    label: '对话气泡',
    description: '圆角漫画气泡卡片，适合双猫互怼聊天',
    defaultColor: '#0f172a',
    defaultFontSize: 38,
    defaultY: 0.22,
  },
  {
    id: 'banner',
    label: '底部台词条',
    description: '半透明暗底字幕条，长台词更清晰易读',
    defaultColor: '#f8fafc',
    defaultFontSize: 40,
    defaultY: 0.88,
  },
];

export const TRANSITION_PRESETS: Array<{ id: TransitionType; label: string }> = [
  { id: 'none', label: '无转场' },
  { id: 'cut', label: '硬切 (Cut)' },
  { id: 'flash', label: '闪白冲击 (Flash)' },
  { id: 'shake', label: '震动切镜 (Shake)' },
];
