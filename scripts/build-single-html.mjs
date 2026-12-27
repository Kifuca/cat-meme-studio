import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const singleDir = path.join(rootDir, 'dist-single');
const cssPath = path.join(singleDir, 'app.css');
const iifeBundlePath = path.join(singleDir, 'app.iife.js');
const outputHtmlPath = path.join(rootDir, 'cat-meme-studio.html');
const rootCopyPath = path.resolve(rootDir, '..', '猫meme视频生成器.html');

if (!fs.existsSync(cssPath)) {
  throw new Error('未找到 dist-single/app.css，请先运行 vite build --config vite.single.config.ts。');
}
if (!fs.existsSync(iifeBundlePath)) {
  throw new Error('未找到 dist-single/app.iife.js。');
}

const cssContent = fs
  .readFileSync(cssPath, 'utf8')
  .replace(/<\/style>/gi, '<\\/style>');

const jsContent = fs
  .readFileSync(iifeBundlePath, 'utf8')
  .replace(/<\/script>/gi, '<\\/script>');

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>喵梗工坊 · Cat Meme Studio (单文件免安装版)</title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23ffd23f' stroke='%231e1b18' stroke-width='4'/%3E%3Ctext x='32' y='44' text-anchor='middle' font-size='34'%3E%F0%9F%90%B1%3C/text%3E%3C/svg%3E" />
    <style>${cssContent}</style>
  </head>
  <body class="antialiased overflow-hidden select-none">
    <div id="root"></div>
    <script>window.__CAT_MEME_SINGLE_FILE__=true;</script>
    <script>${jsContent}</script>
  </body>
</html>
`;

fs.writeFileSync(outputHtmlPath, html, 'utf8');
fs.writeFileSync(rootCopyPath, html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone HTML (${sizeKb} KB):`);
console.log(` - ${outputHtmlPath}`);
console.log(` - ${rootCopyPath}`);
