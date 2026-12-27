<div align="center">

# 🐱 喵梗工坊 · Cat Meme Studio

**单文件、免安装、离线可用的猫 meme 视频生成器**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Single HTML](https://img.shields.io/badge/单文件-15MB%20HTML-orange)
![Offline](https://img.shields.io/badge/离线-无需联网-brightgreen)
![React](https://img.shields.io/badge/React-18-61dafb.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6.svg)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-blueviolet.svg)

**中文** | [English](#english)

<img src="docs/screenshots/01-desktop-editor.png" alt="桌面端剪辑台" width="90%">

</div>

## 这是什么？

下载一个 HTML 文件，双击打开，就能像搭积木一样**用真实猫咪素材拼出一支 meme 视频**：挑猫、抠绿幕、加台词、套模板、导出 WebM——全程不联网、不上传、不用装任何软件。

<img src="docs/screenshots/02-gallery.png" alt="内置 465 条素材画廊" width="90%">

## ✨ 功能特性

| | |
| :--- | :--- |
| 🎬 **分镜剪辑台** | 9:16 / 16:9 / 1:1 三种画幅，多分镜轨道，逐幕加台词、调时长、上移下移 |
| 🐈 **465 条内置素材画廊** | 静态表情 · 动态 GIF · 有声猫片 · **绿幕抠像素材** · 联动配角 · Giphy 热梗 · 场景背景，全量缩略图内嵌 |
| 🟢 **绿幕抠像** | 实时 chroma key + 溢色中和，绿幕猫片直接叠到任意背景 |
| ↔️ **横向 / 纵向独立拉伸** | 四角等比 + 左右横拉 + 上下纵拉，「细猫 / 标准 / 宽猫 / 超宽」预设一键变宽猫 |
| 🔍 **智能搜索** | 口语同义词扩展（输入「加班」「破防」也能搜到），多关键词空格 AND，⚡高清 / 绿幕 / 🔊有声 / ✓可商用特性过滤 |
| 🎭 **8 套一键模板** | 下班前改需求 · 发工资一秒归零 · 早八破防 · 周五下班精神状态 · 互夸翻车 · 老板画饼 · 深夜减肥失败 · 空白快创 |
| 🐾 **8 个角色槽位** | 打工人 / 老板 / 震惊 / 哭泣 / 大笑 / 无语 / 跳舞 / 摸鱼，绑定素材后随台词出场 |
| 📜 **剧本生成** | 写「角色：台词 + [切镜]」直接生成分镜，也可把项目反导出为剧本 |
| 🌙 **夜间模式** | 一键切换，跟随系统偏好并持久化 |
| 📱 **移动端适配** | <1024px 自动切四 Tab 布局（画布 / 画廊 / 调参 / 轨道），无横向溢出 |
| 💾 **草稿自动保存** | localStorage 持久化，刷新不丢；导入旧草稿自动清洗兼容 |
| 📦 **挂载原画包** | 选择本地「猫meme素材库」文件夹，一键把 465 条缩略图升级为原画质 MP4/GIF |
| 📤 **WebM 导出** | MediaRecorder 实时录制，720p / 1080p × 24 / 30 fps，预览与导出共用同一渲染函数 |

<div align="center">
<img src="docs/screenshots/05-night-mode.png" alt="夜间模式" width="44%"> <img src="docs/screenshots/07-mobile.png" alt="移动端适配" width="17%">
</div>

## 🚀 快速开始

### 方式一：直接用（推荐，零依赖）

1. 打开 [Releases](../../releases/latest) 下载 `cat-meme-studio.html`（或直接使用仓库根目录的同名文件）
2. **双击**用 Chrome / Edge 打开
3. 选模板 → 挑猫 → 加台词 → 点「导出 WebM」

> 单文件版内嵌 465 条素材缩略图 + 36 条核心原画（20 条绿幕猫视频 + 8 张背景 + 8 张贴纸），开箱即用；其余素材的原画质通过「挂载原画包」解锁。

### 方式二：跑源码（二次开发）

```bash
git clone https://github.com/__OWNER__/cat-meme-studio.git
cd cat-meme-studio
npm install        # 或 bun install
npm run dev        # Vite 开发服务器
npm run build      # tsc 类型检查 + 构建到 dist/
```

重新生成单文件版（需要 [Bun](https://bun.sh)）：

```bash
bun run build:single   # tsc --noEmit → vite single → 内联为 cat-meme-studio.html
```

## 📖 三步上手

1. **挑模板**：左下「模板」标签 → 任意模板点「套用此模板」，一条 4 幕小剧场立刻就位
2. **换猫 / 加台词**：画布上点猫可拖动缩放；右侧「加台词」逐句配文，「细猫→超宽」拉伸整活
3. **导出**：右上「导出WebM」→ 选 720p/1080p 与帧率 → 「开始导出 WebM」，十几秒拿到成品

## 🗂️ 素材与版权（必读）

本仓库的**代码**以 [MIT](LICENSE) 协议开源；**内嵌媒体素材的版权不属于本仓库**：

- 单文件版内嵌的 465 条缩略图、20 条绿幕视频、8 张背景、8 张贴纸来自网络流传的猫 meme 素材包，**仅供个人非商业使用**，版权归原作者；
- 画廊中标记 **✓可商用** 的 32 条素材来自 [Wikimedia Commons](https://commons.wikimedia.org/)（CC0 / PD / CC BY / CC BY-SA），可用于公开与商业项目（CC BY / BY-SA 需署名）；
- 标记 **GIPHY** 的 32 组动图版权归上传者，公开 / 商用前请自行确认授权；
- 计划公开发布或商用时，请用「挂载原画包」换成你自己的素材，或只使用开放授权分区。

完整逐项说明见 [`public/assets/CREDITS.md`](public/assets/CREDITS.md)。

## 🏗️ 架构

详细设计与扩展指南见 **[ARCHITECTURE.md](ARCHITECTURE.md)**（含「如何加一套模板 / 一个动画 / 一种字幕」分步教程）。核心原则：

- **数据模型唯一**：所有编辑动作只改 Zustand 里的 `project`（Single Source of Truth）
- **预览 = 导出**：画布与 WebM 导出共用同一个纯函数 `renderFrame(ctx, project, time)`
- **引擎与 UI 解耦**：`src/engine/` 全部是纯 TypeScript，禁止引入 React
- **零 CORS 污染**：只放行 `data:` / `blob:` / 同源资源，`captureStream()` 永不污染画布
- **素材三级回退**：挂载的本地原画 > 内嵌原画 > 内嵌缩略图，465 条永不空白

```
src/
├── types/project.ts     # 唯一数据源（scaleX/scaleY 独立拉伸）
├── data/                # 画廊目录、内嵌素材、模板、预设（含自动生成文件）
├── engine/              # renderFrame / chromaKey / subtitle / search / script / exporter
├── store/               # Zustand、草稿清洗、画廊挂载桥接、IndexedDB
└── components/          # 桌面五段式剪辑台 + 移动端四 Tab
```

## 🧪 测试记录

自动化实测（headless Chrome，2026-12-27）：

- ✅ 单文件版 8.8s 加载完成，React 根节点与画布正常渲染
- ✅ 画廊 465 条分类齐全，内嵌缩略图（data URI）全部加载
- ✅ 智能搜索「加班」：48 → 22 条实时过滤
- ✅ 模板「下班前改需求」一键套用，台词与分镜正确生成
- ✅ 画幅切换 9:16 ↔ 16:9（720×1280 ↔ 1280×720）
- ✅ 夜间模式切换（`theme-night`）、草稿写入 `localStorage`
- ✅ 移动端 390×844：无横向溢出，四 Tab 布局正常
- ✅ **WebM 导出成功**：720p / 30fps，14 秒完成，进度条与「导出成功」提示正常
- ✅ 全流程 **0 个 console / page 错误**

## 🤝 参与贡献

欢迎 Issue 和 PR！适合上手的改造点（详见 ARCHITECTURE「高频扩展指南」）：

- [ ] MP4 导出（`ffmpeg.wasm` 转码，`exporter.ts` 已留好 `VideoExporter` 接口）
- [ ] AI 写剧本（大模型输出「角色：台词 + [切镜]」喂给 `scriptParser`）
- [ ] 云端保存（实现 `MediaStorageAdapter` 即可替换本地存储）
- [ ] 更多模板与字幕样式（各 1~3 个文件即可）
- [ ] 英文界面 i18n

## 📄 License

代码：[MIT](LICENSE) ｜ 素材：见 [CREDITS.md](public/assets/CREDITS.md)，版权归原作者所有

---

<div align="center">

如果这个工具帮你省了一点时间，点个 ⭐ **Star** 支持一下吧～

Made with 🐱 for cat meme lovers

</div>

---

<a id="english"></a>

## English

**Cat Meme Studio** is a single-file, offline, install-free **cat meme video maker**. Download one HTML file, double-click it, and compose meme videos from real cat assets — green-screen keying, subtitles, templates, and WebM export — all without a server or network.

**Highlights:** 465 embedded gallery assets · live chroma-key · horizontal/vertical independent stretch (细猫 → 超宽猫) · synonym-aware search (Chinese colloquialisms) · 8 one-click story templates · 8 character slots · night mode · mobile layout · auto-saved drafts · optional local "original-quality pack" mounting · 720p/1080p WebM export.

**Quick start:** download `cat-meme-studio.html` from [Releases](../../releases/latest) and open it in Chrome/Edge. For development: `npm install && npm run dev` (single-file rebuild requires [Bun](https://bun.sh): `bun run build:single`).

**Copyright:** the code is MIT-licensed; embedded media assets belong to their original authors and are bundled for personal, non-commercial use only — items marked ✓commercial-safe are CC-licensed from Wikimedia Commons. See [`public/assets/CREDITS.md`](public/assets/CREDITS.md).

PRs welcome — see [ARCHITECTURE.md](ARCHITECTURE.md) for the extension guide. If this saves you time, a ⭐ star would mean a lot!
