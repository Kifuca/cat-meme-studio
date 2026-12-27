import React, { useEffect, useState } from 'react';
import { FileCode2, Sparkles, X } from 'lucide-react';
import { SAMPLE_SCRIPT, exportProjectToScript } from '../engine/scriptParser';
import { useProjectStore } from '../store/useProjectStore';

interface ScriptModalProps {
  open: boolean;
  initialFromCurrent?: boolean;
  onClose: () => void;
}

export const ScriptModal: React.FC<ScriptModalProps> = ({
  open,
  initialFromCurrent = false,
  onClose,
}) => {
  const project = useProjectStore((s) => s.project);
  const applyScriptText = useProjectStore((s) => s.applyScriptText);
  const [text, setText] = useState(SAMPLE_SCRIPT);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialFromCurrent) {
      setText(exportProjectToScript(project));
    } else {
      setText(SAMPLE_SCRIPT);
    }
  }, [open, initialFromCurrent, project]);

  if (!open) return null;

  const handleGenerate = () => {
    const count = applyScriptText(text);
    if (count === 0) {
      setError('请至少输入一行有效台词再生成分镜。');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="comic-card w-full max-w-xl rounded-2xl bg-studio-panel overflow-hidden shadow-comic-lg">
        <div className="px-5 py-3.5 border-b-2 border-studio-border bg-studio-pop flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-black text-[#18181b]">
            <FileCode2 className="w-4 h-4 stroke-[2.5]" />
            <span>剧本一键生成猫 Meme 分镜</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="comic-btn p-1 rounded-lg bg-studio-panel text-studio-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="text-xs font-bold text-studio-subink">
            每行按 <code className="px-1 py-0.5 rounded bg-studio-muted text-studio-ink">角色：台词</code>{' '}
            编写，用 <code className="px-1 py-0.5 rounded bg-studio-muted text-studio-ink">[切镜]</code> /{' '}
            <code className="px-1 py-0.5 rounded bg-studio-muted text-studio-ink">[切镜:闪白]</code> /{' '}
            <code className="px-1 py-0.5 rounded bg-studio-muted text-studio-ink">[切镜:震动]</code> 控制转场。
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setText(SAMPLE_SCRIPT)}
              className="comic-btn px-2.5 py-1 rounded-lg bg-studio-surface text-[11px] font-extrabold text-studio-ink"
            >
              填入示例剧本
            </button>
            <button
              type="button"
              onClick={() => setText(exportProjectToScript(project))}
              className="comic-btn px-2.5 py-1 rounded-lg bg-studio-surface text-[11px] font-extrabold text-studio-sky"
            >
              导入当前项目台词
            </button>
          </div>

          <textarea
            rows={9}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            placeholder="老板：明天早上把新版方案发我&#10;我：好的没问题&#10;[切镜:闪白]&#10;我：凌晨三点还在改第 18 版…"
            className="comic-input w-full rounded-xl p-3 text-sm font-medium leading-relaxed font-mono resize-none"
          />

          <p className="text-[11px] font-medium text-studio-subink">
            系统会根据角色与台词情绪自动匹配对应角色槽位、动画与配色，并估算每幕时长（在左侧绑定素材后自动生效）；支持 Ctrl+Z 撤销。
          </p>

          {error && (
            <div className="rounded-xl bg-studio-rose/15 border-2 border-studio-rose px-3 py-2 text-xs font-bold text-studio-rose">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t-2 border-studio-border bg-studio-muted/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="comic-btn px-4 py-1.5 rounded-xl bg-studio-surface text-xs font-extrabold text-studio-ink"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="comic-btn flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-studio-accent text-white text-xs font-black"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>一键生成分镜</span>
          </button>
        </div>
      </div>
    </div>
  );
};
