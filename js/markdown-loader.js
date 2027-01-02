/**
 * Markdown 渲染器兜底加载器（marked + purify 已内联进 core bundle，正常情况 ready() 直接为真）
 * ----------------------------------------------------
 * 为什么还留动态加载：防止 core bundle 半新半旧（SWR 缓存更新中）或内联段异常时读不了文章；
 * 只有 window.marked / DOMPurify 缺失时才按需补拉 vendor 文件。
 *
 * 用法：
 *   window.ensureMarkdown().then((ok) => { ... });
 *     ok === true  → window.marked / window.DOMPurify 都就绪
 *     ok === false → 加载失败：调用方回落到纯文本，绝不白屏；下次调用会重试
 *
 * 约定：
 *   · 多次调用共享同一个 Promise，不会重复插 <script>
 *   · 本文件进 core bundle（6 个页面都可用），首页与连载页是主要使用者
 *   · 静态站内路径固定：assets/vendor/marked.min.js、assets/vendor/purify.min.js
 */
(function () {
  'use strict';

  const ARTICLES_SRC = 'js/articles.js?v=20261229f';
  const COVERS_SRC = 'js/articles-covers.js?v=20261229f';
  const MD_BUNDLE = 'js/bundles/md.js?v=20261219a';   // marked + purify 懒加载包（首屏 core 不再内联）
  let pending = null;
  let articlesPending = null;
  let coversPending = null;
  const ready = () => !!(window.marked && window.DOMPurify);
  const articlesReady = () => window.__ARTICLES_FULL_LOADED === true
    || (Array.isArray(window.ARTICLES_DATA)
      && window.ARTICLES_DATA.some((a) => typeof a.content === 'string' && a.content.length > 0));

  function load(src, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      const s = document.createElement('script');
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (!ok && s.parentNode) s.parentNode.removeChild(s);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs || 4000);
      s.src = src;
      s.onload = () => { clearTimeout(timer); done(true); };
      s.onerror = () => { clearTimeout(timer); done(false); };
      document.head.appendChild(s);
    });
  }

  window.ensureMarkdown = function ensureMarkdown() {
    if (ready()) return Promise.resolve(true);
    if (pending) return pending;
    pending = (async () => {
      // 优先单个 md 包；失败再回退两个 vendor 文件（防包缺失/半新半旧）
      const bundleOk = await load(MD_BUNDLE, 12000);
      if (bundleOk && ready()) return true;
      const r = await Promise.all([
        window.marked ? Promise.resolve(true) : load('assets/vendor/marked.min.js', 12000),
        window.DOMPurify ? Promise.resolve(true) : load('assets/vendor/purify.min.js', 12000)
      ]);
      const ok = !!(r[0] && r[1] && ready());
      if (!ok) pending = null;    // 允许重试（断网恢复后再次打开文章）
      return ok;
    })();
    return pending;
  };

  window.ensureArticles = function ensureArticles() {
    if (articlesReady()) {
      window.__ARTICLES_FULL_LOADED = true;
      return Promise.resolve(true);
    }
    if (articlesPending) return articlesPending;
    articlesPending = load(ARTICLES_SRC, 30000).then((ok) => {
      const readyNow = !!(ok && articlesReady());
      if (readyNow) {
        window.__ARTICLES_FULL_LOADED = true;
      } else {
        articlesPending = null;   // 失败时清空单例，下次调用可重试
      }
      return readyNow;
    });
    return articlesPending;
  };

  window.resolveArticleCover = function resolveArticleCover(src) {
    if (!src) return '';
    return (window.ARTICLE_COVERS && window.ARTICLE_COVERS[src]) || src;
  };

  window.ensureArticleCovers = function ensureArticleCovers() {
    if (window.ARTICLE_COVERS) return Promise.resolve(true);
    if (coversPending) return coversPending;
    coversPending = load(COVERS_SRC, 15000).then((ok) => {
      const readyNow = !!(ok && window.ARTICLE_COVERS);
      if (!readyNow) coversPending = null;
      return readyNow;
    });
    return coversPending;
  };
})();
