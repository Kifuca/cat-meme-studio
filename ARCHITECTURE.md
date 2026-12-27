# Cat Meme Studio 架构说明与扩展指南（给后续开发者 / NEON）

本应用是一个**纯前端、模块化、无外部失效链接依赖**的网页端猫 meme 视频生成器。核心原则是：**数据模型唯一、渲染引擎与 React UI 彻底解耦、预览与导出共用同一纯渲染函数、全部素材离线内联**。

> 当前版本已移除早期默认 SVG 占位猫与 Web Audio 合成音效，改为全量内置 `D:\素材画廊.html` / `D:\676767\猫meme素材库` 的真实猫 MEME 素材；请勿再恢复旧占位素材。

---

## 一、核心目录与职责

```text
scripts/
├── generate-gallery-data.mjs # 从素材画廊解析 465 条素材并生成 TS 数据（含内嵌白名单）
└── build-single-html.mjs     # 将 app.css / app.iife.js 内联为独立单文件 HTML

src/
├── types/project.ts          # 唯一数据源（Single Source of Truth），ActorLayer 含 scaleX/scaleY
├── data/
│   ├── galleryCatalog.ts     # [自动生成] 465 条素材元数据 GALLERY_ITEMS（约 350 KB）
│   ├── embeddedMedia.ts      # [自动生成] 内嵌缩略图/核心原画 base64（约 14 MB）
│   ├── builtinCats.ts        # 6 个角色槽位绑定画廊素材（worker/boss/shock/cry/smile/chill）
│   ├── presets.ts            # 画幅(9:16/16:9/1:1)、背景、字幕样式、转场预设
│   ├── animations.ts         # 动画注册表 ANIMATION_REGISTRY（含说话弹跳叠加）
│   ├── templates.ts          # 8 套内置实景真猫模板 MEME_TEMPLATES
│   └── demoProject.ts        # 复用 deadline-night 模板生成默认首屏项目
├── engine/                   # 纯 TypeScript，严禁引入 React！
│   ├── renderFrame.ts        # 确定性逐帧渲染纯函数 renderFrame(ctx, project, time, assetMap)
│   ├── chromaKey.ts          # 绿幕抠图（按 layerId 复用离屏 Canvas，含边缘 despill）
│   ├── subtitleRenderer.ts   # 经典白字黑边 / 黄色强调 / 对话气泡 / 底部台词条渲染与自动换行
│   ├── gallerySearch.ts      # 口语同义词扩展、多关键词 AND、评分排序、特性过滤、快捷词
│   ├── scriptParser.ts       # 剧本解析器（角色：台词 + [切镜]）与项目反导出为剧本
│   ├── assetLoader.ts        # 仅放行 data:/blob:/同源资源；单文件模式跳过 manifest 请求
│   ├── audioMixer.ts         # 混音与真实音频素材播放（预览与导出共用）
│   └── exporter.ts           # VideoExporter 接口 + MediaRecorder WebM 导出器
├── store/
│   ├── galleryFolderBridge.ts# 画廊素材解析：挂载原文件 > 内嵌原画 > 缩略图回退；dataURL→Blob URL
│   ├── mediaStore.ts         # MediaStorageAdapter 接口 + IndexedDB 本地实现
│   └── useProjectStore.ts    # Zustand 状态、撤销/重做、草稿 v2、清洗、画廊挂载与绑定、文件夹导入
└── components/               # 桌面五段式剪辑台 + 移动端四 Tab 布局
    ├── TopBar.tsx            # 素材画廊入口、日/夜切换、移动端「更多」菜单、导出
    ├── AssetPanel.tsx        # 5 标签：画廊 / 角色 / 背景 / 音效 / 模板
    ├── GalleryModal.tsx      # 全屏素材档案馆：搜索/筛选/预览/加入分镜/绑定角色/挂载原画
    ├── StageCanvas.tsx       # 舞台：四角等比 + 左右横向拉伸 + 上下纵向拉伸；compact 模式
    ├── InspectorPanel.tsx    # 属性面板：横向/纵向缩放滑条、宽猫预设（细猫/标准/宽猫/超宽）
    ├── TimelinePanel.tsx     # 分镜轨道（桌面纵向卡片 / 移动端 fullHeight 网格）
    ├── ScriptModal.tsx
    └── ExportModal.tsx
```

