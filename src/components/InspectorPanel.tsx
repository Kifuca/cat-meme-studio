import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  FlipHorizontal,
  Layers,
  MoveHorizontal,
  MoveVertical,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { ANIMATION_LIST } from '../data/animations';
import { SUBTITLE_STYLE_PRESETS, TRANSITION_PRESETS } from '../data/presets';
import { useProjectStore } from '../store/useProjectStore';
import { AnimationType, SubtitleStyleId, TransitionType } from '../types/project';

export const InspectorPanel: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const selectedSceneId = useProjectStore((s) => s.selectedSceneId);
  const selectedLayerId = useProjectStore((s) => s.selectedLayerId);
  const selectedSubtitleId = useProjectStore((s) => s.selectedSubtitleId);

  const selectLayer = useProjectStore((s) => s.selectLayer);
  const selectSubtitle = useProjectStore((s) => s.selectSubtitle);
  const clearSelection = useProjectStore((s) => s.clearSelection);
  const updateScene = useProjectStore((s) => s.updateScene);
  const updateLayer = useProjectStore((s) => s.updateLayer);
  const deleteLayer = useProjectStore((s) => s.deleteLayer);
  const reorderLayer = useProjectStore((s) => s.reorderLayer);
  const addSubtitle = useProjectStore((s) => s.addSubtitle);
  const updateSubtitle = useProjectStore((s) => s.updateSubtitle);
  const deleteSubtitle = useProjectStore((s) => s.deleteSubtitle);
  const removeSfxFromScene = useProjectStore((s) => s.removeSfxFromScene);
  const updateSfxTrack = useProjectStore((s) => s.updateSfxTrack);

  const scene = project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0];
  if (!scene) return null;

  const selectedLayer = selectedLayerId
    ? scene.layers.find((l) => l.id === selectedLayerId) ?? null
    : null;
  const selectedSubtitle = selectedSubtitleId
    ? scene.subtitles.find((sub) => sub.id === selectedSubtitleId) ?? null
    : null;

  const scaleX = selectedLayer?.scaleX ?? 1;
  const scaleY = selectedLayer?.scaleY ?? 1;

  return (
    <aside className="w-full lg:w-[308px] shrink-0 bg-studio-panel lg:border-l-2 border-studio-border flex flex-col min-h-0 h-full">
      {/* 顶部标题栏 */}
      <div className="h-10 lg:h-11 shrink-0 px-3 border-b-2 border-studio-border bg-studio-muted/70 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-black text-studio-ink">
          {selectedLayer ? (
            <>
              <Layers className="w-4 h-4 text-studio-accent" />
              <span>角色图层属性</span>
            </>
          ) : selectedSubtitle ? (
            <>
              <Type className="w-4 h-4 text-studio-sky" />
              <span>字幕台词属性</span>
            </>
          ) : (
            <>
              <Sliders className="w-4 h-4 text-studio-mint" />
              <span>当前分镜属性</span>
            </>
          )}
        </div>
        {(selectedLayer || selectedSubtitle) && (
          <button
            type="button"
            onClick={clearSelection}
            className="comic-btn px-2 py-0.5 rounded-md bg-studio-surface text-[10px] font-extrabold text-studio-ink"
          >
            返回分镜
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3.5 min-h-0 text-xs">
        {/* ================= 选中角色图层 ================= */}
        {selectedLayer && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-studio-subink">图层名称</label>
              <input
                type="text"
                value={selectedLayer.name}
                onChange={(e) => updateLayer(scene.id, selectedLayer.id, { name: e.target.value })}
                className="comic-input w-full rounded-lg px-2.5 py-1.5 text-xs font-bold"
              />
            </div>

            {/* 变换参数（含横向独立缩放 / 宽猫模式） */}
            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-studio-ink">位置与变换</span>
                <button
                  type="button"
                  onClick={() =>
                    updateLayer(scene.id, selectedLayer.id, { flipX: !selectedLayer.flipX }, true)
                  }
                  className={`comic-btn flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold ${
                    selectedLayer.flipX
                      ? 'bg-studio-pop text-[#18181b]'
                      : 'bg-studio-muted text-studio-ink'
                  }`}
                >
                  <FlipHorizontal className="w-3 h-3" />
                  <span>水平翻转</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span>X 坐标</span>
                    <span>{Math.round(selectedLayer.x * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.x}
                    onChange={(e) =>
                      updateLayer(scene.id, selectedLayer.id, { x: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span>Y 坐标</span>
                    <span>{Math.round(selectedLayer.y * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.y}
                    onChange={(e) =>
                      updateLayer(scene.id, selectedLayer.id, { y: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              </div>

              {/* 整体等比缩放 */}
              <div>
                <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                  <span>整体缩放</span>
                  <span>{Math.round(selectedLayer.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.02}
                  value={selectedLayer.scale}
                  onChange={(e) =>
                    updateLayer(scene.id, selectedLayer.id, { scale: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>

              {/* 横向缩放 + 纵向缩放（独立拉伸/压扁） */}
              <div className="rounded-lg bg-studio-muted/55 border border-studio-border/35 p-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-studio-ink flex items-center gap-1">
                    <MoveHorizontal className="w-3.5 h-3.5 text-studio-accent" />
                    <span>横向 / 纵向拉伸</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateLayer(scene.id, selectedLayer.id, { scaleX: 1, scaleY: 1 }, true)
                    }
                    title="恢复 1:1 原始比例"
                    className="flex items-center gap-0.5 text-[10px] font-extrabold text-studio-sky hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>还原 1:1</span>
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span className="flex items-center gap-1 text-studio-accent font-extrabold">
                      <MoveHorizontal className="w-3 h-3" />
                      横向缩放（宽猫拉伸）
                    </span>
                    <span className="font-mono text-studio-ink font-black">{Math.round(scaleX * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="横向缩放"
                    min={0.2}
                    max={3.0}
                    step={0.02}
                    value={scaleX}
                    onChange={(e) =>
                      updateLayer(scene.id, selectedLayer.id, { scaleX: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span className="flex items-center gap-1 text-studio-sky font-extrabold">
                      <MoveVertical className="w-3 h-3" />
                      纵向缩放
                    </span>
                    <span className="font-mono text-studio-ink font-black">{Math.round(scaleY * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="纵向缩放"
                    min={0.2}
                    max={3.0}
                    step={0.02}
                    value={scaleY}
                    onChange={(e) =>
                      updateLayer(scene.id, selectedLayer.id, { scaleY: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                {/* 快捷变形预设 */}
                <div className="grid grid-cols-4 gap-1 pt-0.5">
                  {[
                    { label: '细猫', sx: 0.65, sy: 1.1 },
                    { label: '标准', sx: 1.0, sy: 1.0 },
                    { label: '宽猫', sx: 1.55, sy: 0.92 },
                    { label: '超宽', sx: 2.2, sy: 0.85 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        updateLayer(
                          scene.id,
                          selectedLayer.id,
                          { scaleX: preset.sx, scaleY: preset.sy },
                          true
                        )
                      }
                      className={`py-1 rounded-md border border-studio-border text-[10px] font-extrabold transition-colors ${
                        Math.abs(scaleX - preset.sx) < 0.08 && Math.abs(scaleY - preset.sy) < 0.08
                          ? 'bg-studio-pop text-[#18181b]'
                          : 'bg-studio-surface text-studio-ink hover:bg-studio-pop/40'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                  <span>旋转角度</span>
                  <span>{Math.round(selectedLayer.rotation)}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={selectedLayer.rotation}
                  onChange={(e) =>
                    updateLayer(scene.id, selectedLayer.id, { rotation: parseInt(e.target.value, 10) })
                  }
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                  <span>不透明度</span>
                  <span>{Math.round(selectedLayer.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedLayer.opacity}
                  onChange={(e) =>
                    updateLayer(scene.id, selectedLayer.id, { opacity: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>

            {/* 动画与说话联动 */}
            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-2.5">
              <div className="font-black text-studio-ink flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-studio-accent" />
                <span>动画与猫 meme 联动</span>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-studio-subink">动作预设</label>
                <select
                  value={selectedLayer.animation}
                  onChange={(e) =>
                    updateLayer(
                      scene.id,
                      selectedLayer.id,
                      { animation: e.target.value as AnimationType },
                      true
                    )
                  }
                  className="comic-input w-full rounded-lg px-2 py-1.5 text-xs font-bold"
                >
                  {ANIMATION_LIST.map((anim) => (
                    <option key={anim.id} value={anim.id}>
                      {anim.label} — {anim.description}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-studio-subink">绑定说话角色</label>
                <select
                  value={selectedLayer.characterId ?? ''}
                  onChange={(e) =>
                    updateLayer(
                      scene.id,
                      selectedLayer.id,
                      { characterId: e.target.value || undefined },
                      true
                    )
                  }
                  className="comic-input w-full rounded-lg px-2 py-1.5 text-xs font-bold"
                >
                  <option value="">不绑定角色</option>
                  {project.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                <span className="text-[11px] font-bold text-studio-ink">说话时自动触发弹跳</span>
                <input
                  type="checkbox"
                  checked={selectedLayer.speakingBounce}
                  onChange={(e) =>
                    updateLayer(scene.id, selectedLayer.id, { speakingBounce: e.target.checked }, true)
                  }
                  className="accent-studio-accent w-4 h-4"
                />
              </label>
            </div>

            {/* 绿幕抠图 */}
            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-black text-studio-mint">绿幕抠图 (Chroma Key)</span>
                <input
                  type="checkbox"
                  checked={selectedLayer.chromaKey.enabled}
                  onChange={(e) =>
                    updateLayer(
                      scene.id,
                      selectedLayer.id,
                      {
                        chromaKey: { ...selectedLayer.chromaKey, enabled: e.target.checked },
                      },
                      true
                    )
                  }
                  className="accent-studio-mint w-4 h-4"
                />
              </label>

              {selectedLayer.chromaKey.enabled && (
                <div className="space-y-2.5 pt-2 border-t-2 border-studio-border/20">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-studio-subink">扣除色值</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={selectedLayer.chromaKey.color}
                        onChange={(e) =>
                          updateLayer(scene.id, selectedLayer.id, {
                            chromaKey: { ...selectedLayer.chromaKey, color: e.target.value },
                          })
                        }
                        className="w-7 h-6 rounded border-2 border-studio-border cursor-pointer"
                      />
                      <span className="font-mono text-[10px] font-bold text-studio-ink">
                        {selectedLayer.chromaKey.color}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                      <span>色差容差</span>
                      <span>{selectedLayer.chromaKey.tolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={150}
                      step={1}
                      value={selectedLayer.chromaKey.tolerance}
                      onChange={(e) =>
                        updateLayer(scene.id, selectedLayer.id, {
                          chromaKey: {
                            ...selectedLayer.chromaKey,
                            tolerance: parseInt(e.target.value, 10),
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                      <span>边缘平滑度</span>
                      <span>{selectedLayer.chromaKey.smoothness}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={60}
                      step={1}
                      value={selectedLayer.chromaKey.smoothness}
                      onChange={(e) =>
                        updateLayer(scene.id, selectedLayer.id, {
                          chromaKey: {
                            ...selectedLayer.chromaKey,
                            smoothness: parseInt(e.target.value, 10),
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 层级与删除 */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => reorderLayer(scene.id, selectedLayer.id, 1)}
                className="comic-btn flex-1 py-1.5 rounded-lg bg-studio-surface text-studio-ink flex items-center justify-center gap-1 text-[11px] font-extrabold"
              >
                <ArrowUp className="w-3 h-3" />
                <span>上移</span>
              </button>
              <button
                type="button"
                onClick={() => reorderLayer(scene.id, selectedLayer.id, -1)}
                className="comic-btn flex-1 py-1.5 rounded-lg bg-studio-surface text-studio-ink flex items-center justify-center gap-1 text-[11px] font-extrabold"
              >
                <ArrowDown className="w-3 h-3" />
                <span>下移</span>
              </button>
              <button
                type="button"
                onClick={() => deleteLayer(scene.id, selectedLayer.id)}
                className="comic-btn p-1.5 rounded-lg bg-studio-rose text-white"
                title="删除图层 (Delete)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}

        {/* ================= 选中字幕 ================= */}
        {selectedSubtitle && (
          <>
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-studio-subink">台词内容</label>
              <textarea
                rows={3}
                value={selectedSubtitle.text}
                onChange={(e) =>
                  updateSubtitle(scene.id, selectedSubtitle.id, { text: e.target.value })
                }
                className="comic-input w-full rounded-xl p-2.5 text-xs font-bold resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-studio-subink">说话角色（联动弹跳）</label>
              <select
                value={selectedSubtitle.speakerId ?? ''}
                onChange={(e) =>
                  updateSubtitle(
                    scene.id,
                    selectedSubtitle.id,
                    { speakerId: e.target.value || undefined },
                    true
                  )
                }
                className="comic-input w-full rounded-lg px-2 py-1.5 text-xs font-bold"
              >
                <option value="">无绑定角色</option>
                {project.characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold text-studio-subink">字幕样式预设</label>
              <div className="grid grid-cols-2 gap-2">
                {SUBTITLE_STYLE_PRESETS.map((preset) => {
                  const active = selectedSubtitle.stylePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        updateSubtitle(
                          scene.id,
                          selectedSubtitle.id,
                          {
                            stylePreset: preset.id as SubtitleStyleId,
                            color: preset.defaultColor,
                            fontSize: preset.defaultFontSize,
                            y: preset.defaultY,
                          },
                          true
                        )
                      }
                      className={`comic-btn p-2 rounded-xl text-left ${
                        active
                          ? 'bg-studio-pop text-[#18181b]'
                          : 'bg-studio-surface text-studio-ink'
                      }`}
                    >
                      <div className="font-extrabold text-[11px]">{preset.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-studio-subink">文字颜色</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selectedSubtitle.color}
                    onChange={(e) =>
                      updateSubtitle(scene.id, selectedSubtitle.id, { color: e.target.value })
                    }
                    className="w-7 h-6 rounded border-2 border-studio-border cursor-pointer"
                  />
                  <span className="font-mono text-[10px] font-bold text-studio-ink">
                    {selectedSubtitle.color}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                  <span>字号大小</span>
                  <span>{selectedSubtitle.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={82}
                  step={1}
                  value={selectedSubtitle.fontSize}
                  onChange={(e) =>
                    updateSubtitle(scene.id, selectedSubtitle.id, {
                      fontSize: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span>水平 X</span>
                    <span>{Math.round(selectedSubtitle.x * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.01}
                    value={selectedSubtitle.x}
                    onChange={(e) =>
                      updateSubtitle(scene.id, selectedSubtitle.id, {
                        x: parseFloat(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold text-studio-subink mb-1">
                    <span>垂直 Y</span>
                    <span>{Math.round(selectedSubtitle.y * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.08}
                    max={0.94}
                    step={0.01}
                    value={selectedSubtitle.y}
                    onChange={(e) =>
                      updateSubtitle(scene.id, selectedSubtitle.id, {
                        y: parseFloat(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[10px] font-bold text-studio-subink">出现 (s)</label>
                  <input
                    type="number"
                    min={0}
                    max={scene.duration}
                    step={0.1}
                    value={selectedSubtitle.startTime}
                    onChange={(e) =>
                      updateSubtitle(scene.id, selectedSubtitle.id, {
                        startTime: Math.max(0, parseFloat(e.target.value) || 0),
                      })
                    }
                    className="comic-input w-full mt-0.5 rounded-lg px-2 py-1 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-studio-subink">消失 (s)</label>
                  <input
                    type="number"
                    min={0.2}
                    max={scene.duration}
                    step={0.1}
                    value={selectedSubtitle.endTime}
                    onChange={(e) =>
                      updateSubtitle(scene.id, selectedSubtitle.id, {
                        endTime: Math.max(0.2, parseFloat(e.target.value) || scene.duration),
                      })
                    }
                    className="comic-input w-full mt-0.5 rounded-lg px-2 py-1 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => deleteSubtitle(scene.id, selectedSubtitle.id)}
              className="comic-btn w-full py-2 rounded-xl bg-studio-rose text-white flex items-center justify-center gap-1.5 text-xs font-extrabold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>删除此条字幕</span>
            </button>
          </>
        )}

        {/* ================= 当前分镜概览 ================= */}
        {!selectedLayer && !selectedSubtitle && (
          <>
            <div className="comic-card rounded-xl bg-studio-surface p-3 space-y-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-studio-subink">分镜名称</label>
                <input
                  type="text"
                  value={scene.name}
                  onChange={(e) => updateScene(scene.id, { name: e.target.value }, false)}
                  className="comic-input w-full rounded-lg px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-extrabold text-studio-subink">时长 (秒)</label>
                  <input
                    type="number"
                    min={0.5}
                    max={30}
                    step={0.5}
                    value={scene.duration}
                    onChange={(e) =>
                      updateScene(scene.id, { duration: parseFloat(e.target.value) || 1 })
                    }
                    className="comic-input w-full mt-0.5 rounded-lg px-2 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-extrabold text-studio-subink">入场转场</label>
                  <select
                    value={scene.transition}
                    onChange={(e) =>
                      updateScene(scene.id, { transition: e.target.value as TransitionType })
                    }
                    className="comic-input w-full mt-0.5 rounded-lg px-2 py-1.5 text-xs font-bold"
                  >
                    {TRANSITION_PRESETS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 本幕角色图层 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-studio-ink">
                  本幕角色图层 ({scene.layers.length})
                </span>
                <span className="text-[10px] font-bold text-studio-subink">点击调参</span>
              </div>
              {scene.layers.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-studio-border/40 p-2.5 text-center text-[11px] text-studio-subink">
                  从左侧画廊或角色栏点击加入本幕
                </div>
              ) : (
                <div className="space-y-1.5">
                  {scene.layers.map((layer) => (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => selectLayer(layer.id)}
                      className="comic-btn w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-studio-surface text-left"
                    >
                      <div className="truncate">
                        <span className="text-studio-ink font-extrabold">{layer.name}</span>
                        <span className="ml-1.5 text-[10px] font-bold text-studio-subink">
                          {layer.animation !== 'none' ? `[${layer.animation}]` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {(layer.scaleX ?? 1) !== 1 && (
                          <span className="px-1.5 py-0.5 rounded bg-studio-pop text-[#18181b] text-[9px] font-black">
                            宽{Math.round((layer.scaleX ?? 1) * 100)}%
                          </span>
                        )}
                        {layer.chromaKey.enabled && (
                          <span className="px-1.5 py-0.5 rounded bg-studio-mint text-white text-[9px] font-black">
                            抠图
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 本幕字幕 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-studio-ink">
                  本幕字幕 ({scene.subtitles.length})
                </span>
                <button
                  type="button"
                  onClick={() => addSubtitle(scene.id)}
                  className="flex items-center gap-0.5 text-[11px] font-extrabold text-studio-sky hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增字幕</span>
                </button>
              </div>
              {scene.subtitles.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-studio-border/40 p-2.5 text-center text-[11px] text-studio-subink">
                  暂无台词，点击上方新增
                </div>
              ) : (
                <div className="space-y-1.5">
                  {scene.subtitles.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => selectSubtitle(sub.id)}
                      className="comic-btn w-full px-2.5 py-2 rounded-xl bg-studio-surface text-left"
                    >
                      <div className="text-studio-ink font-bold truncate">{sub.text}</div>
                      <div className="text-[10px] font-medium text-studio-subink mt-0.5">
                        {sub.startTime.toFixed(1)}s - {sub.endTime.toFixed(1)}s · {sub.stylePreset}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 本幕音效 */}
            <div className="space-y-1.5">
              <div className="text-xs font-black text-studio-ink flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-studio-accent" />
                <span>本幕音效 ({scene.sfxTracks.length})</span>
              </div>
              {scene.sfxTracks.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-studio-border/40 p-2.5 text-center text-[11px] text-studio-subink">
                  在「音效」页上传本地音频后添加
                </div>
              ) : (
                <div className="space-y-1.5">
                  {scene.sfxTracks.map((track) => (
                    <div
                      key={track.id}
                      className="comic-card rounded-xl bg-studio-surface p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-studio-ink truncate">
                          {track.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSfxFromScene(scene.id, track.id)}
                          className="text-studio-subink hover:text-studio-rose"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] font-bold text-studio-subink">
                        <span>音量</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={track.volume}
                          onChange={(e) =>
                            updateSfxTrack(scene.id, track.id, {
                              volume: parseFloat(e.target.value),
                            })
                          }
                          className="flex-1"
                        />
                        <span>{Math.round(track.volume * 100)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
