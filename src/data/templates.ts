import {
  AspectRatio,
  BuiltinSlotId,
  ProjectData,
  createDefaultChromaKey,
  createDefaultLayer,
  createDefaultScene,
  createDefaultSubtitle,
  createId,
} from '../types/project';
import {
  createBuiltinCharacters,
  createGalleryAssetsForIds,
  galleryAssetId,
} from './builtinCats';

export type TemplateCategory = '职场' | '校园' | '日常' | '社交' | '搞笑' | '空白';

export interface MemeTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  aspectRatio: AspectRatio;
  tags: string[];
  accentColor: string;
  durationHint: string;
  coverGalleryId?: string;
  sceneCount: number;
  createProject: () => ProjectData;
}

function slotChar(slot: BuiltinSlotId): string {
  return `char_${slot}`;
}

function greenLayer(
  galleryId: string,
  name: string,
  opts: {
    characterId?: string;
    x?: number;
    y?: number;
    scale?: number;
    scaleX?: number;
    scaleY?: number;
    flipX?: boolean;
    animation?: 'none' | 'popIn' | 'slideLeft' | 'slideRight' | 'bounce' | 'shake' | 'zoomIn';
  } = {}
) {
  return createDefaultLayer({
    name,
    assetId: galleryAssetId(galleryId),
    characterId: opts.characterId,
    x: opts.x ?? 0.5,
    y: opts.y ?? 0.56,
    scale: opts.scale ?? 0.96,
    scaleX: opts.scaleX ?? 1,
    scaleY: opts.scaleY ?? 1,
    flipX: opts.flipX ?? false,
    animation: opts.animation ?? 'popIn',
    chromaKey: createDefaultChromaKey({
      enabled: true,
      color: '#00ff00',
      tolerance: 65,
      smoothness: 22,
    }),
  });
}

function makeBaseProject(
  title: string,
  aspectRatio: AspectRatio,
  usedGalleryIds: string[]
): ProjectData {
  return {
    schemaVersion: 1,
    id: createId('proj'),
    title,
    aspectRatio,
    fps: 30,
    backgroundMusic: undefined,
    assets: createGalleryAssetsForIds(usedGalleryIds),
    characters: createBuiltinCharacters(),
    scenes: [],
  };
}

