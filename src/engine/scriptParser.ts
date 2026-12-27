import { SLOT_DEFAULT_GALLERY_MAP, galleryAssetId } from '../data/builtinCats';
import {
  BuiltinSlotId,
  Character,
  ProjectData,
  Scene,
  createDefaultChromaKey,
  createDefaultLayer,
  createDefaultScene,
  createDefaultSubtitle,
  createId,
} from '../types/project';

export interface ScriptParseResult {
  scenes: Scene[];
  characters: Character[];
  requiredGalleryIds: string[];
  lineCount: number;
}

const SCENE_BG_MAP: Record<BuiltinSlotId, string> = {
  worker: 'BG05',
  boss: 'BG05',
  shock: 'BG07',
  cry: 'BG09',
  smile: 'BG18',
  chill: 'BG13',
};

function guessSlotBySpeaker(speaker: string, text: string): BuiltinSlotId {
  const combined = `${speaker} ${text}`.toLowerCase();
  if (/老板|领导|甲方|boss|总监|老师|导员|质问/.test(combined)) return 'boss';
  if (/震惊|什么|居然|怎么|卧槽|？！|!\?|崩溃|惊吓|huh/.test(combined)) return 'shock';
  if (/哭|凌晨|破防|惨|加班|眼泪|完了|第\s*\d+\s*版|求饶/.test(combined)) return 'cry';
  if (/笑|哈哈|格局|谢谢|礼貌|好的没问题|happy|开心|下班/.test(combined)) return 'smile';
  if (/淡定|摸鱼|没事|还早|先刷|无语|躺平|睡/.test(combined)) return 'chill';
  return 'worker';
}

function estimateDuration(text: string): number {
  const clean = text.replace(/\s+/g, '');
  const sec = 1.6 + clean.length * 0.12;
  return Math.round(Math.max(2.0, Math.min(6.0, sec)) * 10) / 10;
}

export const SAMPLE_SCRIPT = `老板：明天早上把新版方案发我
我：好的没问题
[切镜:闪白]
我：等等，明天早上是 8 点？！
[切镜:震动]
我：凌晨三点还在改第 18 版…
[切镜]
老板：对了，还是第一版更有感觉`;

/**
 * 将纯文本剧本解析为分镜数组。
 * 支持：
 * - `角色：台词` 或 `角色: 台词`
 * - `[切镜]` / `---` 强制换幕（并可附加闪白/震动，如 `[切镜:闪白]`）
 * - 无冒号行作为旁白处理
 */
