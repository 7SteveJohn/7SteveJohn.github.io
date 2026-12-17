/**
 * Sitemap 生成器（零外部依赖）
 * ----------------------------------------------------
 * 用法：node scripts/gen-rss.js（文件名沿用旧称，保持 build-articles / 文档命令不变）
 * 读取 js/articles.js 的 ARTICLES_DATA 与 js/site-config.js 的页面清单，生成 sitemap.xml。
 *
 * 2026-12-17：按用户要求，文章 RSS 订阅功能已下线（项目更新订阅只走 GitHub Releases atom），
 * 本脚本不再生成 rss.xml，只保留 sitemap.xml；文章规范 URL 仍指向独立静态分享页 p/<id>.html。
 */

const fs = require('fs');
const path = require('path');

require('../js/site-config.js');
const CFG = global.SITE_CONFIG;
const SITE_URL = CFG.url;

// articles.js 是浏览器脚本（挂 window.ARTICLES_DATA），这里模拟 window 环境后加载
global.window = {};
require('../js/articles.js');
// 与页面展示一致：统一按日期倒序
const articles = [...(global.window.ARTICLES_DATA || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

const postUrl = (id) => `${SITE_URL}/p/${encodeURIComponent(id)}.html`;

// ---------- sitemap.xml ----------
// 页面部分来自 js/site-config.js 的 pages（sitemap:true）；lastmod 统一用「站点最后更新」
// （= 最新文章日期）：静态页改动不便逐页记账，用同一个可复现的信号对爬虫更友好。
const latest = articles.reduce((max, a) => (a.date > max ? a.date : max), articles[0] ? articles[0].date : '');

const pageEntries = CFG.pages
  .filter((p) => p.sitemap)
  .map((p) => {
    const extra = (p.priority ? `\n    <priority>${p.priority}</priority>` : '')
      + (p.changefreq ? `\n    <changefreq>${p.changefreq}</changefreq>` : '');
    // 首页的规范地址是根路径（canonical 也是它），别写成 /index.html
    const loc = p.href === 'index.html' ? `${SITE_URL}/` : `${SITE_URL}/${p.href}`;
    return { loc, lastmod: latest, extra };
  });

const sitemapUrls = [
  ...pageEntries,
  ...articles.map((a) => ({ loc: postUrl(a.id), lastmod: a.date, extra: '' }))
]
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>${u.extra}
  </url>`
  )
  .join('\n');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`;

const root = path.join(__dirname, '..');
fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap);
console.log(`✓ sitemap.xml 已生成（${CFG.pages.filter((p) => p.sitemap).length} 个页面 + ${articles.length} 篇文章；文章 RSS 已下线，项目订阅见 GitHub Releases atom）`);
