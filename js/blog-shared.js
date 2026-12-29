/**
 * 文章区共享逻辑（浏览器与 Node 共用，零依赖）
 * ----------------------------------------------------
 * 浏览器：随 js/bundles/home.js 打包（排在 js/app.js 之前），读 window.BLOG_SHARED
 * Node  ：require('js/blog-shared.js') 后读 globalThis.BLOG_SHARED
 *         （scripts/build-articles.mjs、scripts/build-static-pages.mjs 共用）
 *
 * 收口范围（唯一真相源）：
 *   - getTitleOrder      提取中文/数字章节序号（如「一、」「1.」），供系列排序与翻页
 *   - sortSeriesArticles 按标题序号升序、同序按日期升序排列系列文章
 *   - BLOG_FILTERS       首页文章区一级分类筛选定义与动态/静态计数口径
 *   - aiSeriesCardHtml   AI 入门系列专题合集卡 HTML 模板
 */
(function (root) {
  'use strict';

  var CN_NUM_MAP = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTitleOrder(title) {
    if (!title) return Infinity;
    var mCn = String(title).match(/^([一二三四五六七八九十]+)[、.·\s]/);
    if (mCn) {
      var s = mCn[1];
      if (s.length === 1 && CN_NUM_MAP[s]) return CN_NUM_MAP[s];
      if (s.length === 2 && s[0] === '十' && CN_NUM_MAP[s[1]]) return 10 + CN_NUM_MAP[s[1]];
      if (s.length === 2 && CN_NUM_MAP[s[0]] && s[1] === '十') return CN_NUM_MAP[s[0]] * 10;
      if (s.length === 3 && CN_NUM_MAP[s[0]] && s[1] === '十' && CN_NUM_MAP[s[2]]) {
        return CN_NUM_MAP[s[0]] * 10 + CN_NUM_MAP[s[2]];
      }
    }
    var mNum = String(title).match(/^(\d+)[、.·\s]/);
    if (mNum) return parseInt(mNum[1], 10);
    return Infinity;
  }

  function sortSeriesArticles(list) {
    return (list || []).slice().sort(function (a, b) {
      var oa = getTitleOrder(a.title);
      var ob = getTitleOrder(b.title);
      if (oa !== ob) return oa - ob;
      return (a.date || '').localeCompare(b.date || '');
    });
  }

  var BLOG_FILTERS = [
    { id: 'all', label: '全部', match: function () { return true; } },
    { id: 'engineering', label: '工程与工具', match: function (a) { return !a.section && a.category !== '刷机'; } },
    { id: 'ai', label: 'AI 入门系列', match: function (a) { return a.section === 'ai'; } },
    { id: 'creation', label: '游戏创作', match: function (a) { return a.section === 'creation'; } },
    { id: 'flash', label: 'Android 刷机', match: function (a) { return a.category === '刷机'; } }
  ];

  function aiSeriesCardHtml(aiArts, opts) {
    var options = opts || {};
    var indent = typeof options.indent === 'string' ? options.indent : '    ';
    var ordered = sortSeriesArticles(aiArts);
    if (!ordered.length) return '';
    var first = ordered[0];
    var latestDate = ordered.reduce(function (m, a) {
      return a.date && a.date > m ? a.date : m;
    }, '');
    var rangeText = ordered.length === 7 ? '一 → 七' : '1 → ' + ordered.length;
    var listItems = ordered.map(function (a) {
      var href = 'p/' + encodeURIComponent(a.id) + '.html';
      return indent + '      <li><a href="' + escapeHtml(href) + '" data-open-article="' + escapeHtml(a.id) + '" class="ai-series-link">' + escapeHtml(a.title) + '</a><span class="ai-series-date font-mono">' + escapeHtml(a.date || '') + '</span></li>';
    }).join('\n');
    return [
      indent + '<div class="bento-card reveal ai-series-card p-6">',
      indent + '  <div class="ai-series-head">',
      indent + '    <span class="ai-series-badge font-mono">AI 入门系列</span>',
      indent + '    <span class="ai-series-meta font-mono">共 ' + ordered.length + ' 篇 · ' + rangeText + '正序连读' + (latestDate ? ' · ' + escapeHtml(latestDate) : '') + '</span>',
      indent + '  </div>',
      indent + '  <h3 class="text-base font-semibold text-[#1d1d1f] dark:text-white leading-snug mt-2">从零读懂大模型与智能体</h3>',
      indent + '  <p class="text-[#86868b] text-sm leading-relaxed mt-1.5">从 Token、训练对齐、学习路径到 Agent 边界与行业落地，按顺序连读更清晰。</p>',
      indent + '  <div class="ai-series-actions">',
      indent + '    <a href="p/' + escapeHtml(encodeURIComponent(first.id)) + '.html" data-open-article="' + escapeHtml(first.id) + '" class="ai-series-start text-xs font-medium whitespace-nowrap">从第一篇开始读 →</a>',
      indent + '  </div>',
      indent + '  <details class="ai-series-details">',
      indent + '    <summary class="ai-series-summary font-mono">展开 1→' + ordered.length + ' 正序目录</summary>',
      indent + '    <ol class="ai-series-list">',
      listItems,
      indent + '    </ol>',
      indent + '  </details>',
      indent + '</div>'
    ].join('\n');
  }

  root.BLOG_SHARED = {
    getTitleOrder: getTitleOrder,
    sortSeriesArticles: sortSeriesArticles,
    BLOG_FILTERS: BLOG_FILTERS,
    aiSeriesCardHtml: aiSeriesCardHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
