/**
 * 样式压缩（css/style.css + 字体声明 → css/style.min.css）
 * ----------------------------------------------------
 * 为什么：style.css 原始 135KB / gzip 34KB，是首屏渲染阻塞资源里最大的一份；
 * 压缩后约 80KB / gzip 16KB，首屏网络与样式解析都近乎减半。
 * 字体声明（assets/fonts/inter.css）并入同一文件，省掉一个独立阻塞请求。
 *
 * 用法：
 *   node scripts/build-css.mjs           # 生成 css/style.min.css
 *   node scripts/build-css.mjs --check   # 只校验是否与源一致
 * 约定：改样式只改 css/style.css；改完跑本脚本重建 style.min.css。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { devRequire } from './_dev-require.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = path.join(ROOT, 'css/style.css');
const FONT = path.join(ROOT, 'assets/fonts/inter.css');
const OUT = path.join(ROOT, 'css/style.min.css');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const sha = (text) => createHash('sha256').update(text).digest('hex');

function build() {
  const style = read(SRC);
  // 字体 CSS 原本在 assets/fonts/ 下，并入 css/ 后相对路径要改指回字体文件
  const font = read(FONT).replace(/url\(['"]?\.\/inter-var-latin\.woff2['"]?\)/g, "url('../assets/fonts/inter-var-latin.woff2')");
  const input = `${font}\n${style}`;
  const meta = { source: 'css/style.css', font: 'assets/fonts/inter.css', sha256: sha(input) };
  let esbuild;
  try {
    esbuild = devRequire('esbuild');
  } catch (e) {
    console.error('✗ build-css 需要本机可解析的 esbuild（WorkBuddy 工作区或项目 node_modules）');
    process.exit(1);
  }
  const css = esbuild.transformSync(input, {
    loader: 'css',
    minify: true,
    charset: 'utf8',
    legalComments: 'eof'
  }).code.trim();
  return { meta, content: `/* build-css: ${JSON.stringify(meta)} */\n${css}\n` };
}

const want = build();
if (process.argv.includes('--check')) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  if (have === want.content) {
    console.log('PASS  css/style.min.css 与源文件一致');
    process.exit(0);
  }
  console.log('FAIL  css/style.min.css 过期 —— 跑 node scripts/build-css.mjs 重建');
  process.exit(1);
}
fs.writeFileSync(OUT, want.content);
console.log(`✓ css/style.min.css  ${(Buffer.byteLength(want.content) / 1024).toFixed(1)}KB  ← css/style.css + assets/fonts/inter.css`);
