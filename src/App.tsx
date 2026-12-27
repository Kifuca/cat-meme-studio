import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Film,
  Grid2x2,
  MonitorPlay,
  Sliders,
} from 'lucide-react';
import { AssetPanel } from './components/AssetPanel';
import { ExportModal } from './components/ExportModal';
import { GalleryModal } from './components/GalleryModal';
import { InspectorPanel } from './components/InspectorPanel';
import { ScriptModal } from './components/ScriptModal';
import { StageCanvas } from './components/StageCanvas';
import { TimelinePanel } from './components/TimelinePanel';
import { TopBar } from './components/TopBar';
import { useProjectStore } from './store/useProjectStore';

const THEME_KEY = 'cat_meme_studio_theme_v1';

type MobileTab = 'stage' | 'assets' | 'inspector' | 'timeline';

function loadInitialNightTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'night') return true;
    if (saved === 'cream') return false;
  } catch {
    // ignore storage error
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export const App: React.FC = () => {
  const initWorkspace = useProjectStore((s) => s.initWorkspace);
  const toast = useProjectStore((s) => s.toast);
  const manifestWarnings = useProjectStore((s) => s.manifestWarnings);
  const showToast = useProjectStore((s) => s.showToast);

  const isDesktop = useIsDesktop();
  const [isNightTheme, setIsNightTheme] = useState<boolean>(loadInitialNightTheme);
  const [mobileTab, setMobileTab] = useState<MobileTab>('stage');
  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [scriptFromCurrent, setScriptFromCurrent] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [galleryBindCharId, setGalleryBindCharId] = useState<string | null>(null);
  const [dismissedWarnings, setDismissedWarnings] = useState(false);

  useEffect(() => {
    void initWorkspace();
  }, [initWorkspace]);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-night', isNightTheme);
    try {
      localStorage.setItem(THEME_KEY, isNightTheme ? 'night' : 'cream');
    } catch {
      // ignore storage errors in restricted file:// contexts
    }
  }, [isNightTheme]);

  // 全局快捷键：Space 播放/暂停，Ctrl+Z / Ctrl+Y 撤销重做，Delete 删除选中元素
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isEditing) {
        e.preventDefault();
        if (e.shiftKey) {
          useProjectStore.getState().redo();
        } else {
          useProjectStore.getState().undo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isEditing) {
        e.preventDefault();
        useProjectStore.getState().redo();
        return;
      }

      if (isEditing || scriptModalOpen || exportModalOpen || galleryModalOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        const st = useProjectStore.getState();
        st.setIsPlaying(!st.isPlaying);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const st = useProjectStore.getState();
        const sceneId = st.selectedSceneId ?? st.project.scenes[0]?.id;
        if (!sceneId) return;
        if (st.selectedLayerId) {
          e.preventDefault();
          st.deleteLayer(sceneId, st.selectedLayerId);
        } else if (st.selectedSubtitleId) {
          e.preventDefault();
          st.deleteSubtitle(sceneId, st.selectedSubtitleId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scriptModalOpen, exportModalOpen, galleryModalOpen]);

  const openScriptModal = (fromCurrent = false) => {
    setScriptFromCurrent(fromCurrent);
    setScriptModalOpen(true);
  };

  const openGalleryModal = (bindCharId: string | null = null) => {
    setGalleryBindCharId(bindCharId);
    setGalleryModalOpen(true);
  };

  const handleToggleTheme = () => {
    setIsNightTheme((prev) => {
      const next = !prev;
      showToast(next ? '已切换夜间护眼模式' : '已切换日间暖纸漫画模式');
      return next;
    });
  };

  const mobileTabs: Array<{ id: MobileTab; label: string; icon: React.ReactNode }> = [
    { id: 'stage', label: '画布预览', icon: <MonitorPlay className="w-4 h-4" /> },
    { id: 'assets', label: '素材画廊', icon: <Grid2x2 className="w-4 h-4" /> },
    { id: 'inspector', label: '拉伸调参', icon: <Sliders className="w-4 h-4" /> },
    { id: 'timeline', label: '分镜轨道', icon: <Film className="w-4 h-4" /> },
  ];

  return (
    <div className="w-screen h-[100dvh] bg-studio-bg text-studio-ink flex flex-col overflow-hidden">
      <TopBar
        isNightTheme={isNightTheme}
        onToggleTheme={handleToggleTheme}
        onOpenGalleryModal={() => openGalleryModal(null)}
        onOpenScriptModal={openScriptModal}
        onOpenExportModal={() => setExportModalOpen(true)}
      />

      {!dismissedWarnings && manifestWarnings.length > 0 && (
        <div className="bg-studio-pop border-b-2 border-studio-border px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#18181b] shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{manifestWarnings[0]}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedWarnings(true)}
            className="underline shrink-0"
          >
            知道了
          </button>
        </div>
      )}

      {isDesktop ? (
        /* ================= 桌面端五段式剪辑台 ================= */
        <>
          <main className="flex-1 flex min-h-0 overflow-hidden">
            <AssetPanel
              onOpenScriptFromCurrent={() => openScriptModal(true)}
              onOpenGalleryModal={(charId) => openGalleryModal(charId ?? null)}
            />
            <StageCanvas />
            <InspectorPanel />
          </main>
          <TimelinePanel />
        </>
      ) : (
        /* ================= 移动端 / 平板自适应工作台 ================= */
        <>
          <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* 舞台始终唯一挂载：切换到素材/调参/分镜时自动收缩为顶部实时预览区 */}
            <div
              className={`flex flex-col min-h-0 overflow-hidden transition-all ${
                mobileTab === 'stage' ? 'flex-1' : 'h-[36dvh] min-h-[195px] max-h-[280px] shrink-0 border-b-2 border-studio-border'
              }`}
            >
              <StageCanvas compact={mobileTab !== 'stage'} />
            </div>

            {mobileTab === 'assets' && (
              <div className="flex-1 min-h-0 overflow-hidden">
                <AssetPanel
                  onOpenScriptFromCurrent={() => openScriptModal(true)}
                  onOpenGalleryModal={(charId) => openGalleryModal(charId ?? null)}
                />
              </div>
            )}

            {mobileTab === 'inspector' && (
              <div className="flex-1 min-h-0 overflow-hidden">
                <InspectorPanel />
              </div>
            )}

            {mobileTab === 'timeline' && (
              <div className="flex-1 min-h-0 overflow-hidden">
                <TimelinePanel fullHeight />
              </div>
            )}
          </main>

          {/* 移动端底部四栏导航 */}
          <nav
            aria-label="移动端工作区切换"
            className="shrink-0 bg-studio-panel border-t-2 border-studio-border px-2 pt-1.5 safe-pb grid grid-cols-4 gap-1.5 z-20"
          >
            {mobileTabs.map((t) => {
              const active = mobileTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMobileTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-black transition-all ${
                    active
                      ? 'bg-studio-pop text-[#18181b] border-2 border-studio-border shadow-comic-sm'
                      : 'text-studio-subink border-2 border-transparent'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {/* 弹窗 */}
      <GalleryModal
        open={galleryModalOpen}
        bindTargetCharId={galleryBindCharId}
        onClose={() => {
          setGalleryModalOpen(false);
          setGalleryBindCharId(null);
        }}
      />
      <ScriptModal
        open={scriptModalOpen}
        initialFromCurrent={scriptFromCurrent}
        onClose={() => setScriptModalOpen(false)}
      />
      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />

      {/* 全局波普气泡提示 */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-52 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-studio-pop text-[#18181b] border-2 border-studio-border shadow-comic text-xs font-black pointer-events-none max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
