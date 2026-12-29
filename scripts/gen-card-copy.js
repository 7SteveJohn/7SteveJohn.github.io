/**
 * 卡片文案同步器（零构建：改了项目描述后手动运行一次）
 * ----------------------------------------------------
 * 用法：node scripts/gen-card-copy.js          同步 index.html 的首屏最近更新/版本号及产品卡片文案/版本/标签
 *      node scripts/gen-card-copy.js --check  只检查是否一致（不一致 exit 1，给体检用）
 *
 * 单一数据源 = js/projects.js 的 title / description / version / updated / tags。
 * 页面仍保留静态文案（SEO 与无 JS 环境都能读到），但内容由本脚本从数据源刷进去，
 * 避免「卡片一份、弹窗一份」两处措辞各自漂移（2026-09-30 收敛）。
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const checkOnly = process.argv.includes('--check');

// projects.js 是浏览器脚本（挂 window.PROJECTS_DATA），这里模拟 window 环境后加载
global.window = {};
require('../js/projects.js');
const projects = global.window.PROJECTS_DATA || [];

const htmlPath = path.join(root, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const escapeHtml = (s) =>
  String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let changed = 0;
let checked = 0;
let verChecked = 0;
let cardVerChecked = 0;
let tagsChecked = 0;
let heroUpdatedChecked = 0;
const stale = [];

// 0) 首屏「最近更新」静态预渲染胶囊（#hero-updated）：取非 archived 项目中 updated 最新一条
const latest = projects
  .filter((p) => p.updated && !p.archived)
  .slice()
  .sort((a, b) => b.updated.localeCompare(a.updated))[0];
if (latest) {
  const heroRe = /(<p\b[^>]*id="hero-updated"[^>]*>)([\s\S]*?)(<\/p>)/;
  const hm = html.match(heroRe);
  if (hm) {
    heroUpdatedChecked = 1;
    const shortName = String(latest.title || '').split(' · ')[0];
    const verPart = latest.version ? ` ${latest.version}` : '';
    const wantHero = escapeHtml(`最近更新 ${latest.updated} · ${shortName}${verPart} →`);
    const curHero = hm[2].trim();
    const hiddenAttrRe = /(^|\s)hidden(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|>)/;
    const hasHidden = hiddenAttrRe.test(hm[1]);
    if (curHero !== wantHero || hasHidden) {
      const nextOpen = hasHidden ? hm[1].replace(hiddenAttrRe, '') : hm[1];
      html = html.replace(hm[0], () => nextOpen + wantHero + hm[3]);
      changed++;
      stale.push(`hero-updated（${hasHidden ? '移除 hidden；' : ''}「${curHero}」→「${wantHero}」）`);
    }
  } else {
    console.log('⚠ index.html 里未找到 #hero-updated，跳过');
  }
}

for (const p of projects) {
  const diffs = [];

  // 1) 首屏作品索引版本号（[data-hi="<id>"] .hi-ver）与 projects.js 的 version 保持一致
  if (p.version) {
    const hiRe = new RegExp(`(<a\\b[^>]*data-hi="${p.id}"[^>]*>[\\s\\S]*?</a>)`);
    const hiMatch = html.match(hiRe);
    if (hiMatch) {
      verChecked++;
      const verRe = /(<span\b[^>]*class="[^"]*\bhi-ver\b[^"]*"[^>]*>)([\s\S]*?)(<\/span>)/;
      const vm = hiMatch[0].match(verRe);
      if (vm) {
        const curVer = vm[2].trim();
        const wantVer = escapeHtml(p.version);
        if (curVer !== wantVer) {
          const nextHi = hiMatch[0].replace(vm[0], () => vm[1] + wantVer + vm[3]);
          html = html.replace(hiMatch[0], () => nextHi);
          diffs.push(`首屏版本 ${curVer} → ${wantVer}`);
        }
      }
    }
  }

  // 2) 产品卡片标题、描述、眉标版本/日期角标与标签
  const artRe = new RegExp(`(<article data-project-id="${p.id}"[\\s\\S]*?</article>)`);
  const art = html.match(artRe);
  if (art) {
    const wantVerDate = p.version && p.updated
      ? escapeHtml(`${p.version} · ${p.updated}`)
      : p.version ? escapeHtml(p.version) : '';
    const targets = [
      { label: '标题', re: /(<h3[^>]*>)([\s\S]*?)(<\/h3>)/, want: escapeHtml(p.title), brief: false },
      { label: '描述', re: /(<p data-card-desc[^>]*>)([\s\S]*?)(<\/p>)/, want: escapeHtml(p.description), brief: true },
    ];

    let block = art[0];
    let cardChanged = false;
    for (const t of targets) {
      const m = block.match(t.re);
      if (!m) {
        console.log(`⚠ ${p.id}：卡片里没有${t.label}，跳过`);
        continue;
      }
      const cur = m[2].trim();
      if (cur === t.want) continue;                // 已一致（只比文字，缩进/换行不算差异）
      const lead = m[2].match(/^\s*/)[0];          // 保留原有缩进与换行，只换文字
      const tail = m[2].match(/\s*$/)[0];
      const next = m[1] + lead + t.want + tail + m[3];
      block = block.replace(m[0], () => next);     // 函数形式：内容里的 $ 不做替换展开
      cardChanged = true;
      diffs.push(t.brief
        ? `${t.label} ${cur.length} 字 → ${t.want.length} 字`
        : `${t.label}「${cur}」→「${t.want}」`);
    }

    if (wantVerDate) {
      const cvRe = /(<span\b[^>]*data-card-ver[^>]*>)([\s\S]*?)(<\/span>)/;
      const cvm = block.match(cvRe);
      if (cvm) {
        cardVerChecked++;
        const curCv = cvm[2].trim();
        if (curCv !== wantVerDate) {
          block = block.replace(cvm[0], () => cvm[1] + wantVerDate + cvm[3]);
          cardChanged = true;
          diffs.push(`卡片版本 ${curCv} → ${wantVerDate}`);
        }
      } else {
        console.log(`⚠ ${p.id}：卡片里没有 [data-card-ver]，跳过`);
      }
    }

    if (Array.isArray(p.tags)) {
      const tagsRe = /(<div\b[^>]*data-card-tags[^>]*>)([\s\S]*?)(<\/div>)/;
      const tm = block.match(tagsRe);
      if (tm) {
        tagsChecked++;
        const curChips = [...tm[2].matchAll(/<span\b[^>]*class="[^"]*\btech-chip\b[^"]*"[^>]*>([\s\S]*?)<\/span>/g)]
          .map((x) => x[1].trim());
        const wantChips = p.tags.map((tag) => escapeHtml(tag));
        const same = curChips.length === wantChips.length && curChips.every((c, i) => c === wantChips[i]);
        if (!same) {
          const itemIndentMatch = tm[2].match(/\n([ \t]+)<span/);
          const closeIndentMatch = tm[2].match(/\n([ \t]+)$/);
          const itemIndent = itemIndentMatch ? itemIndentMatch[1] : '            ';
          const closeIndent = closeIndentMatch ? closeIndentMatch[1] : '          ';
          const inner = wantChips.map((chip) => `${itemIndent}<span class="tech-chip font-mono">${chip}</span>`).join('\n');
          block = block.replace(tm[0], () => `${tm[1]}\n${inner}\n${closeIndent}${tm[3]}`);
          cardChanged = true;
          diffs.push(`标签 ${curChips.length} 项 → ${wantChips.length} 项`);
        }
      } else {
        console.log(`⚠ ${p.id}：卡片里没有 [data-card-tags]，跳过`);
      }
    }

    checked++;
    if (cardChanged) {
      html = html.replace(art[0], () => block);
    }
  }

  if (!diffs.length) continue;
  changed++;
  stale.push(`${p.id}（${diffs.join('；')}）`);
}

if (checkOnly) {
  if (changed) {
    console.log(`✗ index.html 卡片文案/版本/标签/最近更新与 projects.js 不一致：${stale.join('、')}`);
    console.log('  修复：node scripts/gen-card-copy.js');
    process.exit(1);
  }
  console.log(`✓ 卡片文案、版本、标签与首屏状态均与数据源一致（${checked} 张卡片，${verChecked} 处首屏版本，${cardVerChecked} 处卡片版本，${tagsChecked} 组标签，${heroUpdatedChecked} 处最近更新）`);
  process.exit(0);
}

if (changed) {
  fs.writeFileSync(htmlPath, html);
  console.log(`✓ 已同步 ${changed} 项产品文案/版本/标签/最近更新 → index.html（${stale.join('、')}）`);
} else {
  console.log(`✓ 无需改动（${checked} 张卡片、${verChecked} 处首屏版本、${cardVerChecked} 处卡片版本、${tagsChecked} 组标签、${heroUpdatedChecked} 处最近更新与数据源一致）`);
}