export function parseScriptToScenes(
  rawText: string,
  existingCharacters: Character[]
): ScriptParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const characters: Character[] = existingCharacters.map((c) => ({ ...c }));
  const scenes: Scene[] = [];
  const requiredGalleryIds = new Set<string>();

  const findOrCreateCharacter = (speaker: string, text: string): Character => {
    const byName = characters.find((c) => c.name === speaker);
    if (byName) return byName;

    const guessedSlot = guessSlotBySpeaker(speaker, text);
    const bySlot = characters.find((c) => c.slotId === guessedSlot);
    const fallbackGid = SLOT_DEFAULT_GALLERY_MAP[guessedSlot];
    requiredGalleryIds.add(fallbackGid);

    if (bySlot) {
      const assetId = bySlot.defaultAssetId || galleryAssetId(fallbackGid);
      const created: Character = {
        id: createId('char'),
        slotId: guessedSlot,
        name: speaker,
        defaultAssetId: assetId,
        subtitleColor: bySlot.subtitleColor,
        defaultX: 0.5,
        defaultY: 0.56,
        defaultScale: 0.98,
      };
      characters.push(created);
      return created;
    }

    const fallback: Character = {
      id: createId('char'),
      slotId: guessedSlot,
      name: speaker,
      defaultAssetId: galleryAssetId(fallbackGid),
      subtitleColor: '#ffffff',
      defaultX: 0.5,
      defaultY: 0.56,
      defaultScale: 0.96,
    };
    characters.push(fallback);
    return fallback;
  };

  let nextTransition: Scene['transition'] = 'cut';
  let lineCount = 0;

  for (const line of lines) {
    if (/^(\[切镜.*\]|【切镜.*】|---)$/.test(line)) {
      if (line.includes('闪白')) nextTransition = 'flash';
      else if (line.includes('震动')) nextTransition = 'shake';
      else nextTransition = 'cut';
      continue;
    }

    lineCount += 1;
    const match = line.match(/^([^：:]{1,12})[：:]\s*(.+)$/);
    const speaker = match ? match[1].trim() : '旁白';
    const dialogue = match ? match[2].trim() : line;
    const fullText = match ? `${speaker}：${dialogue}` : dialogue;
    const char = findOrCreateCharacter(speaker, dialogue);
    const duration = estimateDuration(dialogue);
    const slot = guessSlotBySpeaker(speaker, dialogue);

    // 根据当前台词情绪挑选最贴切的绿幕猫素材（若角色已自定义上传素材则优先用角色素材）
    const emotionGid = SLOT_DEFAULT_GALLERY_MAP[slot];
    requiredGalleryIds.add(emotionGid);
    const isCustomUploaded = Boolean(char.defaultAssetId && !char.defaultAssetId.startsWith('gallery_'));
    const layerAssetId = isCustomUploaded ? char.defaultAssetId : galleryAssetId(emotionGid);

    const bgGid = SCENE_BG_MAP[slot] || 'BG05';
    requiredGalleryIds.add(bgGid);

    const transition =
      scenes.length === 0
        ? 'none'
        : nextTransition === 'cut' && slot === 'shock'
          ? 'flash'
          : nextTransition;

    const scene = createDefaultScene({
      name: `幕${scenes.length + 1} · ${speaker}`,
      duration,
      background: {
        type: 'image',
        value: galleryAssetId(bgGid),
      },
      transition,
      layers: [
        createDefaultLayer({
          name: speaker === '旁白' ? '猫角色' : `${speaker}（猫）`,
          assetId: layerAssetId,
          characterId: char.id,
          x: 0.5,
          y: 0.57,
          scale: slot === 'shock' ? 1.06 : 0.98,
          scaleX: 1,
          scaleY: 1,
          animation: slot === 'shock' || slot === 'cry' ? 'shake' : slot === 'boss' ? 'slideLeft' : 'popIn',
          chromaKey: createDefaultChromaKey({
            enabled: !isCustomUploaded,
            color: '#00ff00',
            tolerance: 65,
            smoothness: 22,
          }),
        }),
      ],
      subtitles: [
        createDefaultSubtitle({
          text: fullText,
          speakerId: char.id,
          speakerName: speaker,
          startTime: 0,
          endTime: Math.max(0.5, duration - 0.1),
          stylePreset: slot === 'shock' ? 'emphasis' : slot === 'cry' ? 'banner' : 'classic',
          color: char.subtitleColor,
          y: 0.84,
        }),
      ],
      sfxTracks: [],
    });

    scenes.push(scene);
    nextTransition = 'cut';
  }

  return {
    scenes,
    characters,
    requiredGalleryIds: Array.from(requiredGalleryIds),
    lineCount,
  };
}

/**
 * 将当前项目的所有分镜台词导出为可编辑剧本，方便基于模板二次修改。
 */
export function exportProjectToScript(project: ProjectData): string {
  const output: string[] = [];
  project.scenes.forEach((scene, index) => {
    if (index > 0) {
      const tag =
        scene.transition === 'flash'
          ? '[切镜:闪白]'
          : scene.transition === 'shake'
            ? '[切镜:震动]'
            : '[切镜]';
      output.push(tag);
    }
    if (scene.subtitles.length === 0) {
      output.push(`旁白：${scene.name}`);
    } else {
      for (const sub of scene.subtitles) {
        output.push(sub.text.trim());
      }
    }
  });
  return output.join('\n');
}
