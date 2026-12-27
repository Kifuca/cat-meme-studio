# 本地素材来源与授权说明 (CREDITS)

本项目代码（React / TypeScript / Tailwind 等）以 **MIT** 协议开源，见 [`LICENSE`](../LICENSE)。
**代码之外的媒体素材版权不属于本仓库**，详见下方逐项说明。

## 1. 单文件版内嵌的演示素材（`cat-meme-studio.html`）

为了让「下载即用、双击即玩」，单文件构建内嵌了以下素材，**仅供个人非商业的演示与创作使用**：

| 类别 | 数量 | 来源 | 说明 |
| :--- | ---: | :--- | :--- |
| 素材缩略图 | 465 张 | [HiraHiraHiraHira/hira-memes](https://github.com/HiraHiraHiraHira/hira-memes)、[xlllln/meow-meme-studio](https://github.com/xlllln/meow-meme-studio)（上游为夸克 / B 站猫 meme 分享）等网络流传素材 | 用于画廊浏览与静帧占位；版权归原作者 |
| 核心绿幕视频 | 20 条 | 同上（喵片制造所内置猫视频） | 绿幕抠像演示原画 |
| 实景背景 | 8 张 | 同上 | 教室 / 办公室 / 医院等场景底图 |
| 透明 PNG 贴纸 | 8 张 | 同上 | 抠图贴纸 |
| 开放授权素材（画廊中带 ✓可商用 标记） | 32 条 | [Wikimedia Commons](https://commons.wikimedia.org/)（CC0 / Public Domain / CC BY / CC BY-SA） | 可用于公开与商业项目；CC BY / BY-SA 需署名，逐条信息见素材库 `开放授权_署名清单.md` |
| 现代热梗动图（画廊中带 GIPHY 标记） | 32 组 | [GIPHY](https://giphy.com/) | 版权归上传者，公开 / 商用前请自行确认授权 |

> **重要**：除「✓可商用」标记的 Wikimedia 素材外，其余内嵌素材未获可核验的开放授权。请仅用于个人学习、娱乐与非商业创作；公开发布、二次分发或商用前，请自行确认授权，或替换为你自己的素材（应用内提供「挂载原画包」机制，可整体换成本地素材库）。

## 2. 用户自定义素材包

- 请把你收集或创作的图片 / GIF / 绿幕视频放入 `public/assets/cats/`、`public/assets/backgrounds/`、`public/assets/sfx/`，并在 `public/assets/manifest.json` 中登记映射。
- 若你计划将包含自定义素材的项目公开发布或开源，请在下表记录每个素材的作者、来源与授权协议（如 CC0 / MIT / 自绘）。

| 文件路径 | 对应槽位/名称 | 来源 | 授权协议 |
| :--- | :--- | :--- | :--- |
| （暂未添加本地文件） | - | - | - |

## 3. 早期占位素材（已移除）

早期版本使用纯本地程序化 SVG 猫角色与 Web Audio 合成音效，现已全部移除，请勿恢复；当前默认素材全部来自上表。
