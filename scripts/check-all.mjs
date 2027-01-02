/**
 * 全量静态一致性校验入口（零外部依赖）
 * ----------------------------------------------------
 * 用法：node scripts/check-all.mjs
 *
 * 串行执行仓库内全部只读静态检查脚本，汇总每项耗时与状态；
 * 任一项失败则打印汇总并以退出码 1 结束（不修改磁盘文件）。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const CHECKS = [
  { name: '文章 front matter', args: ['scripts/build-articles.mjs', '--check'] },
  { name: '静态直出 HTML', args: ['scripts/build-static-pages.mjs', '--check'] },
  { name: '产品卡片文案/版本/标签', args: ['scripts/gen-card-copy.js', '--check'] },
  { name: 'CSS 压缩产物', args: ['scripts/build-css.mjs', '--check'] },
  { name: 'JS bundle 产物', args: ['scripts/build-bundles.mjs', '--check'] },
  { name: '站点外壳一致性', args: ['scripts/sync-chrome.mjs'] }
];

// 校验 sw.js 预缓存条目磁盘存在性，以及与各页面 / loader 中 ?v= 引用的一致性
function checkSwVersions() {
  const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const blockMatches = [...swText.matchAll(/const\s+(?:CORE_ESSENTIAL|CORE_EXTRAS)\s*=\s*\[([\s\S]*?)\];/g)];
  if (blockMatches.length < 2) {
    console.error('✗ sw.js 中未找到 CORE_ESSENTIAL / CORE_EXTRAS 数组定义');
    return false;
  }
  const entries = [];
  for (const bm of blockMatches) {
    for (const m of bm[1].matchAll(/'(\.\/[^']+)'/g)) entries.push(m[1]);
  }
  const targets = [
    'index.html',
    'archive.html',
    'cards.html',
    'gallery.html',
    '404.html',
    'js/markdown-loader.js',
    'js/app.js'
  ].map((rel) => ({ rel, text: fs.readFileSync(path.join(ROOT, rel), 'utf8') }));

  const errors = [];
  let checkedVer = 0;
  for (const entry of entries) {
    const clean = entry.slice(2);
    const qIdx = clean.indexOf('?');
    const filePath = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
    const query = qIdx >= 0 ? clean.slice(qIdx + 1) : '';
    if (!fs.existsSync(path.join(ROOT, filePath))) {
      errors.push(`sw.js 条目文件不存在：${filePath}`);
      continue;
    }
    if (!query || !query.startsWith('v=')) continue;
    checkedVer++;
    const escaped = filePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const refRe = new RegExp(`(?<![\\w/.-])${escaped}\\?(v=[^'"\\s>&)]+)`, 'g');
    for (const t of targets) {
      for (const m of t.text.matchAll(refRe)) {
        if (m[1] !== query) {
          errors.push(`${t.rel}: ${filePath}?${m[1]} ≠ sw.js (?${query})`);
        }
      }
    }
  }
  if (errors.length) {
    errors.forEach((e) => console.error(`  ✗ ${e}`));
    return false;
  }
  console.log(`✓ 校验通过：${entries.length} 条 sw.js 预缓存文件均存在，${checkedVer} 项 ?v= 引用跨页一致`);
  return true;
}

const results = [];
let failed = 0;

for (const item of CHECKS) {
  const start = Date.now();
  console.log(`\n▶ [${item.name}] node ${item.args.join(' ')}`);
  const res = spawnSync(process.execPath, item.args, {
    cwd: ROOT,
    stdio: 'inherit'
  });
  const ms = Date.now() - start;
  const ok = res.status === 0 && !res.error;
  if (!ok) failed++;
  results.push({ name: item.name, ok, ms, status: res.status });
}

{
  const start = Date.now();
  console.log('\n▶ [sw.js 预缓存与 ?v= 一致性] (built-in)');
  const ok = checkSwVersions();
  const ms = Date.now() - start;
  if (!ok) failed++;
  results.push({ name: 'sw.js 预缓存与 ?v= 一致性', ok, ms, status: ok ? 0 : 1 });
}

console.log('\n================ 静态校验汇总 ================');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.ms}ms${r.ok ? '' : `, exit=${r.status}`})`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
