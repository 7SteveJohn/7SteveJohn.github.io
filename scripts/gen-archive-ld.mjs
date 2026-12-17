#!/usr/bin/env node
/**
 * 归档页结构化数据生成器
 * ----------------------------------------------------
 * 从 js/articles-meta.js 读 ARTICLES_DATA，生成 CollectionPage + Blog 的
 * JSON-LD，注入 archive.html 的标记区（<!-- ARCHIVE_LD:BEGIN/END -->）。
 *
 * 文章增删后重跑本脚本即可（build-articles.mjs 不负责归档页）。
 * 用法：node scripts/gen-archive-ld.mjs [--check]
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const require = createRequire(import.meta.url);
require('../js/site-config.js');
const SITE = String((globalThis.SITE_CONFIG && globalThis.SITE_CONFIG.url) || 'https://7stevejohn.loc.cc').replace(/\/+$/, '');
const PAGE = `${SITE}/archive.html`;

// 读文章元数据（生成物，勿手改）
const metaSrc = fs.readFileSync(`${ROOT}js/articles-meta.js`, 'utf8');
const m = metaSrc.match(/window\.ARTICLES_DATA\s*=\s*(\[[\s\S]*\]);/);
if (!m) { console.error('FAIL: 解析不到 ARTICLES_DATA'); process.exit(1); }
const articles = JSON.parse(m[1]);

const blogPosts = articles.map((a) => ({
  '@type': 'BlogPosting',
  headline: a.title,
  url: `${SITE}/p/${a.id}.html`,
  datePublished: a.date,
  articleSection: a.category,
  ...(a.summary ? { description: a.summary } : {})
}));

const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Blog',
      '@id': `${PAGE}#blog`,
      name: '楠屿札记 · 手记归档',
      url: PAGE,
      inLanguage: 'zh-CN',
      description: '按时间顺序归档的全部开发手记：本地 AI 应用、桌面工具与踩坑记录。',
      author: { '@type': 'Person', name: 'SevenJohn', url: `${SITE}/` },
      blogPost: blogPosts
    },
    {
      '@type': 'CollectionPage',
      '@id': `${PAGE}#collection`,
      name: '归档 · 时间河',
      url: PAGE,
      inLanguage: 'zh-CN',
      isPartOf: { '@id': `${PAGE}#blog` },
      mainEntity: { '@id': `${PAGE}#blog` }
    }
  ]
};

const json = JSON.stringify(graph, null, 2)
  .split('\n')
  .map((l) => '  ' + l)
  .join('\n');
const block = `  <!-- ARCHIVE_LD:BEGIN（由 scripts/gen-archive-ld.mjs 生成，勿手改） -->\n`
  + `  <script type="application/ld+json">\n${json}\n  </script>\n`
  + `  <!-- ARCHIVE_LD:END -->`;

const htmlPath = `${ROOT}archive.html`;
const html = fs.readFileSync(htmlPath, 'utf8');
const re = /[ \t]*<!-- ARCHIVE_LD:BEGIN[\s\S]*?<!-- ARCHIVE_LD:END -->/;

if (process.argv.includes('--check')) {
  if (!re.test(html)) { console.log('ARCHIVE_LD 标记区不存在'); process.exit(1); }
  const cur = html.match(re)[0];
  console.log(cur.trim() === block.trim() ? '✓ archive.html 的 JSON-LD 与文章数据一致' : '✗ 不一致，需重跑 node scripts/gen-archive-ld.mjs');
  process.exit(cur.trim() === block.trim() ? 0 : 1);
}

let next;
if (re.test(html)) {
  next = html.replace(re, block);
} else {
  // 首次：插到 </head> 之前
  if (!html.includes('</head>')) { console.error('FAIL: 找不到 </head>'); process.exit(1); }
  next = html.replace('</head>', `${block}\n</head>`);
}
fs.writeFileSync(htmlPath, next);
console.log(`✓ archive.html 已写入 CollectionPage + Blog（含 ${blogPosts.length} 篇 BlogPosting）`);
