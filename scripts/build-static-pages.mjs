/**
 * 静态直出：把首页文章列表 / 归档时间河 / 收藏图集瓷砖预渲染进 HTML
 * ----------------------------------------------------
 * 目标：慢网或 JS 尚未执行时，页面先显示可读内容（无空白等待）；
 *      JS 到达后接管交互（首页列表重渲染为卡片按钮、归档画曲线、图集挂灯箱）。
 *
 * 用法：
 *   node scripts/build-static-pages.mjs          # 就地更新 index.html / archive.html / gallery.html
 *   node scripts/build-static-pages.mjs --check  # 只校验一致性，不写文件（过期则 exit 1）
 * 输入：js/articles-meta.js（文章元数据）、js/blog-shared.js（筛选/专题卡共享逻辑）、js/gallery.js
 * 输出：就地更新 index.html / archive.html / gallery.html 的 static:* 标记区间
 * 约定：build-articles.mjs 末尾会自动调用本脚本；单独改图集数据或共享模板后手动跑一次即可。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHECK_ONLY = process.argv.includes('--check');
const require = createRequire(import.meta.url);
require('../js/blog-shared.js');
const { BLOG_FILTERS, aiSeriesCardHtml } = globalThis.BLOG_SHARED;

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(ROOT, rel), text, 'utf8');
const normEol = (s) => String(s).replace(/\r\n/g, '\n');
const stale = [];
const commitOrCheck = (rel, current, next) => {
  if (CHECK_ONLY) {
    if (normEol(current) !== normEol(next)) stale.push(rel);
    return;
  }
  write(rel, next);
};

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

const aiAll = rest.filter((a) => a.section === 'ai');
let aiInserted = false;
const listBlocks = [];
for (const a of rest) {
  if (a.section === 'ai') {
    if (!aiInserted && aiAll.length) {
      listBlocks.push(aiSeriesCardHtml(aiAll, { indent: '        ' }));
      aiInserted = true;
    }
    continue;
  }
  listBlocks.push(cardHtml(a));
}
const listHtml = listBlocks.join('\n');

const origIndexHtml = read('index.html');
let indexHtml = origIndexHtml;
if (!latest.length) indexHtml = indexHtml.replace(/<div id="blog-latest"([^>]*?)>/, '<div id="blog-latest"$1 hidden>');
indexHtml = inject(indexHtml, '<!-- static:latest:start -->', '<!-- static:latest:end -->', latestHtml, 'index latest');
indexHtml = inject(indexHtml, '<!-- static:articles:start -->', '<!-- static:articles:end -->', listHtml, 'index articles');
const latestDate = sorted.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
const countText = `共 ${sorted.length} 篇${latestDate ? ` · 文章更新至 ${latestDate}` : ''}`;
indexHtml = indexHtml.replace(/(<p id="blog-count"[^>]*>)[\s\S]*?(<\/p>)/, (_, a, b) => `${a}${esc(countText)}${b}`);

// 同步 #blog-filter-bar 一级筛选胶囊的静态计数（直接复用 js/blog-shared.js 的 BLOG_FILTERS）
for (const f of BLOG_FILTERS) {
  const cnt = sorted.filter(f.match).length;
  const btnRe = new RegExp(`(<button\\b[^>]*data-blog-filter="${escRe(f.id)}"[^>]*>)([\\s\\S]*?)(<\\/button>)`);
  if (btnRe.test(indexHtml)) {
    indexHtml = indexHtml.replace(btnRe, (_, open, _old, close) => `${open}${esc(`${f.label} (${cnt})`)}${close}`);
  }
}

commitOrCheck('index.html', origIndexHtml, indexHtml);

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
const origArchiveHtml = read('archive.html');
let archiveHtml = origArchiveHtml;
archiveHtml = inject(archiveHtml, '<!-- static:archive:start -->', '<!-- static:archive:end -->', archiveHtmlItems, 'archive list');
archiveHtml = archiveHtml.replace(/(<b id="archive-count"[^>]*>)[^<]*(<\/b>)/, (_, a, b) => `${a}${sorted.length}${b}`);
commitOrCheck('archive.html', origArchiveHtml, archiveHtml);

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

const origGalleryHtml = read('gallery.html');
let galleryHtml = origGalleryHtml;
galleryHtml = inject(galleryHtml, '<!-- static:gallery:start -->', '<!-- static:gallery:end -->', galleryTiles, 'gallery grid');
galleryHtml = galleryHtml.replace(/(<b id="gallery-count")\s*>\s*0\s*(<\/b>)/, (_, a, b) => `${a}>${galleryData.length}${b}`);
commitOrCheck('gallery.html', origGalleryHtml, galleryHtml);

if (CHECK_ONLY) {
  if (stale.length) {
    console.error(`✗ 静态直出已过期（${stale.join('、')}），请运行：node scripts/build-static-pages.mjs`);
    process.exit(1);
  }
  console.log(`✓ 校验通过：index.html / archive.html / gallery.html 静态直出与数据源一致（${sorted.length} 篇文章，${galleryData.length} 张图集）`);
  process.exit(0);
}

console.log(`✓ 静态直出已更新：index(${latest.length}+${rest.length} 篇) · archive(${sorted.length} 篇) · gallery(${galleryData.length} 张)`);