---

## 二、数据流与关键不变量

1. **Single Source of Truth**：所有编辑动作只修改 `useProjectStore.project`（符合 `ProjectData` Schema）。
2. **预览 = 导出**：`StageCanvas.tsx` 和 `WebMExporter` 都只调用 `renderFrame(ctx, project, currentTime, runtimeAssetMap, options)`，导出时传入 `showSelection: false`。
3. **零 CORS 污染**：`assetLoader.ts` 仅放行 `data:`、`blob:` 与同源路径，确保 `captureStream()` 与 `chromaKey` 的 `getImageData()` 永不触发 Tainted Canvas。
4. **DOM 资源与可序列化状态隔离**：`HTMLImageElement` / `HTMLVideoElement` 缓存在 `runtimeAssetMap`，不进入 Zustand 的 `project` JSON 快照。
5. **画廊素材统一 ID 规则**：分镜图层 / 背景 / 角色槽位统一用 `assetId = "gallery_" + 画廊ID`（如 `gallery_M102`、`gallery_BG01`）；`resolveGalleryMedia()` 负责解析实际可用的 URL。
6. **横向/纵向独立缩放**：`ActorLayer.scale` 控制等比基准，`scaleX` / `scaleY` 默认 `1`（范围 `0.2–3.0`），渲染尺寸 = `base × scale × (scaleX, scaleY)`；命中框、手柄、草稿清洗同步支持。
7. **草稿持久化**：localStorage key 为 `cat_meme_studio_project_v2`；加载/导入时统一经过 `sanitizeProjectData()` 清洗旧禁用素材、补齐缺失字段并还原画廊素材 URL。

---

## 三、内置素材画廊管线

### 1. 数据生成
`scripts/generate-gallery-data.mjs` 读取 `D:\素材画廊.html` 中的 `window.CATALOG` 与 `D:\676767\猫meme素材库` 目录，输出：
- `src/data/galleryCatalog.ts`：465 条素材元数据（id/分类/标题/标签/情绪/特性等）与分类统计。
- `src/data/embeddedMedia.ts`：全部 465 张高清缩略图 + 36 条核心原画（约 6.5 MB b64）：
  - 20 条核心绿幕视频：`M102/M170/M163/M112/M014/M090/M099/M097/M010/M123/M135/M007/M144/M146/M145/M131/M164/M178/M118/M114`
  - 8 张实景背景：`BG01/BG02/BG05/BG07/BG14/BG15/BG16/BG18`
  - 8 张透明 PNG 贴纸：`H023/H050/H078/H106/H165/H192/H194`

重新生成（路径或白名单变化时）：在 `D:\cat-meme-studio` 下执行 `bun scripts/generate-gallery-data.mjs`，然后 `bun run build:single`。

### 2. 运行时解析顺序（`galleryFolderBridge.ts`）
1. 用户通过「挂载原画包」选择的本地素材文件夹（`mountGalleryFolderFiles` 建立映射，按需合成可用的 Blob URL）；
2. 内嵌原画 `embeddedMedia`（data URL；视频等大文件运行时 `dataUrlToBlobUrl` 转 Blob URL 以解决 seek 问题）；
3. 未命中时回退到内嵌缩略图（静帧占位，保证 465 条永不空白）。

> 单文件 HTML 中嵌入了 `window.__CAT_MEME_SINGLE_FILE__ = true`，`assetLoader.loadLocalManifest()` 会跳过 manifest 请求；`getGalleryThumbUrl(id)` 是所有列表缩略图的统一入口。

---

## 四、高频扩展指南

### 1. 新增一套猫 Meme 模板（1 个文件）
1. 打开 `src/data/templates.ts`。
2. 在 `MEME_TEMPLATES` 中追加一条 `MemeTemplate`（建议使用 `greenLayer(画廊ID, ...)` 与 `background: { type: 'image', value: 'gallery_BGxx' }`，可带 `scaleX` 做宽猫效果）。
3. `AssetPanel.tsx` 的「模板」页会自动渲染卡片、封面缩略图与搜索；`demoProject.ts` 复用 `deadline-night`。