export const MEME_TEMPLATES: MemeTemplate[] = [
  {
    id: 'deadline-night',
    name: '下班前改需求',
    category: '职场',
    description: '五点五十九准备开溜，老板一句“小改动”直接干到凌晨三点（实景办公室 + 绿幕猫片）。',
    aspectRatio: '9:16',
    tags: ['职场', '加班', '反转', '绿幕猫片'],
    accentColor: '#f59e0b',
    durationHint: '约 12 秒 · 4 幕',
    coverGalleryId: 'M102',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('下班前改需求', '9:16', [
        'BG05',
        'BG07',
        'BG09',
        'M102',
        'M163',
        'M112',
        'M090',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 准备下班',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'none',
          layers: [
            greenLayer('M102', '工作猫猫', {
              characterId: slotChar('worker'),
              x: 0.5,
              y: 0.58,
              scale: 1.0,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：终于五点五十九，准备光速下班！',
              speakerId: slotChar('worker'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 老板突袭',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'cut',
          layers: [
            greenLayer('M163', '质问老板猫', {
              characterId: slotChar('boss'),
              x: 0.52,
              y: 0.56,
              scale: 1.02,
              animation: 'slideLeft',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '老板：对了，刚想起来还有个“小”改动',
              speakerId: slotChar('boss'),
              speakerName: '老板',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'classic',
              color: '#fde047',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 当场石化',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG07') },
          transition: 'flash',
          layers: [
            greenLayer('M112', '惊吓猫', {
              characterId: slotChar('shock'),
              x: 0.5,
              y: 0.55,
              scale: 1.08,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：……你说“小”改动？！',
              speakerId: slotChar('shock'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'emphasis',
              fontSize: 50,
              color: '#fde047',
              y: 0.82,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 凌晨三点',
          duration: 4.0,
          background: { type: 'image', value: galleryAssetId('BG09') },
          transition: 'shake',
          layers: [
            greenLayer('M090', '哭泣香蕉猫', {
              characterId: slotChar('cry'),
              x: 0.5,
              y: 0.58,
              scale: 1.05,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：凌晨三点，第 18 版最终最终版.zip',
              speakerId: slotChar('cry'),
              speakerName: '我',
              startTime: 0,
              endTime: 3.85,
              stylePreset: 'banner',
              color: '#7dd3fc',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'salary-day',
    name: '发工资一秒归零',
    category: '日常',
    description: 'Happy猫刚领完工资喝奶茶，下一秒余额暴击直接抱头破防。',
    aspectRatio: '9:16',
    tags: ['月光', '消费共鸣', 'Happy猫', '香蕉猫'],
    accentColor: '#eab308',
    durationHint: '约 11 秒 · 4 幕',
    coverGalleryId: 'M010',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('发工资一秒归零', '9:16', [
        'BG18',
        'BG14',
        'BG09',
        'M010',
        'M178',
        'M118',
        'M099',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 工资到账',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG18') },
          transition: 'none',
          layers: [
            greenLayer('M010', 'Happy猫', {
              characterId: slotChar('smile'),
              x: 0.5,
              y: 0.56,
              scale: 1.04,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '短信：您的本月工资已到账！',
              speakerId: slotChar('smile'),
              speakerName: '短信',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'emphasis',
              color: '#fef08a',
              y: 0.82,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 奖励一杯奶茶',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG14') },
          transition: 'cut',
          layers: [
            greenLayer('M178', '喝奶茶香蕉猫', {
              characterId: slotChar('chill'),
              x: 0.5,
              y: 0.58,
              scale: 1.0,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：先还房租、花呗、水电，再奖励自己一杯奶茶',
              speakerId: slotChar('chill'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.83,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 余额暴击',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG14') },
          transition: 'flash',
          layers: [
            greenLayer('M118', '抱头尖叫猫', {
              characterId: slotChar('shock'),
              x: 0.5,
              y: 0.54,
              scale: 1.1,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '当前可用余额：¥ 13.50',
              speakerId: slotChar('shock'),
              speakerName: '余额',
              startTime: 0,
              endTime: 2.45,
              stylePreset: 'emphasis',
              fontSize: 54,
              color: '#fde047',
              y: 0.8,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 含泪发誓',
          duration: 3.5,
          background: { type: 'image', value: galleryAssetId('BG09') },
          transition: 'shake',
          layers: [
            greenLayer('M099', '委屈猫咪', {
              characterId: slotChar('cry'),
              x: 0.5,
              y: 0.58,
              scale: 1.04,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：下个月一定省着花（第 12 次发誓）',
              speakerId: slotChar('cry'),
              speakerName: '我',
              startTime: 0,
              endTime: 3.4,
              stylePreset: 'banner',
              color: '#7dd3fc',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'exam-crunch',
    name: '早八与期末破防',
    category: '校园',
    description: '阳光教室里先睡五分钟，一抬头离交卷只剩六小时，当场磕头求过。',
    aspectRatio: '9:16',
    tags: ['学生党', '期末周', '早八', '教室实景'],
    accentColor: '#14b8a6',
    durationHint: '约 12 秒 · 4 幕',
    coverGalleryId: 'M144',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('早八与期末破防', '9:16', [
        'BG01',
        'BG12',
        'BG02',
        'M144',
        'M014',
        'M146',
        'M145',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 自信摸鱼',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG01') },
          transition: 'none',
          layers: [
            greenLayer('M144', '瞌睡猫猫', {
              characterId: slotChar('chill'),
              x: 0.5,
              y: 0.58,
              scale: 1.0,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：复习？还早，先趴着睡五分钟',
              speakerId: slotChar('chill'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 闹钟灵魂发问',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG12') },
          transition: 'flash',
          layers: [
            greenLayer('M014', 'Huh猫', {
              characterId: slotChar('shock'),
              x: 0.5,
              y: 0.55,
              scale: 1.08,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '闹钟：距离期末考试还有 6 小时！',
              speakerId: slotChar('shock'),
              speakerName: '闹钟',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'emphasis',
              color: '#fde047',
              y: 0.82,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 翻书流汗',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG02') },
          transition: 'cut',
          layers: [
            greenLayer('M146', '紧张流汗香蕉猫', {
              characterId: slotChar('worker'),
              x: 0.5,
              y: 0.58,
              scale: 1.04,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：这一章我怎么像第一次见？？',
              speakerId: slotChar('worker'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 当场求捞',
          duration: 3.5,
          background: { type: 'image', value: galleryAssetId('BG01') },
          transition: 'shake',
          layers: [
            greenLayer('M145', '磕头求饶香蕉猫', {
              characterId: slotChar('cry'),
              x: 0.5,
              y: 0.58,
              scale: 1.04,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：老师求捞！下学期一定认真听课',
              speakerId: slotChar('cry'),
              speakerName: '我',
              startTime: 0,
              endTime: 3.4,
              stylePreset: 'banner',
              color: '#7dd3fc',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'commute-party',
    name: '周五下班精神状态',
    category: '搞笑',
    description: '工位垂死病中惊坐起，出公司门直接开启旋转蹦迪 + 宽猫拉伸名场面！',
    aspectRatio: '9:16',
    tags: ['周五', '发疯抽象', '宽猫拉伸', '跳舞猫'],
    accentColor: '#ec4899',
    durationHint: '约 11 秒 · 4 幕',
    coverGalleryId: 'M164',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('周五下班精神状态', '9:16', [
        'BG05',
        'BG08',
        'BG18',
        'M144',
        'M131',
        'M164',
        'M010',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 17:58 工位断气',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'none',
          layers: [
            greenLayer('M144', '工位瞌睡猫', {
              characterId: slotChar('chill'),
              x: 0.5,
              y: 0.58,
              scale: 0.98,
              animation: 'none',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '周五 17:58：电量剩余 1%，濒临关机…',
              speakerId: slotChar('chill'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'banner',
              color: '#cbd5e1',
              y: 0.85,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 18:00 打卡瞬间',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG08') },
          transition: 'flash',
          layers: [
            greenLayer('M131', '旋转猫', {
              characterId: slotChar('smile'),
              x: 0.5,
              y: 0.56,
              scale: 1.06,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '18:00 打卡成功：谁都别想联系我！！',
              speakerId: slotChar('smile'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'emphasis',
              color: '#fde047',
              y: 0.82,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 回家直接蹦迪',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG18') },
          transition: 'cut',
          layers: [
            greenLayer('M164', '跳舞猫', {
              characterId: slotChar('worker'),
              x: 0.5,
              y: 0.56,
              scale: 1.08,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '回家后的我：音乐起！周末启动！',
              speakerId: slotChar('worker'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 快乐宽猫特写',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG18') },
          transition: 'shake',
          layers: [
            greenLayer('M010', '快乐宽猫 (横向拉伸)', {
              characterId: slotChar('smile'),
              x: 0.5,
              y: 0.56,
              scale: 1.0,
              scaleX: 1.48,
              scaleY: 0.92,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '快乐到横向膨胀（拖动左右手柄可调宽猫）',
              speakerId: slotChar('smile'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'emphasis',
              color: '#a7f3d0',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'friend-chat',
    name: '和朋友互夸翻车',
    category: '社交',
    description: '1:1 方形餐厅卡座双猫对话气泡风，适合小红书和朋友圈发梗。',
    aspectRatio: '1:1',
    tags: ['双猫对话', '气泡字幕', '1:1', '互怼'],
    accentColor: '#a855f7',
    durationHint: '约 9 秒 · 3 幕',
    coverGalleryId: 'M123',
    sceneCount: 3,
    createProject: () => {
      const proj = makeBaseProject('和朋友互夸翻车', '1:1', [
        'BG13',
        'M123',
        'M135',
        'M007',
        'M112',
        'M097',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 商业互吹',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG13') },
          transition: 'none',
          layers: [
            greenLayer('M123', '捂嘴笑猫(A)', {
              characterId: slotChar('smile'),
              x: 0.28,
              y: 0.68,
              scale: 0.82,
              animation: 'slideRight',
            }),
            greenLayer('M135', '淡定橘猫(B)', {
              characterId: slotChar('chill'),
              x: 0.72,
              y: 0.68,
              scale: 0.82,
              flipX: true,
              animation: 'slideLeft',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: 'A：你最近状态看起来真好！',
              speakerId: slotChar('smile'),
              speakerName: 'A',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'bubble',
              fontSize: 36,
              color: '#0f172a',
              x: 0.42,
              y: 0.22,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 诚实回击',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG13') },
          transition: 'cut',
          layers: [
            greenLayer('M123', '捂嘴笑猫(A)', {
              characterId: slotChar('smile'),
              x: 0.28,
              y: 0.68,
              scale: 0.82,
              animation: 'none',
            }),
            greenLayer('M007', '翻白眼猫(B)', {
              characterId: slotChar('chill'),
              x: 0.72,
              y: 0.68,
              scale: 0.86,
              flipX: true,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: 'B：谢谢，主要是脸皮越来越厚了',
              speakerId: slotChar('chill'),
              speakerName: 'B',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'bubble',
              fontSize: 36,
              color: '#0f172a',
              x: 0.58,
              y: 0.22,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 空气凝固',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG13') },
          transition: 'cut',
          layers: [
            greenLayer('M112', '惊吓猫(A)', {
              characterId: slotChar('shock'),
              x: 0.28,
              y: 0.68,
              scale: 0.88,
              animation: 'shake',
            }),
            greenLayer('M097', '大笑猫(B)', {
              characterId: slotChar('smile'),
              x: 0.72,
              y: 0.68,
              scale: 0.84,
              flipX: true,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: 'A：……这话我还真没法接',
              speakerId: slotChar('shock'),
              speakerName: 'A',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'bubble',
              fontSize: 36,
              color: '#0f172a',
              x: 0.42,
              y: 0.22,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'boss-pie',
    name: '老板画饼现场',
    category: '职场',
    description: '16:9 横屏 B站小剧场风格，左右对峙谈格局与涨薪，最后直接翻白眼。',
    aspectRatio: '16:9',
    tags: ['横屏', 'B站风', '画饼', '双角色'],
    accentColor: '#3b82f6',
    durationHint: '约 13 秒 · 4 幕',
    coverGalleryId: 'M163',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('老板画饼现场', '16:9', [
        'BG05',
        'BG07',
        'M163',
        'M170',
        'M014',
        'M114',
        'M007',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 老板谈格局',
          duration: 3.5,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'none',
          layers: [
            greenLayer('M163', '老板猫', {
              characterId: slotChar('boss'),
              x: 0.28,
              y: 0.56,
              scale: 0.92,
              animation: 'slideRight',
            }),
            greenLayer('M170', '敲键盘打工人猫', {
              characterId: slotChar('worker'),
              x: 0.74,
              y: 0.58,
              scale: 0.88,
              flipX: true,
              animation: 'none',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '老板：年轻人不要只看眼前，要看格局！',
              speakerId: slotChar('boss'),
              speakerName: '老板',
              startTime: 0,
              endTime: 3.35,
              stylePreset: 'classic',
              color: '#fde047',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 直球反问',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'cut',
          layers: [
            greenLayer('M163', '老板猫', {
              characterId: slotChar('boss'),
              x: 0.28,
              y: 0.56,
              scale: 0.9,
              animation: 'none',
            }),
            greenLayer('M014', 'Huh打工人猫', {
              characterId: slotChar('worker'),
              x: 0.74,
              y: 0.58,
              scale: 0.94,
              flipX: true,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：懂了，那今年涨薪看哪一块？',
              speakerId: slotChar('worker'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 画饼暴击',
          duration: 3.0,
          background: { type: 'image', value: galleryAssetId('BG07') },
          transition: 'flash',
          layers: [
            greenLayer('M114', '愤怒老板猫', {
              characterId: slotChar('boss'),
              x: 0.5,
              y: 0.54,
              scale: 1.12,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '老板：看你明年的表现！！',
              speakerId: slotChar('boss'),
              speakerName: '老板',
              startTime: 0,
              endTime: 2.9,
              stylePreset: 'emphasis',
              fontSize: 52,
              color: '#fde047',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 无语翻白眼',
          duration: 3.5,
          background: { type: 'image', value: galleryAssetId('BG05') },
          transition: 'cut',
          layers: [
            greenLayer('M007', '翻白眼猫', {
              characterId: slotChar('chill'),
              x: 0.5,
              y: 0.56,
              scale: 1.04,
              animation: 'zoomIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '我：行，那我先把格局打包带走',
              speakerId: slotChar('chill'),
              speakerName: '我',
              startTime: 0,
              endTime: 3.4,
              stylePreset: 'banner',
              color: '#a7f3d0',
              y: 0.87,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'diet-fail',
    name: '深夜减肥失败实录',
    category: '日常',
    description: '晚上八点立下 Flag 绝不吃宵夜，十一点半在便利店和奶茶锁死。',
    aspectRatio: '9:16',
    tags: ['减肥', '宵夜', '奶茶', '真香定律'],
    accentColor: '#10b981',
    durationHint: '约 11 秒 · 4 幕',
    coverGalleryId: 'M178',
    sceneCount: 4,
    createProject: () => {
      const proj = makeBaseProject('深夜减肥失败实录', '9:16', [
        'BG18',
        'BG14',
        'BG09',
        'M135',
        'M178',
        'M097',
        'M090',
      ]);
      proj.scenes = [
        createDefaultScene({
          name: '幕1 · 20:00 坚定立 Flag',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG18') },
          transition: 'none',
          layers: [
            greenLayer('M135', '严肃凝视猫', {
              characterId: slotChar('chill'),
              x: 0.5,
              y: 0.58,
              scale: 1.0,
              animation: 'popIn',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '20:00 我：今天开始严格控糖，绝不碰宵夜！',
              speakerId: slotChar('chill'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕2 · 23:30 便利店偶遇',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG14') },
          transition: 'cut',
          layers: [
            greenLayer('M178', '喝奶茶香蕉猫', {
              characterId: slotChar('worker'),
              x: 0.5,
              y: 0.58,
              scale: 1.04,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '23:30 我：就喝一口全糖加珍珠，应该没事吧',
              speakerId: slotChar('worker'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'classic',
              color: '#fde047',
              y: 0.84,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕3 · 00:15 彻底放飞',
          duration: 2.5,
          background: { type: 'image', value: galleryAssetId('BG09') },
          transition: 'flash',
          layers: [
            greenLayer('M097', '大笑猫', {
              characterId: slotChar('smile'),
              x: 0.5,
              y: 0.56,
              scale: 1.06,
              scaleX: 1.2,
              animation: 'bounce',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '00:15：炸鸡配可乐，吃饱才有力气明天减！',
              speakerId: slotChar('smile'),
              speakerName: '我',
              startTime: 0,
              endTime: 2.4,
              stylePreset: 'emphasis',
              color: '#fde047',
              y: 0.82,
            }),
          ],
          sfxTracks: [],
        }),
        createDefaultScene({
          name: '幕4 · 第二天上秤',
          duration: 3.5,
          background: { type: 'image', value: galleryAssetId('BG09') },
          transition: 'shake',
          layers: [
            greenLayer('M090', '哭泣香蕉猫', {
              characterId: slotChar('cry'),
              x: 0.5,
              y: 0.58,
              scale: 1.04,
              animation: 'shake',
            }),
          ],
          subtitles: [
            createDefaultSubtitle({
              text: '次日上秤 +2 斤：是谁半夜往我嘴里塞炸鸡了？！',
              speakerId: slotChar('cry'),
              speakerName: '我',
              startTime: 0,
              endTime: 3.4,
              stylePreset: 'banner',
              color: '#7dd3fc',
              y: 0.86,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
  {
    id: 'blank-meme',
    name: '空白快创画布',
    category: '空白',
    description: '单幕极简起步画布，方便从左侧 465 条内置画廊或本地文件自由拼搭。',
    aspectRatio: '9:16',
    tags: ['极简', '自由创作', '从零开始'],
    accentColor: '#64748b',
    durationHint: '约 4 秒 · 1 幕',
    coverGalleryId: 'BG05',
    sceneCount: 1,
    createProject: () => {
      const proj = makeBaseProject('未命名猫 Meme', '9:16', []);
      proj.scenes = [
        createDefaultScene({
          name: '幕1',
          duration: 4.0,
          background: { type: 'color', value: '#181c24' },
          transition: 'none',
          layers: [],
          subtitles: [
            createDefaultSubtitle({
              text: '在这里输入你的第一句吐槽',
              speakerName: '我',
              startTime: 0,
              endTime: 3.8,
              stylePreset: 'classic',
              color: '#ffffff',
              y: 0.83,
            }),
          ],
          sfxTracks: [],
        }),
      ];
      return proj;
    },
  },
];

export const TEMPLATE_CATEGORIES: Array<'全部' | TemplateCategory> = [
  '全部',
  '职场',
  '校园',
  '日常',
  '社交',
  '搞笑',
  '空白',
];

export function findTemplateById(id: string): MemeTemplate | undefined {
  return MEME_TEMPLATES.find((t) => t.id === id);
}
