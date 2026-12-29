/**
 * 静态直出：把首页文章列表 / 归档时间河 / 收藏图集瓷砖预渲染进 HTML
 * ----------------------------------------------------
 * 目标：慢网或 JS 尚未执行时，页面先显示可读内容（无空白等待）；
 *      JS 到达后接管交互（首页列表重渲染为卡片按钮、归档画曲线、图集挂灯箱）。
 *
 * 用法：node scripts/build-static-pages.mjs
 * 输入：js/articles-meta.js（文章元数据）、js/gallery.js 的 window.GALLERY_DATA
 * 输出：就地更新 index.html / archive.html / gallery.html 的 static:* 标记区间
 * 约定：build-articles.mjs 末尾会自动调用本脚本；单独改图集数据后手动跑一次即可。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(ROOT, rel), text, 'utf8');

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function inject(html, start, end, content, label) {
  const re = new RegExp(`(${escRe(start)})[\\s\\S]*?(${escRe(end)})`);
  if (!re.test(html)) throw new Error(`标记缺失：${label} (${start} … ${end})`);
  return html.replace(re, (_, a, b) => `${a}\n${content}\n${b}`);
}

// ---------- 读取文章元数据 ----------
const metaCode = read('js/articles-meta.js');
const sandbox = { window: {} };
vm.runInNewContext(metaCode, sandbox);
const meta = Array.isArray(sandbox.window.ARTICLES_DATA) ? sandbox.window.ARTICLES_DATA : [];
const sorted = meta.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
if (!sorted.length) throw new Error('articles-meta.js 里没有文章数据');

// ---------- 1) 首页：最新 3 篇 + 文章列表（静态文本卡，无封面图，避免撑大 HTML） ----------
const categories = [...new Set(sorted.map((a) => a.category || '技术手记'))];
const latest = sorted.slice(0, 3);
const rest = sorted.slice(3);

const latestHtml = latest.map((a) => {
  const cat = a.category || '技术手记';
  return `        <a href="p/${esc(encodeURIComponent(a.id))}.html" class="latest-note reveal" data-open-article="${esc(a.id)}" aria-label="阅读最新手记：${esc(a.title)}">
          <span class="ln-meta font-mono">${esc(a.date)} · ${esc(cat)}</span>
          <span class="ln-title">${esc(a.title)}</span>
          <span class="ln-sum">${esc(a.summary || '')}</span>
        </a>`;
}).join('\n');

const getTitleOrder = (title) => {
  if (!title) return Infinity;
  const CN_MAP = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10
  };
  const mCn = String(title).match(/^([一二三四五六七八九十]+)[、.·\s]/);
  if (mCn) {
    const s = mCn[1];
    if (s.length === 1 && CN_MAP[s]) return CN_MAP[s];
    if (s.length === 2 && s[0] === '十' && CN_MAP[s[1]]) return 10 + CN_MAP[s[1]];
    if (s.length === 2 && CN_MAP[s[0]] && s[1] === '十') return CN_MAP[s[0]] * 10;
    if (s.length === 3 && CN_MAP[s[0]] && s[1] === '十' && CN_MAP[s[2]]) return CN_MAP[s[0]] * 10 + CN_MAP[s[2]];
  }
  const mNum = String(title).match(/^(\d+)[、.·\s]/);
  if (mNum) return parseInt(mNum[1], 10);
  return Infinity;
};

const cardHtml = (a) => {
  const cat = a.category || '技术手记';
  const initial = esc(cat.slice(0, 1));
  const readTime = a.readTime || '';
  return `        <a href="p/${esc(encodeURIComponent(a.id))}.html" data-open-article="${esc(a.id)}" aria-label="阅读：${esc(a.title)}" class="bento-card reveal ac-with-cover p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group">
          <div class="ac-media" aria-hidden="true">
            <span class="ac-fallback">${initial}</span>
          </div>
          <div class="space-y-2 flex-1">
            <div class="flex items-center gap-2 text-xs font-mono text-[#86868b] flex-wrap">
              <span class="px-2 py-0.5 rounded-md border border-black/10 dark:border-white/15 font-medium">${esc(cat)}</span>
              <span>${esc(a.date)}</span>
              <span>· ${esc(readTime)}</span>
            </div>
            <h3 class="text-base font-semibold text-[#1d1d1f] dark:text-white leading-snug">${esc(a.title)}</h3>
            <p class="text-[#86868b] text-sm line-clamp-2 leading-relaxed">${esc(a.summary || '')}</p>
          </div>
          <div class="text-xs text-[#86868b] inline-flex items-center gap-1 self-start md:self-auto group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
            <span>阅读</span>
            <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
          </div>
        </a>`;
};

const aiSeriesCardHtml = (aiArts) => {
  const ordered = aiArts.slice().sort((a, b) => {
    const oa = getTitleOrder(a.title);
    const ob = getTitleOrder(b.title);
    if (oa !== ob) return oa - ob;
    return (a.date || '').localeCompare(b.date || '');
  });
  const first = ordered[0];
  const latestDate = aiArts.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
  const rangeText = ordered.length === 7 ? '一 → 七' : `1 → ${ordered.length}`;
  const listItems = ordered.map((a) =>
    `              <li><a href="p/${esc(encodeURIComponent(a.id))}.html" data-open-article="${esc(a.id)}" class="ai-series-link">${esc(a.title)}</a><span class="ai-series-date font-mono">${esc(a.date || '')}</span></li>`
  ).join('\n');
  return `        <div class="bento-card reveal ai-series-card p-6">
          <div class="ai-series-head">
            <span class="ai-series-badge font-mono">AI 入门系列</span>
            <span class="ai-series-meta font-mono">共 ${ordered.length} 篇 · ${rangeText}正序连读${latestDate ? ` · ${esc(latestDate)}` : ''}</span>
          </div>
          <h3 class="text-base font-semibold text-[#1d1d1f] dark:text-white leading-snug mt-2">从零读懂大模型与智能体</h3>
          <p class="text-[#86868b] text-sm leading-relaxed mt-1.5">从 Token、训练对齐、学习路径到 Agent 边界与行业落地，按顺序连读更清晰。</p>
          <div class="ai-series-actions">
            <a href="p/${esc(encodeURIComponent(first.id))}.html" data-open-article="${esc(first.id)}" class="ai-series-start text-xs font-medium whitespace-nowrap">从第一篇开始读 →</a>
          </div>
          <details class="ai-series-details">
            <summary class="ai-series-summary font-mono">展开 1→${ordered.length} 正序目录</summary>
            <ol class="ai-series-list">
${listItems}
            </ol>
          </details>
        </div>`;
};

const aiAll = rest.filter((a) => a.section === 'ai');
let aiInserted = false;
const listBlocks = [];
for (const a of rest) {
  if (a.section === 'ai') {
    if (!aiInserted && aiAll.length) {
      listBlocks.push(aiSeriesCardHtml(aiAll));
      aiInserted = true;
    }
    continue;
  }
  listBlocks.push(cardHtml(a));
}
const listHtml = listBlocks.join('\n');

let indexHtml = read('index.html');
if (!latest.length) indexHtml = indexHtml.replace(/<div id="blog-latest"([^>]*?)>/, '<div id="blog-latest"$1 hidden>');
indexHtml = inject(indexHtml, '<!-- static:latest:start -->', '<!-- static:latest:end -->', latestHtml, 'index latest');
indexHtml = inject(indexHtml, '<!-- static:articles:start -->', '<!-- static:articles:end -->', listHtml, 'index articles');
const latestDate = sorted.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
const countText = `共 ${sorted.length} 篇${latestDate ? ` · 文章更新至 ${latestDate}` : ''}`;
indexHtml = indexHtml.replace(/(<p id="blog-count"[^>]*>)[\s\S]*?(<\/p>)/, (_, a, b) => `${a}${esc(countText)}${b}`);

// 同步 #blog-filter-bar 一级筛选胶囊的静态计数（规则与 js/app.js 的 BLOG_FILTERS 对齐）
const BLOG_FILTER_DEFS = [
  { id: 'all', label: '全部', match: () => true },
  { id: 'engineering', label: '工程与工具', match: (a) => !a.section && a.category !== '刷机' },
  { id: 'ai', label: 'AI 入门系列', match: (a) => a.section === 'ai' },
  { id: 'creation', label: '游戏创作', match: (a) => a.section === 'creation' },
  { id: 'flash', label: 'Android 刷机', match: (a) => a.category === '刷机' }
];
for (const f of BLOG_FILTER_DEFS) {
  const cnt = sorted.filter(f.match).length;
  const btnRe = new RegExp(`(<button\\b[^>]*data-blog-filter="${escRe(f.id)}"[^>]*>)([\\s\\S]*?)(<\\/button>)`);
  if (btnRe.test(indexHtml)) {
    indexHtml = indexHtml.replace(btnRe, (_, open, _old, close) => `${open}${esc(`${f.label} (${cnt})`)}${close}`);
  }
}

write('index.html', indexHtml);

// ---------- 2) 归档页：静态时间河卡片（≤899px 走文档流；桌面端 JS 就绪前走单列回退） ----------
const archiveHtmlItems = sorted.map((a) => {
  const cat = a.category || '技术手记';
  const readTime = String(a.readTime || '').replace(/^[·\s]+/, '');
  const tags = (a.tags || []).map((t) => '#' + t).join('  ');
  return `        <article class="arc-item reveal" data-article-id="${esc(a.id)}">
          <a class="arc-card bento-card glass-spec" href="index.html?post=${esc(encodeURIComponent(a.id))}" aria-label="${esc(a.title)}（${esc(a.date)}）">
            <div class="arc-meta">
              <span class="arc-pill">${esc(cat)}</span>
              <span class="arc-sep">·</span>
              <span class="arc-date">${esc(a.date)}</span>
              ${readTime ? `<span class="arc-sep">·</span><span class="arc-time">${esc(readTime)}</span>` : ''}
            </div>
            <h2 class="arc-title">${esc(a.title || '(无题)')}</h2>
            ${a.summary ? `<p class="arc-sum">${esc(a.summary)}</p>` : ''}
            ${tags ? `<p class="arc-tags">${esc(tags)}</p>` : ''}
          </a>
        </article>
        <span class="wave-node" aria-hidden="true"></span>
        <span class="wave-year" aria-hidden="true"></span>`;
}).join('\n');
let archiveHtml = read('archive.html');
archiveHtml = inject(archiveHtml, '<!-- static:archive:start -->', '<!-- static:archive:end -->', archiveHtmlItems, 'archive list');
archiveHtml = archiveHtml.replace(/(<b id="archive-count"[^>]*>)[^<]*(<\/b>)/, (_, a, b) => `${a}${sorted.length}${b}`);
write('archive.html', archiveHtml);

// ---------- 3) 收藏图集：静态瓷砖（含手机端 540w srcset，JS 到达后只挂灯箱事件） ----------
const gSrc = read('js/gallery.js');
function extractArrayLiteral(src, marker) {
  const at = src.indexOf(marker);
  if (at < 0) throw new Error('未找到 ' + marker);
  let i = src.indexOf('[', at + marker.length);
  if (i < 0) throw new Error('未找到数组起点 ' + marker);
  const start = i;
  let depth = 0, quote = null;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('数组未闭合 ' + marker);
}
const galleryData = vm.runInNewContext('(' + extractArrayLiteral(gSrc, 'window.GALLERY_DATA =') + ')');
if (!Array.isArray(galleryData) || !galleryData.length) throw new Error('GALLERY_DATA 为空');

const galleryTiles = galleryData.map((item, i) => {
  const spanCls = item.span === 'wide' ? ' gal-wide' : item.span === 'tall' ? ' gal-tall' : '';
  const attrs = [];
  if (item.w && item.w >= 732) {
    const base = item.src.replace(/\.webp$/, '');
    attrs.push(`src="${esc(base)}-732w.webp"`);
    attrs.push(`srcset="${esc(`${base}-366w.webp 366w, ${base}-540w.webp 540w, ${base}-732w.webp 732w, ${item.src} ${item.w}w`)}"`);
    attrs.push(`sizes="${esc(item.span === 'wide' ? '(max-width: 639px) 180px, 750px' : '(max-width: 639px) 180px, 366px')}"`);
  } else {
    attrs.push(`src="${esc(item.src)}"`);
  }
  attrs.push(`alt="${esc(item.caption || '')}"`);
  if (item.pos) attrs.push(`style="object-position:${esc(item.pos)}${item.fit ? `;object-fit:${esc(item.fit)}` : ''}"`);
  else if (item.fit) attrs.push(`style="object-fit:${esc(item.fit)}"`);
  attrs.push(`loading="${i < 3 ? 'eager' : 'lazy'}"`);
  attrs.push('decoding="async"');
  return `        <button type="button" class="gal-tile reveal${spanCls}" aria-label="查看大图：${esc(item.caption || item.src)}" data-i="${i}">
          <img ${attrs.join(' ')}>
          <span class="gal-cap"><b>${esc(item.caption || '')}</b><span>${esc(item.meta || '')}</span></span>
        </button>`;
}).join('\n');

let galleryHtml = read('gallery.html');
galleryHtml = inject(galleryHtml, '<!-- static:gallery:start -->', '<!-- static:gallery:end -->', galleryTiles, 'gallery grid');
galleryHtml = galleryHtml.replace(/(<b id="gallery-count")\s*>\s*0\s*(<\/b>)/, (_, a, b) => `${a}>${galleryData.length}${b}`);
write('gallery.html', galleryHtml);

console.log(`✓ 静态直出已更新：index(${latest.length}+${rest.length} 篇) · archive(${sorted.length} 篇) · gallery(${galleryData.length} 张)`);
