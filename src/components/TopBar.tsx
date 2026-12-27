import React, { useRef, useState } from 'react';
import {
  Cat,
  Download,
  FileCode2,
  FileJson,
  Grid2x2,
  Moon,
  MoreHorizontal,
  Redo2,
  RotateCcw,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import { GALLERY_COUNTS } from '../data/galleryCatalog';
import { ASPECT_RATIO_PRESETS } from '../data/presets';
import { triggerBlobDownload } from '../engine/exporter';
import { useProjectStore } from '../store/useProjectStore';

interface TopBarProps {
  isNightTheme: boolean;
  onToggleTheme: () => void;
  onOpenGalleryModal: () => void;
  onOpenScriptModal: (fromCurrent?: boolean) => void;
  onOpenExportModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  isNightTheme,
  onToggleTheme,
  onOpenGalleryModal,
  onOpenScriptModal,
  onOpenExportModal,
}) => {
  const project = useProjectStore((s) => s.project);
  const pastLen = useProjectStore((s) => s.past.length);
  const futureLen = useProjectStore((s) => s.future.length);
  const setTitle = useProjectStore((s) => s.setTitle);
  const setAspectRatio = useProjectStore((s) => s.setAspectRatio);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const exportProjectJson = useProjectStore((s) => s.exportProjectJson);
  const importProjectJson = useProjectStore((s) => s.importProjectJson);
  const resetDemoProject = useProjectStore((s) => s.resetDemoProject);
  const showToast = useProjectStore((s) => s.showToast);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleExportJson = () => {
    const text = exportProjectJson();
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const safeName = (project.title || 'cat-meme-project').replace(/[\\/:*?"<>|]/g, '_');
    triggerBlobDownload(blob, `${safeName}.json`);
    showToast('已导出项目 JSON 工程文件');
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = importProjectJson(text);
    if (!res.ok) {
      showToast(res.error || '导入 JSON 失败');
    }
  };

  const handleResetDemo = () => {
    if (window.confirm('确定恢复到默认示例项目吗？你已上传的本地素材会被保留。')) {
      resetDemoProject();
    }
  };

  return (
    <header className="h-13 sm:h-14 shrink-0 bg-studio-panel border-b-2 border-studio-border px-2 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 z-30 relative">
      {/* 左侧品牌徽章 + 项目名 + 画幅切换 */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-studio-pop text-[#18181b] border-2 border-studio-border shadow-comic-sm flex items-center justify-center">
            <Cat className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.4]" />
          </span>
          <div className="hidden xl:flex flex-col leading-none">
            <span className="text-sm font-black tracking-tight text-studio-ink">喵梗工坊</span>
            <span className="text-[9px] font-bold tracking-widest uppercase text-studio-subink">
              CAT MEME STUDIO
            </span>
          </div>
        </div>

        <input
          type="text"
          value={project.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="输入视频标题"
          className="comic-input rounded-lg px-2 py-1 text-[11px] sm:text-xs font-bold min-w-0 w-24 sm:w-36 md:w-44"
        />

        {/* 画幅切换 */}
        <div className="flex items-center bg-studio-muted rounded-xl p-0.5 border-2 border-studio-border shrink-0">
          {ASPECT_RATIO_PRESETS.map((preset) => {
            const active = project.aspectRatio === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.hint}
                onClick={() => setAspectRatio(preset.id)}
                className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] rounded-lg font-extrabold transition-colors ${
                  active
                    ? 'bg-studio-pop text-[#18181b] border border-studio-border shadow-comic-sm'
                    : 'text-studio-subink hover:text-studio-ink'
                }`}
              >
                {preset.id}
              </button>
            );
          })}
        </div>
      </div>

      {/* 右侧工具栏（桌面完整展示，移动端精简 + 更多菜单） */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* 桌面端撤销/重做 */}
        <div className="hidden md:flex items-center gap-1 mr-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={pastLen === 0}
            title="撤销 (Ctrl+Z)"
            className="comic-btn p-1.5 rounded-lg bg-studio-surface text-studio-ink"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={futureLen === 0}
            title="重做 (Ctrl+Y)"
            className="comic-btn p-1.5 rounded-lg bg-studio-surface text-studio-ink"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 素材画廊入口 */}
        <button
          type="button"
          onClick={onOpenGalleryModal}
          className="hidden sm:flex comic-btn items-center gap-1 px-2.5 py-1.5 rounded-lg bg-studio-surface text-studio-ink text-xs font-extrabold"
          title="打开 465 条猫 MEME 内置素材档案馆"
        >
          <Grid2x2 className="w-3.5 h-3.5 text-studio-accent" />
          <span>画廊 {GALLERY_COUNTS.groups}</span>
        </button>

        {/* 剧本生成 */}
        <button
          type="button"
          onClick={() => onOpenScriptModal(false)}
          className="hidden md:flex comic-btn items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-studio-pop text-[#18181b] text-xs font-extrabold"
          title="粘贴剧本一键生成分镜"
        >
          <FileCode2 className="w-3.5 h-3.5 stroke-[2.4]" />
          <span>剧本生成</span>
        </button>

        {/* 导入导出 JSON + 重置（仅大屏直出，小屏收进更多菜单） */}
        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          className="hidden lg:flex comic-btn items-center gap-1 px-2 py-1.5 rounded-lg bg-studio-surface text-xs font-bold text-studio-ink"
          title="导入项目 JSON"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">导入</span>
        </button>
        <input
          ref={jsonInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportJsonFile}
          className="hidden"
        />

        <button
          type="button"
          onClick={handleExportJson}
          className="hidden lg:flex comic-btn items-center gap-1 px-2 py-1.5 rounded-lg bg-studio-surface text-xs font-bold text-studio-ink"
          title="保存项目 JSON 草稿"
        >
          <FileJson className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">存草稿</span>
        </button>

        <button
          type="button"
          onClick={handleResetDemo}
          className="hidden lg:flex comic-btn p-1.5 rounded-lg bg-studio-surface text-studio-subink hover:text-studio-ink"
          title="恢复默认示例项目"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {/* 夜间模式切换按钮（全端常驻） */}
        <button
          type="button"
          onClick={onToggleTheme}
          className={`comic-btn flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-extrabold ${
            isNightTheme
              ? 'bg-studio-surface text-studio-pop'
              : 'bg-studio-surface text-studio-ink'
          }`}
          title={isNightTheme ? '切换为日间暖纸模式' : '切换为夜间护眼模式'}
          aria-label={isNightTheme ? '切换为日间暖纸模式' : '切换为夜间护眼模式'}
        >
          {isNightTheme ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span className="hidden 2xl:inline">{isNightTheme ? '日间' : '夜间'}</span>
        </button>

        {/* 移动端/平板「更多」菜单 */}
        <div className="relative lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="comic-btn p-1.5 rounded-lg bg-studio-surface text-studio-ink"
            title="更多功能"
            aria-label="更多功能"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {mobileMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="comic-card absolute right-0 top-10 z-50 w-44 rounded-xl bg-studio-panel p-1.5 space-y-1 shadow-comic-lg text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenGalleryModal();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-studio-muted text-studio-ink text-left"
                >
                  <Grid2x2 className="w-3.5 h-3.5 text-studio-accent" />
                  <span>完整素材画廊 ({GALLERY_COUNTS.groups})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenScriptModal(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-studio-muted text-studio-ink text-left"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-studio-pop" />
                  <span>剧本一键生成</span>
                </button>
                <div className="grid grid-cols-2 gap-1 pt-0.5">
                  <button
                    type="button"
                    disabled={pastLen === 0}
                    onClick={() => {
                      undo();
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-studio-surface border border-studio-border text-[11px] disabled:opacity-40"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>撤销</span>
                  </button>
                  <button
                    type="button"
                    disabled={futureLen === 0}
                    onClick={() => {
                      redo();
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-studio-surface border border-studio-border text-[11px] disabled:opacity-40"
                  >
                    <Redo2 className="w-3 h-3" />
                    <span>重做</span>
                  </button>
                </div>
                <div className="border-t border-studio-border/25 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    jsonInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-studio-muted text-studio-ink text-left"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>导入 JSON 草稿</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleExportJson();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-studio-muted text-studio-ink text-left"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>保存 JSON 草稿</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleResetDemo();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-studio-muted text-studio-rose text-left"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>恢复默认示例</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* 导出视频按钮 */}
        <button
          type="button"
          onClick={onOpenExportModal}
          className="comic-btn flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-studio-accent hover:bg-studio-accentHover text-white text-[11px] sm:text-xs font-black"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>导出</span>
          <span className="hidden sm:inline">WebM</span>
        </button>
      </div>
    </header>
  );
};
