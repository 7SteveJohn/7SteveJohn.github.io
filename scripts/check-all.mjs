/**
 * 全量静态一致性校验入口（零外部依赖）
 * ----------------------------------------------------
 * 用法：node scripts/check-all.mjs
 *
 * 串行执行仓库内全部只读静态检查脚本，汇总每项耗时与状态；
 * 任一项失败则打印汇总并以退出码 1 结束（不修改磁盘文件）。
 */
import { spawnSync } from 'node:child_process';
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

console.log('\n================ 静态校验汇总 ================');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.ms}ms${r.ok ? '' : `, exit=${r.status}`})`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