当前 8 套模板：`deadline-night`（下班前改需求）、`salary-day`（发工资一秒归零）、`exam-crunch`（早八与期末破防）、`commute-party`（周五下班精神状态）、`friend-chat`（和朋友互夸翻车）、`boss-pie`（老板画饼现场）、`diet-fail`（深夜减肥失败实录）、`blank-meme`（空白快创画布）。

### 2. 扩展搜索词典（`src/engine/gallerySearch.ts`）
- 同义词/口语词：在 `SYNONYM_GROUPS`（或对应词表）中追加词组，输入任意一个词都会扩展匹配整组词。
- 快捷词胶囊：在 `QUICK_SEARCH_CHIPS` 中追加 `{ label, query }`。
- 过滤/排序：`searchGalleryItems({ query, category, flag, sort, ids })` 支持多关键词空格 AND、`featured/green/audio/open/embedded` 过滤与多种排序；新增维度时同步 `GalleryModal.tsx` 与 `AssetPanel.tsx` 的控件即可。

### 3. 新增一种角色动画（3 步）
1. `src/types/project.ts` 的 `AnimationType` 增加新 ID（如 `'spin'`）。
2. `src/data/animations.ts` 的 `ANIMATION_REGISTRY` 注册 `evaluate(localTime, sceneDuration)`。
3. `InspectorPanel.tsx` 与 `renderFrame.ts` 自动读取注册表，无需改其他文件。

### 4. 新增一种字幕样式（3 步）
1. `SubtitleStyleId` 增加新 ID。
2. `src/data/presets.ts` 的 `SUBTITLE_STYLE_PRESETS` 登记名称、颜色、字号。
3. `src/engine/subtitleRenderer.ts` 的 `renderSubtitle()` 补充绘制分支。

### 5. 把更多画廊素材做成「开箱即用原画」
1. 在 `scripts/generate-gallery-data.mjs` 的内嵌 ID 白名单（视频/背景/PNG）追加画廊 ID。
2. 重新运行脚本与 `bun run build:single`；其余素材用户仍可通过挂载 `D:\676767\猫meme素材库` 解锁。

### 6. 接入 MP4 导出、AI 写剧本或云端保存
- **MP4 导出**：在 `src/engine/exporter.ts` 实现 `VideoExporter`（可动态加载 `ffmpeg.wasm` 转码 WebM），在 `ExportModal.tsx` 增加格式切换。
- **AI 写剧本**：在 `src/engine/scriptParser.ts` 旁新增适配器，让大模型输出 `角色：台词` + `[切镜]`，直接喂给 `parseScriptToScenes()`。
- **云端保存**：实现 `src/store/mediaStore.ts` 的 `MediaStorageAdapter`，替换 `useProjectStore.ts` 的本地保存/加载即可。

---

## 五、主题与响应式

- **夜间模式**：`html.theme-night` 上的 CSS 变量整体换肤（`src/index.css`）；`App.tsx` 用 `localStorage['cat_meme_studio_theme_v1']`（`'night' | 'cream'`）记忆，首次访问跟随系统 `prefers-color-scheme: dark`。
- **桌面端（≥1024px）**：顶栏 + 左侧素材面板 + 中央舞台 + 右侧属性栏 + 底部分镜时间轴。
- **移动端（<1024px）**：顶栏收纳进「更多」菜单；底部四 Tab 为 `画布预览 / 素材画廊 / 拉伸调参 / 分镜轨道`；在素材/调参/轨道页顶部保留紧凑 `StageCanvas compact` 预览；舞台始终只挂载一个 Canvas。布局采用 `100dvh` 与安全区 padding，避免横向溢出。

---

## 六、验证命令（Windows / Bun）

```powershell
$env:PATH = "C:\Users\Administrator\.bun\bin;$env:PATH"
bun run typecheck
bun run build:single
```

`build:single` 会先 `tsc --noEmit` 再 Vite 打包，并同步生成：
- `D:\cat-meme-studio\cat-meme-studio.html`
- `D:\猫meme视频生成器.html`
