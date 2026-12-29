/**
 * 个人网站核心交互脚本 (app.js)
 * 极简、干脆、快速，无多余性能开销
 */

/* 代码高亮按需加载：highlight.min.js 119KB + 主题 CSS，只有正文里真有代码块时才值得拉。
   首屏不带（2026-09-30 性能体检：手机 4G 首屏因此少 120KB）。加载完自动回来补高亮。 */
function ensureHighlight(root) {
  const run = (scope) => scope.querySelectorAll('pre code').forEach((el) => window.hljs.highlightElement(el));
  if (window.hljs) { run(root); return; }
  if (!root || !root.querySelector('pre code')) return;   // 这份内容没有代码块，不加载
  if (ensureHighlight.loading) return;
  ensureHighlight.loading = true;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'assets/vendor/github-dark.min.css';
  document.head.appendChild(css);
  const js = document.createElement('script');
  js.src = 'assets/vendor/highlight.min.js';
  js.onload = () => {
    ensureHighlight.loading = false;
    // 补高亮：打开中的弹窗正文此时已经渲染过，直接全量补一遍（隐藏的弹窗无成本）
    document.querySelectorAll('.markdown-body').forEach(run);
  };
  js.onerror = () => { ensureHighlight.loading = false; };
  document.head.appendChild(js);
}

/* ============================================================
   0.5 交互增强按需加载（UX-4）
   搜索 / 视频门控 / 音乐从首屏 home 包拆到 extras.js：
   首屏只保导航、文章列表、卷宗入口可用；滚动、点击前先按需拉 extras，
   空闲时再预载（省流量/2G 跳过），首次点击/快捷键不落空。
   ============================================================ */
const EXTRAS_SRC = 'js/bundles/extras.js?v=20261226b';
let extrasPromise = null;
let extrasReady = false;
let extrasClickPending = false;
let extrasKeyPending = false;
function loadExtras() {
  if (extrasPromise) return extrasPromise;
  extrasPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = EXTRAS_SRC;
    s.async = true;
    s.onload = () => { extrasReady = true; resolve(true); };
    s.onerror = () => { extrasPromise = null; resolve(false); };
    document.head.appendChild(s);
  });
  return extrasPromise;
}
function initExtrasLoader() {
  const ensure = () => (extrasReady ? Promise.resolve(true) : loadExtras());
  // 目标入口未就绪：拦下这次点击，extras 加载完重放一次（避免首次点击无反应）
  document.addEventListener('click', (e) => {
    if (extrasReady || extrasClickPending) return;
    const el = e.target.closest && e.target.closest('#search-open, #music-fab, #cosmos-enter');
    if (!el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    extrasClickPending = true;
    ensure().then((ok) => {
      extrasClickPending = false;
      if (ok) el.click();
    });
  }, true);
  // 搜索快捷键：Ctrl/⌘+K 或 "/"（输入框内不拦）→ 先拉 extras 再重放按键
  document.addEventListener('keydown', (e) => {
    if (extrasReady || extrasKeyPending) return;
    const k = String(e.key || '').toLowerCase();
    const isSearchKey = ((e.metaKey || e.ctrlKey) && (k === 'k' || e.code === 'KeyK'))
      || (e.key === '/' && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA)$/.test((document.activeElement && document.activeElement.tagName) || ''));
    if (!isSearchKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    extrasKeyPending = true;
    ensure().then((ok) => {
      extrasKeyPending = false;
      if (!ok) return;
      document.dispatchEvent(new KeyboardEvent('keydown', {
        key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, bubbles: true, cancelable: true
      }));
    });
  }, true);
  // 开始滚动 / 摸到产品区：提前拉起 video-gate + player，到卡前已就绪
  const trigger = () => { ensure(); };
  window.addEventListener('wheel', trigger, { once: true, passive: true });
  window.addEventListener('touchmove', trigger, { once: true, passive: true });
  const onScrollExtras = () => {
    if (window.scrollY > 40) {
      window.removeEventListener('scroll', onScrollExtras);
      trigger();
    }
  };
  window.addEventListener('scroll', onScrollExtras, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('#products')) trigger();
  }, { once: true, capture: true, passive: true });
  // 无交互时延后至 window.load 后的空闲片加载，避免与首屏渲染和交互争抢主线程与带宽
  const scheduleIdleExtras = () => {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => ensure(), { timeout: 1200 });
    } else {
      setTimeout(ensure, 400);
    }
  };
  if (document.readyState === 'complete') scheduleIdleExtras();
  else window.addEventListener('load', scheduleIdleExtras, { once: true });
}

function initSite() {
  // 1. 初始化主题（暗色/亮色）
  initTheme();

  // 2. 将 projects.js 中的下载/仓库链接水合到产品卡片（单一数据源）
  hydrateProductLinks();
  initProjectDetailsWarm();

  // 3. 渲染四个文字模块：技术手记 / 创作（小说·游戏创作）/ 随笔 / AI 学习（无内容自动隐藏）
  initArticles();

  // 3.5 技术手记区：札签卷宗 ⇄ 文章列表视图切换（cards.js 懒加载，sj.blogView 记忆）
  initBlogCards();

  // 4. 初始化移动端抽屉菜单与滚动状态导航
  initNavigation();
  initNavScrollState();
  // 2026-10-17：滚轮阻尼滚动已撤（见 smoothScrollTo 处注释），滚动交回浏览器原生
  initSmoothAnchors();
  initHashLanding();
  initScrollSpy();
  initPageNext();
  initProjectSnap();   // 产品区滚动吸附（snap-products 只在这一段挂）

 // 5. 滚动浮现编排（ section reveal，含错峰）
  observeReveals();

  // 6. 页脚版权年份自动更新
  initFooterYear();
  initShortcutHint();

  // 7. 阅读进度条监听（弹窗内滚动）
  initArticleProgress();

  // 8. 首屏交互：时段问候 / 作品索引 / 最近更新 / 液态玻璃光泽
  initHeroGreeting();
  initHeroIndex();
  initHeroUpdated();
  initGlassSpec();
  initExtrasLoader();

  // 7. 支持 ?post=文章id 深链（静态回退/旧链接兼容）：打开后地址栏规范成 /p/<id>.html；
  //    站内来源（如归档页）关闭弹窗时直接回退，回到来源页而不是停在首页
  const postId = new URLSearchParams(location.search).get('post');
  if (postId) {
    window.openArticleModal(postId, true);
    const modal = document.getElementById('article-modal');
    const opened = modal && !modal.classList.contains('hidden');
    if (opened && (window.ARTICLES_DATA || []).some((a) => a.id === postId)) {
      history.replaceState(null, '', `/p/${encodeURIComponent(postId)}.html`);
      try {
        const ref = document.referrer ? new URL(document.referrer) : null;
        if (ref && ref.origin === location.origin) modal._returnViaHistory = true;
      } catch (_) {}
    }
  }

  // 8. 渲染图标
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // 9. Service Worker 离线缓存（仅安全上下文且非 file:// 环境生效），延后至 load 后 1500ms 避免争抢首屏连接
  const scheduleAfterLoad = (delay, fn) => {
    const start = () => setTimeout(fn, delay);
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  };
  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
    scheduleAfterLoad(1500, () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // 空闲预热 Markdown 渲染器与全文库（省流量或 2G 网络跳过，点击文章/打开搜索时仍按需拉取）
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const lowBandwidth = Boolean(conn && (conn.saveData || /(^|-)2g$/i.test(conn.effectiveType || '')));
  if (!lowBandwidth) {
    scheduleAfterLoad(2500, () => {
      const warmData = () => {
        if (typeof window.ensureMarkdown === 'function') window.ensureMarkdown();
        if (typeof window.ensureArticles === 'function') window.ensureArticles();
      };
      if ('requestIdleCallback' in window) requestIdleCallback(warmData, { timeout: 2500 });
      else warmData();
    });
  }
}

// 首屏优先：脚本在首帧绘制后才注入（index.html 异步加载器），此时 DOMContentLoaded 可能已经过去，
// 因此 readyState 非 loading 时直接启动；用微任务等整包（含本文件后部的 const 与后续模块）求值完毕再跑
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSite, { once: true });
else if (typeof queueMicrotask === 'function') queueMicrotask(initSite);
else setTimeout(initSite, 0);

/* ============================================================
   1. 主题管理 (Dark / Light Mode)
   ============================================================ */
function initTheme() {
  const themeToggleBtn = document.getElementById('theme-toggle');
  const mobileThemeToggleBtn = document.getElementById('mobile-theme-toggle');
  
  // 默认晨曦明亮科技风（通透开阔、告别压抑沉闷）：白昼晨曦底色与高质感光影
  try {
    if (localStorage.getItem('sj.theme-v6') !== 'daylight-v1') {
      localStorage.removeItem('sj.theme');
      localStorage.setItem('sj.theme-v6', 'daylight-v1');
    }
  } catch (_) {}

  const syncColorScheme = (isDark) => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = isDark ? 'dark' : 'light';
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = isDark ? '#060911' : '#f8fafc';
  };

  let savedTheme = null;
  try { savedTheme = localStorage.getItem('sj.theme'); } catch (_) {}
  const initDark = savedTheme === 'dark';
  document.documentElement.classList.toggle('dark', initDark);
  syncColorScheme(initDark);

  window.addEventListener('storage', (ev) => {
    if (ev.key === 'sj.theme') {
      const nextDark = ev.newValue === 'dark';
      document.documentElement.classList.toggle('dark', nextDark);
      syncColorScheme(nextDark);
    }
  });

  let vtBusy = false;
  function toggle(e) {
    const applyNow = () => {
      const isDark = document.documentElement.classList.toggle('dark');
      syncColorScheme(isDark);
      try { localStorage.setItem('sj.theme', isDark ? 'dark' : 'light'); } catch (_) {}   // 全站访客本地键统一 sj. 前缀
    };

    // 明暗切换：从点击位置圆形扩散开新主题（View Transitions，减少动效或过渡进行中时直接切换）
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduce && !vtBusy) {
      vtBusy = true;
      const rect = (e && e.currentTarget ? e.currentTarget : themeToggleBtn).getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      const vt = document.startViewTransition(applyNow);
      vt.ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 480, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      vt.finished.finally(() => { vtBusy = false; });
    } else {
      applyNow();
    }
    if (window.lucide) window.lucide.createIcons();
  }

  if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggle);
  if (mobileThemeToggleBtn) mobileThemeToggleBtn.addEventListener('click', toggle);
}

/* ============================================================
   2. 项目作品集模块 (Projects)
   ============================================================ */
/* 将 projects.js 数据水合到首页产品卡片（下载/仓库/Releases 链接与提取码单一数据源） */
/* 项目「角色 / 技术难点」两行：数据只写在 projects.js，卡片与详情弹窗共用同一份 */
// 卡片上的「技术难点」只保留首句钩子：第一句说的正是"难在哪"，后面的解法细节
// 属于「了解更多」弹窗（2026-09-30 用户反馈：卡片上难点文字太多，一张卡被长文压垮）
function challengeHook(challenge) {
  const text = String(challenge || '');
  const m = text.match(/^[\s\S]*?[。！？]/);
  let hook = m ? m[0] : text;
  if (hook.length > 64) hook = hook.slice(0, 63).replace(/[，、；：,;]$/, '') + '……';
  return hook;
}

// hookOnly：卡片传 true（首句钩子），弹窗不传（全文）
function buildProjectFacts(project, hookOnly) {
  return [
    ['角色', project.role],
    ['技术难点', hookOnly ? challengeHook(project.challenge) : project.challenge]
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => `
      <div class="pf-row">
        <span class="pf-k">${escapeHtml(key)}</span>
        <span class="pf-v">${escapeHtml(value)}</span>
      </div>`)
    .join('');
}

// 更新公告：精炼胶囊指示条，嵌入产品卡左栏（完整版在详情弹窗）
function buildAnnouncement(project) {
  const a = project.announcement;
  if (!a || !Array.isArray(a.items) || !a.items.length) return '';
  const ver = a.version ? `<span class="announce-ver font-mono">${escapeHtml(a.version)}</span>` : '';
  const summaryText = escapeHtml(a.summary || a.items.join(' / '));
  const line = [ver, summaryText].filter(Boolean).join(' · ');
  const more = Array.isArray(project.changelog) && project.changelog.length
    ? `<button class="announce-more cursor-pointer" data-open-project="${escapeHtml(project.id)}" data-open-changelog>全部 ${project.changelog.length} 个版本 →</button>`
    : '';
  return `
    <div class="announce-card" aria-hidden="true">
      <div class="announce-top"><span class="announce-label">更新公告</span>${ver}</div>
      <ul class="announce-items">${a.items.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
      ${a.date ? `<div class="announce-date">${escapeHtml(a.date)}</div>` : ''}
    </div>
    <div class="announce-line" role="note" aria-label="最新版本公告">
      <span class="announce-dot" aria-hidden="true"></span>
      <span class="announce-line-text">${line}</span>
      ${more}
    </div>`;
}

// 更新记录（全部版本）：来自 projects.js 的 changelog，弹窗里折叠展示
function buildChangelog(project) {
  const list = Array.isArray(project.changelog) ? project.changelog : [];
  if (!list.length) return '';
  // 每版一个折叠块，默认只展开最新一版（否则 15 个版本会堆成一屏文字墙）
  const items = list.map((e, i) => `
    <details class="cl-item"${i === 0 ? ' open' : ''}>
      <summary class="cl-head"><span class="cl-v">${escapeHtml(e.v || '')}</span><span class="cl-date">${escapeHtml(e.date || '')}</span></summary>
      ${Array.isArray(e.items) && e.items.length ? `<ul class="cl-list">${e.items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : ''}
    </details>`).join('');
  return `
    <details class="changelog">
      <summary><span>更新记录</span><span class="cl-count">${list.length} 个版本</span></summary>
      <div class="cl-body">${items}</div>
    </details>`;
}

function hydrateProductLinks() {
  document.querySelectorAll('article[data-project-id]').forEach(card => {
    const project = (window.PROJECTS_DATA || []).find(p => p.id === card.dataset.projectId);
    if (!project) return;

    // 首屏作品索引的版本号：静态 HTML 只作无 JS 兜底，这里按数据源对齐，升版不用再手改
    const hiVer = document.querySelector(`[data-hi="${project.id}"] .hi-ver`);
    if (hiVer && project.version) hiVer.textContent = project.version;

    // 卡片上的两行署名信息（容器在 index.html 里是空壳，没数据就保持隐藏）
    const facts = card.querySelector('[data-facts]');
    const factsHtml = buildProjectFacts(project, true);
    if (facts && factsHtml) {
      facts.innerHTML = factsHtml;
      facts.hidden = false;
    }

    const linkMap = {
      download: project.downloadUrl,
      releases: project.demoUrl,
      github: project.githubUrl
    };
    Object.entries(linkMap).forEach(([role, url]) => {
      const anchor = card.querySelector(`[data-link="${role}"]`);
      if (anchor && url) anchor.href = url;
    });

    const downloadAnchor = card.querySelector('[data-link="download"]');
    if (downloadAnchor && project.downloadPwd) {
      downloadAnchor.dataset.copyPwd = project.downloadPwd;
    }

    const pwd = card.querySelector('[data-pwd]');
    if (pwd) pwd.textContent = project.downloadPwd ? ` (提取码: ${project.downloadPwd})` : '';

    // 更新公告（数据驱动：只给写了 announcement 的项目渲染，插在卡片内 h3 标题下方）
    const existingAside = card.querySelector('.card-announce');
    if (existingAside) existingAside.remove();
    const announceHtml = buildAnnouncement(project);
    if (announceHtml) {
      const aside = document.createElement('aside');
      aside.className = 'card-announce';
      aside.setAttribute('aria-label', '更新公告');
      aside.innerHTML = announceHtml;
      const titleEl = card.querySelector('h3');
      if (titleEl) {
        titleEl.insertAdjacentElement('afterend', aside);
      } else {
        const bodyCol = card.querySelector('.p-8, .p-6, div:not(.window-header)');
        if (bodyCol) bodyCol.appendChild(aside);
        else card.appendChild(aside);
      }
      card.classList.add('has-announce');
    }
  });
}

// 弹窗遮挡保护：打开文章或项目详情弹窗时暂停一切在播/起播中的介绍视频，避免后台继续发声
function pauseActiveProductVideos() {
  document.querySelectorAll('#products video').forEach((v) => {
    const wasOpening = v.dataset.opening === '1';
    if (!v.paused || wasOpening) {
      delete v.dataset.opening;
      if (!v.paused) {
        try { v.pause(); } catch (_) {}
      }
      try {
        window.dispatchEvent(new CustomEvent(wasOpening ? 'sj-video-abort' : 'sj-video-force-stop', { detail: { video: v } }));
      } catch (_) {}
    }
  });
}

/* 项目详情正文拆分（2026-12-19）：首屏 projects.js 只留卡片元数据，正文在悬停/进产品区/打开弹窗时懒加载 */
let projectDetailsPromise = null;
function projectDetailsOf(id) {
  return (window.PROJECT_DETAILS && typeof window.PROJECT_DETAILS[id] === 'string')
    ? window.PROJECT_DETAILS[id]
    : null;
}
function ensureProjectDetails() {
  if (window.PROJECT_DETAILS) return Promise.resolve(true);
  if (projectDetailsPromise) return projectDetailsPromise;
  projectDetailsPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'js/project-details.js?v=20261219a';
    s.async = true;
    s.onload = () => resolve(!!window.PROJECT_DETAILS);
    s.onerror = () => { projectDetailsPromise = null; resolve(false); };
    document.head.appendChild(s);
  });
  return projectDetailsPromise;
}
window.ensureProjectDetails = ensureProjectDetails;

function initProjectDetailsWarm() {
  const trigger = () => { ensureProjectDetails(); };
  document.querySelectorAll('#products article[data-project-id]').forEach((card) => {
    ['pointerenter', 'touchstart', 'focusin'].forEach((ev) => {
      card.addEventListener(ev, trigger, { once: true, passive: true });
    });
  });
  const products = document.getElementById('products');
  if (products && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) { io.disconnect(); trigger(); }
    }, { rootMargin: '0px 0px -25% 0px' });   // 滚到约四分之三屏（接近产品区）再预热，不在首屏白拉
    io.observe(products);
  }
}

// 打开项目详情弹窗
window.openProjectModal = function(id, opts = {}) {
  const project = (window.PROJECTS_DATA || []).find(p => p.id === id);
  if (!project) {
    // 新增项目后，旧版 SW 可能缓存了不含该项目的 projects.js，导致点击静默无反应。
    // 带唯一参数补拉一次数据文件再打开，避免用户看到「点不开」。
    if (!window.__projectsRetry) {
      window.__projectsRetry = true;
      const s = document.createElement('script');
      s.src = 'js/projects.js?retry=' + Date.now();
      s.onload = () => { window.__projectsRetry = false; window.openProjectModal(id, opts); };
      s.onerror = () => { window.__projectsRetry = false; };
      document.head.appendChild(s);
    }
    return;
  }

  pauseActiveProductVideos();

  const modal = document.getElementById('project-modal');
  const modalContent = document.getElementById('project-modal-content');
  if (!modal || !modalContent) return;
  if (modal._closeTimer) { clearTimeout(modal._closeTimer); modal._closeTimer = null; }
  const wasOpen = !modal.classList.contains('hidden') && !modal.classList.contains('is-closing');
  modal.classList.remove('is-closing');
  if (!wasOpen) {
    const ae = document.activeElement;
    modal._lastFocus = (ae && ae !== document.body && typeof ae.focus === 'function') ? ae : null;
    modal._focusTargetId = project.id;
  }

  const wantChangelog = Boolean(opts && opts.openChangelog) || modalContent.dataset.openChangelog === '1';
  if (wantChangelog) modalContent.dataset.openChangelog = '1';

  const barTitle = document.getElementById('project-bar-title');
  if (barTitle) barTitle.textContent = project.title || '';
  const barCategory = document.getElementById('project-bar-category');
  if (barCategory) barCategory.textContent = project.categoryName || project.category || '项目详情';

  // 正文数据（project-details.js）与 Markdown 渲染器均按需加载：先出骨架，就绪后补写
  let details = projectDetailsOf(project.id);
  if (details === null && typeof project.details === 'string') details = project.details;   // 兼容旧缓存对象
  const detailsPending = details === null;
  if (detailsPending) ensureProjectDetails();
  const needMd = !(window.marked && window.DOMPurify);
  const detailsHtml = detailsPending
    ? '<p class="md-pending">正在展开详情…</p>'
    : details
      ? (needMd
        ? '<p class="md-pending">正在准备阅读器…</p>'
        : sanitizeMarkdownHtml(window.marked.parse(details)))
      : `<p class="text-[#86868b]">暂无更多详细说明。</p>`;

  const factsHtml = buildProjectFacts(project);

  modalContent.innerHTML = `
    <div class="p-6 sm:p-8 space-y-6">
      <!-- 头部 -->
      <div class="space-y-2 border-b border-black/10 dark:border-white/10 pb-5">
        ${project.archived ? `
        <div class="flex items-center gap-2">
          <span class="archived-badge">历史项目</span>
        </div>` : ''}
        <h2 class="text-2xl font-semibold text-[#1d1d1f] dark:text-white tracking-tight">${escapeHtml(project.title)}</h2>
        <p class="text-[#86868b] text-sm sm:text-base leading-relaxed">${escapeHtml(project.description)}</p>
      </div>

      <!-- 标签 -->
      <div class="flex flex-wrap gap-1.5">
        ${(project.tags || []).map(tag => `
          <span class="text-xs px-2.5 py-1 rounded-md bg-black/5 dark:bg-white/10 text-[#86868b] dark:text-slate-300 font-mono">
            ${escapeHtml(tag)}
          </span>
        `).join('')}
      </div>

      ${factsHtml ? `
      <!-- 角色 / 技术难点与解法 -->
      <div class="project-facts">${factsHtml}</div>
      ` : ''}

      ${(project.version || project.updated || project.requires || project.sha256) ? `
      <!-- 版本 / 运行环境 / 校验：纯净轻量呈现，无多余边框与脏底色 -->
      <div class="space-y-1.5 text-xs pt-1">
        ${project.version ? `<div class="flex items-center gap-2 text-[#86868b]"><span class="shrink-0">当前版本</span><span class="font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">${escapeHtml(project.version)}${project.updated ? ' · ' + escapeHtml(project.updated) : ''}</span></div>` : ''}
        ${project.requires ? `<div class="flex items-center gap-2 text-[#86868b]"><span class="shrink-0">运行环境</span><span class="text-[#1d1d1f] dark:text-[#f5f5f7]">${escapeHtml(project.requires)}</span></div>` : ''}
        ${project.sha256 ? `<div class="flex items-center gap-2 text-[#86868b]"><span class="shrink-0">SHA256</span><span class="font-mono text-[#1d1d1f] dark:text-[#f5f5f7] break-all">${escapeHtml(project.sha256)}</span></div>` : ''}
      </div>
      ` : ''}
      ${buildChangelog(project)}

      ${(project.image && details !== null && !details.includes('<img')) ? `
      <!-- 项目封面横幅（回退保障） -->
      <div class="w-full rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 aspect-[16/9] max-h-72">
        <img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.title)}" class="w-full h-full object-cover">
      </div>` : ''}

      <!-- Markdown 正文内容 -->
      <div class="markdown-body text-[#1d1d1f] dark:text-[#f5f5f7]">
        ${detailsHtml}
      </div>

      <!-- 操作链接栏 -->
      <div class="pt-6 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-3 items-center justify-end">
        ${project.downloadUrl ? `
          <a href="${escapeHtml(project.downloadUrl)}" target="_blank" rel="noopener noreferrer"
             ${project.downloadPwd ? `data-copy-pwd="${escapeHtml(project.downloadPwd)}"` : ''}
             class="btn-primary px-5 py-2 text-xs flex items-center gap-1.5">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>网盘下载${project.downloadPwd ? ' (提取码: ' + escapeHtml(project.downloadPwd) + ')' : ''}</span>
          </a>
        ` : ''}
        ${project.githubUrl && project.githubUrl !== '#' ? `
          <a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer"
             class="btn-secondary px-4 py-2 text-xs bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[#1d1d1f] dark:text-white flex items-center gap-1.5 border border-black/10 dark:border-white/10">
            <svg viewBox="0 0 24 24" fill="currentColor" class="w-3.5 h-3.5" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
            <span>GitHub 源码</span>
          </a>
        ` : ''}
        ${project.demoUrl && project.demoUrl !== '#' ? `
          <a href="${escapeHtml(project.demoUrl)}" target="_blank" rel="noopener noreferrer"
             class="btn-secondary px-4 py-2 text-xs bg-slate-100 dark:bg-white/10 text-[#1d1d1f] dark:text-white flex items-center gap-1.5 border border-black/10 dark:border-white/10">
            <span>GitHub Releases</span>
            <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
          </a>
        ` : ''}
      </div>
    </div>
  `;

  modalContent._projectToken = project.id;   // 供延时补写正文时校验（防止串篇；别用 data-*，会撞上点击委托的选择器）
  modalContent.classList.remove('modal-content-in');
  void modalContent.offsetWidth;
  modalContent.classList.add('modal-content-in');

  addCopyButtons(modalContent);
  ensureHighlight(modalContent);
  const projHlQuery = opts && typeof opts.highlightQuery === 'string' ? opts.highlightQuery.trim() : '';
  if (!needMd) applyModalSearchHighlight(modal, modalContent, projHlQuery);

  const focusChangelog = () => {
    if (modalContent.dataset.openChangelog !== '1') return;
    delete modalContent.dataset.openChangelog;
    const box = modalContent.querySelector('.changelog');
    if (box) {
      box.open = true;
      requestAnimationFrame(() => {
        setTimeout(() => {
          box.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }, 30);
      });
    }
  };

  // 详情数据尚在加载：到达后若仍未切走/关闭，用现成详情原地重绘弹窗（保持已打开状态）
  if (detailsPending) {
    const token = project.id;
    if (typeof window.ensureMarkdown === 'function') window.ensureMarkdown();   // 并行预热渲染器
    ensureProjectDetails().then((ok) => {
      if (modalContent._projectToken !== token || modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
      const loaded = projectDetailsOf(project.id);
      if (ok && loaded !== null) {
        openProjectModal(project.id, opts);
      } else {
        const body = modalContent.querySelector('.markdown-body');
        if (body) body.innerHTML = '<p>详情暂时没加载出来，请稍后重试。</p>';
      }
    });
  }

  // 渲染器就绪后补写正文（期间又点了别的项目或已关闭弹窗就放弃，避免覆盖错内容/泄漏高亮）
  if (needMd && details !== null) {
    const token = project.id;
    window.ensureMarkdown().then((ok) => {
      if (modalContent._projectToken !== token || modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
      const body = modalContent.querySelector('.markdown-body');
      if (!body) return;
      body.innerHTML = ok
        ? sanitizeMarkdownHtml(window.marked.parse(details))
        : markdownPlainFallback(details);
      addCopyButtons(modalContent);
      ensureHighlight(modalContent);
      if (projHlQuery) applyModalSearchHighlight(modal, modalContent, projHlQuery);
      if (window.lucide) window.lucide.createIcons();
      if (!wantChangelog) {
        modal.scrollTop = 0;
        modalContent.scrollTop = 0;
      }
      // 从公告「全部 N 个版本」进来：正文补写完后展开更新记录并滚到它
      focusChangelog();
    });
  }

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  if (wantChangelog) {
    if (!detailsPending && (!needMd || !details)) focusChangelog();
  } else {
    modal.scrollTop = 0;
    modalContent.scrollTop = 0;
    requestAnimationFrame(() => {
      modal.scrollTop = 0;
      modalContent.scrollTop = 0;
    });
  }
  if (window.lucide) window.lucide.createIcons();
  modal.querySelector('button[aria-label="关闭"]')?.focus({ preventScroll: true });
};

window.closeProjectModal = function() {
  clearModalSearchHighlight(document.getElementById('project-modal'));
  // 关闭时必须停掉弹窗内所有视频，否则声音会在背后继续
  document.querySelectorAll('#project-modal video').forEach(v => { try { v.pause(); } catch (e) {} });
  const modal = document.getElementById('project-modal');
  const modalContent = document.getElementById('project-modal-content');
  if (modal) modal.scrollTop = 0;
  if (modalContent) {
    modalContent._projectToken = null;
    modalContent.scrollTop = 0;
  }
  animateModalClose(modal);
};

/* ============================================================
   3. 文字内容模块：技术手记 / 创作 / 随笔 / AI 学习
      （共用 ARTICLES_DATA，按 section 字段路由，空模块自动隐藏）
   ============================================================ */

// 全部内容统一按日期倒序——新增条目无论插在数组哪个位置，最新的永远排最前
function getSortedArticles() {
  return (window.ARTICLES_DATA || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

// 阅读时长兜底估算：中文按 400 字/分钟，英文按 200 词/分钟
function estimateReadTime(text) {
  const plain = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`\-\[\]()!]/g, '');
  const cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (plain.match(/[A-Za-z0-9]+/g) || []).length;
  return `${Math.max(1, Math.round(cjk / 400 + latin / 200))} 分钟`;
}

function getReadTime(article) {
  return article.readTime || estimateReadTime(article.content);
}

// 相关阅读：标签重合度加权，同模块优先，最多 3 篇
function getRelatedArticles(article) {
  const tagSet = new Set(article.tags || []);
  return getSortedArticles()
    .filter((a) => a.id !== article.id)
    .map((a) => ({
      a,
      score:
        (a.section === article.section ? 2 : 0) +
        (a.tags || []).reduce((n, t) => n + (tagSet.has(t) ? 1 : 0), 0) * 3
    }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map((x) => x.a);
}

// 长文自动目录：≥3 个 h2/h3 时生成可折叠 TOC（点击在弹窗内平滑跳转）
function buildArticleToc(modalContent) {
  const body = modalContent.querySelector('.markdown-body');
  if (!body) return;
  const headings = body.querySelectorAll('h2, h3');
  if (headings.length < 3) return;

  headings.forEach((h, i) => { h.id = `article-heading-${i}`; });
  const box = document.createElement('details');
  box.className = 'toc-box';
  box.innerHTML = `
    <summary>目录</summary>
    <nav class="mt-2 space-y-0.5">
      ${[...headings].map((h, i) => `
        <a href="#article-heading-${i}" data-toc-id="article-heading-${i}"
           class="toc-link ${h.tagName === 'H3' ? 'pl-5' : ''}">${escapeHtml(h.textContent)}</a>
      `).join('')}
    </nav>
  `;
  box.addEventListener('click', (e) => {
    const link = e.target.closest('[data-toc-id]');
    if (!link) return;
    e.preventDefault();
    const heading = modalContent.querySelector(`#${CSS.escape(link.dataset.tocId)}`);
    if (!heading) return;
    const top = heading.getBoundingClientRect().top - modalContent.getBoundingClientRect().top + modalContent.scrollTop - 16;
    modalContent.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  // 条目不多时默认展开，超长目录（如长篇小说章节）保持折叠
  if (headings.length <= 8) box.open = true;
  body.parentNode.insertBefore(box, body);
}

// 目录高亮当前章节（2026-10-17 加）：滚动容器内取「距顶部最近的标题」，
// 给对应目录项加 .is-current。用滚动容器自算而不是 IntersectionObserver —— 容器是
// #article-modal-content（不是文档），观察器在嵌套滚动容器里要反复换算 root，反而更绕，
// 而这里是「同一时刻只有一个当前章节」的场景，一行比较就够了。
function initTocSpy(modalContent) {
  if (modalContent._tocSpyAbort) {
    modalContent._tocSpyAbort.abort();
    modalContent._tocSpyAbort = null;
  }
  const box = modalContent.querySelector('.toc-box');
  if (!box) return;
  const links = [...box.querySelectorAll('.toc-link[data-toc-id]')];
  if (!links.length) return;

  const heads = links.map((a) => ({ a, el: modalContent.querySelector('#' + CSS.escape(a.dataset.tocId)) }));
  let raf = 0;
  let currentId = '';

  const paint = () => {
    raf = 0;
    const line = modalContent.getBoundingClientRect().top + 32;   // 容器顶部往下 32px 作为判读线
    let cur = heads[0].a.dataset.tocId;
    for (const h of heads) {
      if (h.el && h.el.getBoundingClientRect().top <= line) cur = h.a.dataset.tocId;
    }
    if (cur === currentId) return;
    currentId = cur;
    links.forEach((a) => {
      const on = a.dataset.tocId === cur;
      a.classList.toggle('is-current', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };

  const modal = document.getElementById('article-modal');
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  if (ac) modalContent._tocSpyAbort = ac;
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(paint);
  };
  const listenerOpts = ac ? { passive: true, signal: ac.signal } : { passive: true };
  modalContent.addEventListener('scroll', onScroll, listenerOpts);
  if (modal) {
    modal.addEventListener('scroll', onScroll, listenerOpts);
  }
  paint();
  // 弹窗还在入场动画（transform 未归位）时首算会误判成最后一节，动画落定后再对一次
  const settleTimer = setTimeout(paint, 400);
  if (ac) {
    ac.signal.addEventListener('abort', () => {
      clearTimeout(settleTimer);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { once: true });
  }
}

// 文章结构化数据（Google 会执行 JS，可吃到每篇的富摘要）
function injectArticleJsonLd(article) {
  let el = document.getElementById('json-ld-article');
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'json-ld-article';
    document.head.appendChild(el);
  }
  const siteBase = (window.SITE_CONFIG && window.SITE_CONFIG.url || 'https://7stevejohn.loc.cc').replace(/\/+$/, '');
  el.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    datePublished: article.date,
    dateModified: article.date,
    articleSection: article.category || '技术手记',
    keywords: (article.tags || []).join(', '),
    inLanguage: 'zh-CN',
    author: { '@type': 'Person', name: 'SevenJohn', url: `${siteBase}/` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteBase}/p/${encodeURIComponent(article.id)}.html` }
  });
}

let activeArticle = null;
const BASE_DOCUMENT_TITLE = document.title;
function syncArticleDocumentTitle(article) {
  document.title = article ? `${article.title} | 楠屿札记` : BASE_DOCUMENT_TITLE;
}
// 文章规范地址：/p/<id>.html（独立静态页真实存在；弹窗内只改地址栏，刷新/新标签打开即为该静态页）
function articleIdFromLocation() {
  const m = /^\/p\/([^/]+)\.html$/.exec(location.pathname);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; }
  }
  return new URLSearchParams(location.search).get('post');
}

/* ============================================================
   全局辅助件：toast / 时段问候
   ============================================================ */
let toastTimer = null;
function showToast(msg, opt = {}) {
  const duration = typeof opt === 'number' ? opt : (opt.duration || 2600);
  const position = typeof opt === 'object' && opt.position ? opt.position : 'bottom';
  let el = document.getElementById('sj-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sj-toast';
    document.body.appendChild(el);
  }
  el.className = 'sj-toast' + (position === 'top-right' ? ' toast-top-right' : '');
  el.textContent = msg;
  void el.offsetWidth;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), duration);
}

// 网盘下载：自动写入提取码至剪贴板，并在右上角呈现微弱优雅 Toast 提示
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-copy-pwd]');
  if (!btn) return;
  const pwd = btn.dataset.copyPwd;
  if (!pwd) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(pwd).catch(() => {});
  }
  showToast(`已复制提取码: ${pwd}`, { duration: 1500, position: 'top-right' });
});

// 时段感知问候（读取访客本地时间）
function initHeroGreeting() {
  const el = document.getElementById('hero-greeting');
  if (!el) return;
  const h = new Date().getHours();
  const g = h < 5 ? '夜深清寂，慢慢看' : h < 9 ? '清晨好' : h < 12 ? '上午好' : h < 14 ? '午间安适' : h < 18 ? '下午好' : h < 23 ? '晚风渐起，晚上好' : '夜深了，注意休息';
  el.textContent = g;
}

// 首屏作品索引与卡片悬浮聚焦（2026-11-06）：
// 1. 首屏对称药丸索引（.hero-index .hi-row）极简悬浮与高亮联动
// 2. 旗舰卡片真·悬浮状态（translateY(-8px) + 景深羽化投影 + 3D 物理微倾斜）
// 3. 页面自然滚动黄金视口监听（IntersectionObserver）
function initHeroIndex() {
  const nav = document.querySelector('#home .hero-index');
  const productCards = document.querySelectorAll('#products article[data-project-id]');

  if (!productCards.length) return;

  function selectProductCard(projectId, smoothScroll = true) {
    const card = document.querySelector('#products article[data-project-id="' + projectId + '"]');
    if (!card) return;

    // 1. 同步首屏 hero-index 状态
    if (nav) {
      nav.querySelectorAll('[data-hi]').forEach(el => {
        el.classList.toggle('active', el.dataset.hi === projectId);
      });
    }

    // 2. 触发旗舰级卡片真·悬浮聚焦状态
    productCards.forEach(c => c.classList.remove('card-selected'));
    card.classList.add('card-selected');

    // 3. 平滑落位：标题停到吸顶导航下方（block:center 在长卡片上会被导航盖住标题）
    if (smoothScroll) {
      const root = document.documentElement;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const top = Math.max(0, card.getBoundingClientRect().top + window.scrollY - anchorOffset());
      root.classList.add('no-snap');
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(() => root.classList.remove('no-snap'), 900);
    }
  }

  // 首屏目录点击
  if (nav) {
    nav.addEventListener('click', (e) => {
      const link = e.target.closest('[data-hi]');
      if (!link) return;
      e.preventDefault();
      e.stopPropagation();
      selectProductCard(link.dataset.hi, true);
      history.pushState(null, '', '#products');
    });
  }

  // 点击卡片本身触发悬浮聚焦状态
  productCards.forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a, button, video, input, select, textarea')) return;
      const pid = card.getAttribute('data-project-id');
      if (pid) selectProductCard(pid, false);
    });
  });



  // 页面滚动时自动监听高亮首屏对应的条目
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const pid = entry.target.getAttribute('data-project-id');
          if (pid && nav) {
            nav.querySelectorAll('[data-hi]').forEach(el => {
              el.classList.toggle('active', el.dataset.hi === pid);
            });
          }
        }
      });
    }, {
      rootMargin: '-20% 0px -40% 0px',
      threshold: 0.1
    });
    productCards.forEach(c => observer.observe(c));
  }
}

// 首屏「最近更新」证据：从项目数据里取最新一条，不写死日期，点击直达对应卡片
function initHeroUpdated() {
  const el = document.getElementById('hero-updated');
  const list = window.PROJECTS_DATA;
  if (!el || !Array.isArray(list)) return;
  const latest = list.filter(p => p.updated && !p.archived).sort((a, b) => b.updated.localeCompare(a.updated))[0];
  if (!latest) return;
  const short = String(latest.title).split(' · ')[0];
  const ver = latest.version ? ' ' + latest.version : '';
  const normalText = `最近更新 ${latest.updated} · ${short}${ver} →`;
  const newText = `有新更新 · ${short}${ver} →`;
  // 仅对「再次访问的同一浏览器」做本地感知：首次只记基线不高亮；发版后（id/version/updated 变化）高亮，点击查看即记已读
  const SEEN_KEY = 'sj.seenUpdate';
  const fingerprint = `${latest.id}@${latest.version || ''}@${latest.updated || ''}`;
  let seen = null;
  try { seen = localStorage.getItem(SEEN_KEY); } catch (_) {}
  let isNew = false;
  if (!seen) {
    try { localStorage.setItem(SEEN_KEY, fingerprint); } catch (_) {}
  } else if (seen !== fingerprint) {
    isNew = true;
  }
  const paint = () => {
    el.classList.toggle('is-new', isNew);
    el.textContent = isNew ? newText : normalText;
    el.title = isNew ? `上次访问后有新版本：点击跳到 ${short} 卡片` : `点击跳到 ${short} 卡片`;
  };
  paint();
  el.hidden = false;
  el.addEventListener('click', () => {
    if (isNew) {
      isNew = false;
      try { localStorage.setItem(SEEN_KEY, fingerprint); } catch (_) {}
      paint();
    }
    const card = document.querySelector(`#products article[data-project-id="${latest.id}"]`);
    if (card) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const top = Math.max(0, card.getBoundingClientRect().top + window.scrollY - anchorOffset());
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    }
  });
}

// 页脚版权年份
// 快捷键标识按平台显示：默认 HTML 写 Ctrl K（非 Mac 直接可用），Mac 上改为 ⌘K 并同步搜索按钮提示
function initShortcutHint() {
  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  if (!isMac) return;
  document.querySelectorAll('.nav-cmd-kbd').forEach((el) => { el.textContent = '⌘K'; });
  const foot = document.getElementById('foot-shortcut');
  if (foot) foot.textContent = foot.textContent.replace('CTRL+K', '⌘K');
  const searchBtn = document.getElementById('search-open');
  if (searchBtn) {
    searchBtn.title = '搜索 (⌘K)';
    searchBtn.setAttribute('aria-label', '搜索站内内容 (⌘K)');
  }
}

function initFooterYear() {
  const el = document.getElementById('footer-year');
  if (el) el.textContent = String(new Date().getFullYear());
}

// 液态玻璃跟手 specular：指针在 .glass-spec 上移动时写 --sx/--sy（rAF 节流，触摸设备跳过）
function initGlassSpec() {
  if (window.matchMedia('(pointer: coarse)').matches) return;
  let raf = 0, lastEl = null, mx = 0, my = 0;
  const apply = () => {
    raf = 0;
    if (!lastEl) return;
    const r = lastEl.getBoundingClientRect();
    lastEl.style.setProperty('--sx', (mx - r.left) + 'px');
    lastEl.style.setProperty('--sy', (my - r.top) + 'px');
  };
  document.addEventListener('pointermove', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('.glass-spec') : null;
    if (!t) { lastEl = null; return; }
    lastEl = t; mx = e.clientX; my = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
}

// 单条内容卡片（技术手记 / 创作 / 随笔共用同一卡片样式）；可键盘聚焦，Enter/Space 触发打开
// opts.hideCategory：分组头已表达分类时（创作模块），卡片内不再重复渲染分类 pill
// 封面（2026-10-17 加）：art.cover 有图就渲染缩略图；没有就用「品牌渐变 + 栏目首字」——
// 首字始终垫在图片下面，图 404 时 onerror 摘掉 img 就自然露出首字，不留破图框
function articleCardHtml(art, opts = {}) {
  const metaLead = opts.hideCategory
    ? `<span>${escapeHtml(art.date)}</span><span>· ${escapeHtml(getReadTime(art))}</span>`
    : `<span class="px-2 py-0.5 rounded-md border border-black/10 dark:border-white/15 font-medium">
         ${escapeHtml(art.category || '技术手记')}
       </span>
       <span>${escapeHtml(art.date)}</span>
       <span>· ${escapeHtml(getReadTime(art))}</span>`;
  const cover = typeof art.cover === 'string' && art.cover ? art.cover : '';
  const initial = escapeHtml((art.category || '技术手记').slice(0, 1));
  return `
    <article tabindex="0" role="button" aria-label="阅读：${escapeHtml(art.title)}" data-open-article="${escapeHtml(art.id)}" class="bento-card reveal ac-with-cover p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group">
      <div class="ac-media" aria-hidden="true">
        <span class="ac-fallback">${initial}</span>
        ${cover ? `<img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
      </div>
      <div class="space-y-2 flex-1">
        <div class="flex items-center gap-2 text-xs font-mono text-[#86868b] flex-wrap">
          ${metaLead}
        </div>
        <h3 class="text-base font-semibold text-[#1d1d1f] dark:text-white leading-snug">
          ${escapeHtml(art.title)}
        </h3>
        <p class="text-[#86868b] text-sm line-clamp-2 leading-relaxed">
          ${escapeHtml(art.summary)}
        </p>
      </div>
      <div class="text-xs text-[#86868b] inline-flex items-center gap-1 self-start md:self-auto group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
        <span>阅读</span>
        <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
      </div>
    </article>
  `;
}

// 通用单列表块渲染（AI 学习 / 技术手记 / 随笔）：过滤 → 渲染 → 空则连导航一起隐藏
// useArrayOrder: 系列模块（AI 学习）按数组序渲染，阅读顺序写死在数组里，不随日期变
// 提取标题序号（一、二、三... 或 1、2、3...），供系列文章排序与同系列翻页
function getTitleOrder(title) {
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
}

function renderArticleSection({ match, sectionId, navHref, listId, useArrayOrder = false, skip = 0, totalCount = null }) {
  const sectionEl = document.getElementById(sectionId);
  if (!sectionEl) return;

  const navLinks = document.querySelectorAll(`a[href="${navHref}"]`);
  const listContainer = document.getElementById(listId);
  const source = useArrayOrder ? (window.ARTICLES_DATA || []) : getSortedArticles();
  let matched = source.filter(match);

  if (useArrayOrder) {
    // 系列文章：若包含标题序号（如 一、二、三...），按标题序号严格升序，确保展示与章节标题对齐
    matched = matched.slice().sort((a, b) => {
      const oa = getTitleOrder(a.title);
      const ob = getTitleOrder(b.title);
      if (oa !== ob) return oa - ob;
      return (a.date || '').localeCompare(b.date || '');
    });
  }

  if (matched.length === 0) {
    sectionEl.style.display = 'none';
    navLinks.forEach(link => link.style.display = 'none');
    return;
  }

  // skip：首页「最新 3 篇」已单独置顶时，列表只排其余文章，避免重复（计数仍按全量）
  const items = skip ? matched.slice(skip) : matched;

  sectionEl.style.display = '';
  navLinks.forEach(link => link.style.display = '');
  // 栏目头右侧计数（blog-count）
  const countEl = document.getElementById(`${sectionId}-count`);
  if (countEl) {
    const countNum = totalCount == null ? items.length : totalCount;
    let countText = countNum === 1 ? '共 1 篇' : `共 ${countNum} 篇`;
    if (sectionId === 'blog') {
      const latestDate = matched.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
      if (latestDate) countText += ` · 文章更新至 ${latestDate}`;
    }
    countEl.textContent = countText;
  }
  if (listContainer) {
    listContainer.innerHTML = items.map(articleCardHtml).join('');
    if (window.lucide) window.lucide.createIcons();
    observeReveals();
  }
}

// 首页置顶「最新 3 篇」紧凑卡片：日期 + 分类 + 标题 + 摘要（语义化 <a> 链接，支持原生新标签打开）
function latestNoteCardHtml(art) {
  const href = `p/${encodeURIComponent(art.id)}.html`;
  return `
    <a href="${escapeHtml(href)}" class="latest-note reveal" data-open-article="${escapeHtml(art.id)}" aria-label="阅读最新手记：${escapeHtml(art.title)}">
      <span class="ln-meta font-mono">${escapeHtml(art.date)} · ${escapeHtml(art.category || '技术手记')}</span>
      <span class="ln-title">${escapeHtml(art.title)}</span>
      <span class="ln-sum">${escapeHtml(art.summary || '')}</span>
    </a>
  `;
}

// 文章区一级分类筛选定义
const BLOG_FILTERS = [
  { id: 'all', label: '全部', match: () => true },
  { id: 'engineering', label: '工程与工具', match: (a) => !a.section && a.category !== '刷机' },
  { id: 'ai', label: 'AI 入门系列', match: (a) => a.section === 'ai' },
  { id: 'creation', label: '游戏创作', match: (a) => a.section === 'creation' },
  { id: 'flash', label: 'Android 刷机', match: (a) => a.category === '刷机' },
];
let currentBlogFilter = 'all';
let currentBlogView = 'list';

function aiSeriesCardHtml(aiArts) {
  const ordered = aiArts.slice().sort((a, b) => {
    const oa = getTitleOrder(a.title);
    const ob = getTitleOrder(b.title);
    if (oa !== ob) return oa - ob;
    return (a.date || '').localeCompare(b.date || '');
  });
  const first = ordered[0];
  const latestDate = aiArts.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
  const rangeText = ordered.length === 7 ? '一 → 七' : `1 → ${ordered.length}`;
  const listItems = ordered.map((a) => {
    const href = `p/${encodeURIComponent(a.id)}.html`;
    return `<li><a href="${escapeHtml(href)}" data-open-article="${escapeHtml(a.id)}" class="ai-series-link">${escapeHtml(a.title)}</a><span class="ai-series-date font-mono">${escapeHtml(a.date || '')}</span></li>`;
  }).join('\n');
  return `
    <div class="bento-card reveal ai-series-card p-6">
      <div class="ai-series-head">
        <span class="ai-series-badge font-mono">AI 入门系列</span>
        <span class="ai-series-meta font-mono">共 ${ordered.length} 篇 · ${rangeText}正序连读${latestDate ? ` · ${escapeHtml(latestDate)}` : ''}</span>
      </div>
      <h3 class="text-base font-semibold text-[#1d1d1f] dark:text-white leading-snug mt-2">从零读懂大模型与智能体</h3>
      <p class="text-[#86868b] text-sm leading-relaxed mt-1.5">从 Token、训练对齐、学习路径到 Agent 边界与行业落地，按顺序连读更清晰。</p>
      <div class="ai-series-actions">
        <a href="p/${escapeHtml(encodeURIComponent(first.id))}.html" data-open-article="${escapeHtml(first.id)}" class="ai-series-start text-xs font-medium whitespace-nowrap">从第一篇开始读 →</a>
      </div>
      <details class="ai-series-details">
        <summary class="ai-series-summary font-mono">展开 1→${ordered.length} 正序目录</summary>
        <ol class="ai-series-list">${listItems}</ol>
      </details>
    </div>
  `;
}

function syncBlogFilterBarState(all, activeId) {
  const filterBar = document.getElementById('blog-filter-bar');
  if (!filterBar) return;
  BLOG_FILTERS.forEach((f) => {
    const btn = filterBar.querySelector(`[data-blog-filter="${f.id}"]`);
    if (!btn) return;
    const cnt = all.filter(f.match).length;
    btn.textContent = `${f.label} (${cnt})`;
    const active = f.id === activeId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function renderBlogListByFilter(filterId, opts = {}) {
  const all = getSortedArticles();
  const cfg = BLOG_FILTERS.find((f) => f.id === filterId) || BLOG_FILTERS[0];
  const forDeckSnapshot = Boolean(opts.forDeckSnapshot);
  if (!forDeckSnapshot) {
    currentBlogFilter = cfg.id;
  }

  const isAll = cfg.id === 'all';
  const latestBox = document.getElementById('blog-latest');
  const startHere = document.querySelector('#blog .start-here');
  const listContainer = document.getElementById('articles-list');
  const hasLatest = !!(latestBox && all.length > 3);

  const showTopChrome = forDeckSnapshot || currentBlogView === 'deck' || isAll;
  if (latestBox) {
    latestBox.hidden = !(showTopChrome && hasLatest);
    if (showTopChrome && hasLatest && opts.refreshLatest !== false) {
      latestBox.innerHTML = all.slice(0, 3).map(latestNoteCardHtml).join('');
    }
  }
  if (startHere) {
    startHere.hidden = !showTopChrome;
  }

  // 更新筛选条状态与实时数量（快照模式保留用户选中态，方便切回列表视图恢复）
  syncBlogFilterBarState(all, forDeckSnapshot ? currentBlogFilter : cfg.id);

  // 更新栏目计数（保持全站总篇数与最新日期口径）
  const countEl = document.getElementById('blog-count');
  if (countEl) {
    const latestDate = all.reduce((m, a) => (a.date && a.date > m ? a.date : m), '');
    let countText = all.length === 1 ? '共 1 篇' : `共 ${all.length} 篇`;
    if (latestDate) countText += ` · 文章更新至 ${latestDate}`;
    countEl.textContent = countText;
  }

  if (!listContainer) return;
  if (forDeckSnapshot) listContainer.dataset.deckSnapshot = 'all';
  else delete listContainer.dataset.deckSnapshot;

  if (isAll) {
    const rest = hasLatest ? all.slice(3) : all;
    const aiAll = rest.filter((a) => a.section === 'ai');
    let aiInserted = false;
    const blocks = [];
    for (const a of rest) {
      if (a.section === 'ai') {
        if (!aiInserted && aiAll.length) {
          blocks.push(aiSeriesCardHtml(aiAll));
          aiInserted = true;
        }
        continue;
      }
      blocks.push(articleCardHtml(a));
    }
    listContainer.innerHTML = blocks.join('');
  } else {
    let matched = all.filter(cfg.match);
    if (cfg.id === 'ai') {
      matched = matched.slice().sort((a, b) => {
        const oa = getTitleOrder(a.title);
        const ob = getTitleOrder(b.title);
        if (oa !== ob) return oa - ob;
        return (a.date || '').localeCompare(b.date || '');
      });
    }
    listContainer.innerHTML = matched.map(articleCardHtml).join('');
  }

  if (window.lucide) window.lucide.createIcons();
  observeReveals();
  if (opts.immediateVisible) {
    listContainer.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => el.classList.add('is-visible'));
  }
}

// 文章区唯一渲染入口：默认全部（最新 3 篇置顶，列表将 AI 入门系列合并为专题合集卡）
function initArticles() {
  const sectionEl = document.getElementById('blog');
  if (!sectionEl) return;
  const all = getSortedArticles();
  const navLinks = document.querySelectorAll('a[href="#blog"]');
  if (all.length === 0) {
    sectionEl.style.display = 'none';
    navLinks.forEach((link) => { link.style.display = 'none'; });
    return;
  }
  sectionEl.style.display = '';
  navLinks.forEach((link) => { link.style.display = ''; });

  const filterBar = document.getElementById('blog-filter-bar');
  if (filterBar && !filterBar.dataset.bound) {
    filterBar.dataset.bound = '1';
    filterBar.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-blog-filter]');
      if (!btn) return;
      const next = btn.getAttribute('data-blog-filter');
      if (!next || next === currentBlogFilter) return;
      renderBlogListByFilter(next, { immediateVisible: true, refreshLatest: false });
    });
  }

  renderBlogListByFilter(currentBlogFilter, { immediateVisible: false, refreshLatest: true });
}

// 同模块内的兄弟篇目（创作模块再按「小说 / 游戏创作」分组），供弹窗上一篇/下一篇翻页
function getSiblingList(article) {
  const all = getSortedArticles();
  if (article.section === 'creation') {
    return all.filter(a => a.section === 'creation' && (a.category === '游戏创作') === (article.category === '游戏创作'));
  }
  if (article.section === 'essay') {
    return all.filter(a => a.section === 'essay');
  }
  if (article.section === 'ai') {
    // AI 学习系列：按数组顺序翻页即阅读顺序（一→七），与列表渲染同序，日期只作展示
    // AI 学习系列：按标题序号顺序（一→七）翻页即阅读顺序，与列表渲染同序，日期只作展示
    return (window.ARTICLES_DATA || [])
      .filter(a => a.section === 'ai')
      .slice()
      .sort((a, b) => {
        const oa = getTitleOrder(a.title);
        const ob = getTitleOrder(b.title);
        if (oa !== ob) return oa - ob;
        return (a.date || '').localeCompare(b.date || '');
      });
  }
  return all.filter(a => !a.section);
}

// 复位文章弹窗滚动位置（包含外层遮罩容器与内层滚动容器，彻底杜绝切篇/重开时保留滚动位置）
function resetArticleModalScroll() {
  const modal = document.getElementById('article-modal');
  const modalContent = document.getElementById('article-modal-content');
  if (modal) {
    modal.scrollTop = 0;
    if (typeof modal.scrollTo === 'function') {
      try { modal.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (_) { modal.scrollTop = 0; }
    }
  }
  if (modalContent) {
    modalContent.scrollTop = 0;
    if (typeof modalContent.scrollTo === 'function') {
      try { modalContent.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (_) { modalContent.scrollTop = 0; }
    }
  }
  const progress = document.getElementById('article-progress');
  if (progress) progress.style.width = '0%';
}

// 弹窗内容方向性切换
// 首选 View Transitions API：新旧快照真·交叉溶解（旧滑出的同时新滑入，无两段式空档）
// 回退：立即换内容 + 单段淡入
// dir: 'next' 向左翻页 | 'prev' 向右翻页 | 'fade' 上下交替
function swapModalContent(el, mutate, dir = 'fade') {
  if (!el || typeof mutate !== 'function') return;
  // 减少动效 / 弹窗不可见时直接换内容，不做过渡
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !el.offsetParent) {
    mutate();
    resetArticleModalScroll();
    return;
  }
  if (el._swapTimer) { clearTimeout(el._swapTimer); el._swapTimer = null; }
  const CLS = ['content-out-next', 'content-out-prev', 'content-out-fade', 'content-in-next', 'content-in-prev', 'content-in-fade', 'modal-content-in'];

  if (document.startViewTransition) {
    const apply = () => {
      CLS.forEach((c) => el.classList.remove(c));
      mutate();
      resetArticleModalScroll();
    };
    document.documentElement.classList.add('vt-' + dir);
    const vt = document.startViewTransition(apply);
    vt.finished.finally(() => {
      document.documentElement.classList.remove('vt-' + dir);
      resetArticleModalScroll();
    });
    return;
  }

  mutate();
  resetArticleModalScroll();
  void el.offsetWidth; // 强制回流，确保入场动画从头播放
  el.classList.add('content-in-' + dir);
  el._swapTimer = setTimeout(() => {
    el.classList.remove('content-in-' + dir);
    resetArticleModalScroll();
  }, 450);
}

/* ⌘K 搜索词「零 DOM 侵入」正文高亮与词间巡航（CSS Custom Highlight API） */
let modalHighlightState = null;

function clearModalSearchHighlight(modalEl) {
  modalHighlightState = null;
  if (window.CSS && CSS.highlights) {
    CSS.highlights.delete('sj-search-hit');
    CSS.highlights.delete('sj-search-current');
  }
  const scope = modalEl || document;
  scope.querySelectorAll('.modal-find-bar').forEach((el) => el.remove());
}

function applyModalSearchHighlight(modal, modalContent, rawQuery) {
  clearModalSearchHighlight(modal);
  if (!modal || !modalContent || !rawQuery) return;
  const tokens = [...new Set(String(rawQuery).toLowerCase().split(/\s+/).filter((t) => t.length >= 1))];
  if (!tokens.length) return;
  if (!(window.CSS && CSS.highlights && typeof window.Highlight === 'function')) return;

  const body = modalContent.querySelector('.markdown-body');
  if (!body) return;

  // MANDATORY: 用 TreeWalker 收集纯文本节点，不改动 innerHTML，零破坏代码复制按钮与目录锚点
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let cur = walker.nextNode();
  while (cur) {
    if (cur.nodeValue && cur.nodeValue.trim()) textNodes.push(cur);
    cur = walker.nextNode();
  }

  const ranges = [];
  for (const textNode of textNodes) {
    const lower = textNode.nodeValue.toLowerCase();
    const spans = [];
    for (const tk of tokens) {
      let from = 0;
      while (from < lower.length) {
        const hit = lower.indexOf(tk, from);
        if (hit === -1) break;
        spans.push([hit, hit + tk.length]);
        from = hit + tk.length;
      }
    }
    if (!spans.length) continue;
    spans.sort((a, b) => a[0] - b[0] || (b[1] - b[0]) - (a[1] - a[0]));
    let lastEnd = -1;
    for (const [st, ed] of spans) {
      if (st < lastEnd) continue;
      const range = new Range();
      range.setStart(textNode, st);
      range.setEnd(textNode, ed);
      ranges.push(range);
      lastEnd = ed;
    }
  }

  if (!ranges.length) return;

  const allHl = new Highlight(...ranges);
  allHl.priority = 0;
  CSS.highlights.set('sj-search-hit', allHl);

  const topBar = modal.querySelector('.modal-top-bar');
  const closeBtn = topBar ? topBar.querySelector('[data-close-modal]') : null;
  const insertAnchor = topBar ? (topBar.querySelector('.modal-top-actions') || closeBtn) : null;
  let bar = null;
  let countEl = null;
  if (topBar && insertAnchor && insertAnchor.parentNode === topBar) {
    bar = document.createElement('div');
    bar.className = 'modal-find-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '正文检索定位');
    bar.innerHTML =
      '<span class="mfb-count font-mono"></span>' +
      '<button type="button" class="mfb-btn" data-mfb="prev" aria-label="上一处匹配" title="上一处 (Shift+F3)">↑</button>' +
      '<button type="button" class="mfb-btn" data-mfb="next" aria-label="下一处匹配" title="下一处 (F3)">↓</button>' +
      '<button type="button" class="mfb-btn" data-mfb="clear" aria-label="清除搜索高亮" title="清除高亮">×</button>';
    topBar.insertBefore(bar, insertAnchor);
    countEl = bar.querySelector('.mfb-count');
  }

  let activeIdx = 0;
  const focusMatch = (idx, smooth = true) => {
    activeIdx = ((idx % ranges.length) + ranges.length) % ranges.length;
    const curHl = new Highlight(ranges[activeIdx]);
    curHl.priority = 1;
    CSS.highlights.set('sj-search-current', curHl);
    if (countEl) countEl.textContent = `命中 ${activeIdx + 1}/${ranges.length}`;
    const rect = ranges[activeIdx].getBoundingClientRect();
    const boxRect = modalContent.getBoundingClientRect();
    if (rect.height > 0 && boxRect.height > 0) {
      const targetTop = Math.max(0, modalContent.scrollTop + (rect.top - boxRect.top) - boxRect.height * 0.28);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      modalContent.scrollTo({ top: targetTop, behavior: (!smooth || reduce) ? 'auto' : 'smooth' });
    }
  };

  if (bar) {
    bar.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-mfb]');
      if (!btn) return;
      ev.stopPropagation();
      const act = btn.getAttribute('data-mfb');
      if (act === 'prev') focusMatch(activeIdx - 1, true);
      else if (act === 'next') focusMatch(activeIdx + 1, true);
      else if (act === 'clear') clearModalSearchHighlight(modal);
    });
  }

  modalHighlightState = { modal, step: (delta) => focusMatch(activeIdx + delta, true) };
  requestAnimationFrame(() => focusMatch(0, false));
}

window.openArticleModal = function(id, skipUrlSync, opts) {
  const article = (window.ARTICLES_DATA || []).find(a => a.id === id);
  if (!article) return;

  pauseActiveProductVideos();

  const modal = document.getElementById('article-modal');
  const modalContent = document.getElementById('article-modal-content');
  if (!modal || !modalContent) return;
  if (modal._closeTimer) { clearTimeout(modal._closeTimer); modal._closeTimer = null; }
  // 记录切换前的状态：弹窗已打开时切篇走方向性交叉过渡（触发元素沿用首开时的）
  const wasOpen = !modal.classList.contains('hidden') && !modal.classList.contains('is-closing');
  modal.classList.remove('is-closing');
  if (!wasOpen) {
    const ae = document.activeElement;
    modal._lastFocus = (ae && ae !== document.body && typeof ae.focus === 'function') ? ae : null;
    modal._focusTargetId = article.id;
  }
  resetArticleModalScroll();
  const prevActiveArticle = activeArticle;
  activeArticle = article;
  syncArticleDocumentTitle(article);
  const reqId = (modalContent._articleReqId || 0) + 1;
  modalContent._articleReqId = reqId;

  const barTitle = document.getElementById('article-bar-title');
  if (barTitle) barTitle.textContent = article.title || '';
  const barCategory = document.getElementById('article-bar-category');
  if (barCategory) barCategory.textContent = article.category || '技术手记';
  const hlQuery = (opts && typeof opts.highlightQuery === 'string' && opts.highlightQuery.trim())
    || new URLSearchParams(location.search).get('hl')
    || '';

  // 文章正文与 Markdown 渲染器均按需加载：先出骨架，二者并齐后补写正文与目录
  const needBody = !(typeof article.content === 'string' && article.content.length > 0);
  const needMd = !(window.marked && window.DOMPurify);
  const needAsync = needBody || needMd;
  const parsedMarkdown = needAsync
    ? '<p class="md-pending">正在准备阅读器…</p>'
    : sanitizeMarkdownHtml(window.marked.parse(article.content || ''));

  // 同模块翻页：首篇无上一篇、末篇无下一篇，仅一篇时不显示翻页栏
  const siblings = getSiblingList(article);
  const idx = siblings.findIndex(a => a.id === article.id);
  const prevArticle = idx > 0 ? siblings[idx - 1] : null;
  const nextArticle = idx > -1 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

  const pagerBtn = (target, label, icon) => `
    <button data-pager="${icon === 'left' ? 'prev' : 'next'}" data-open-article="${escapeHtml(target.id)}" class="btn-secondary px-4 py-2 text-xs bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-[#1d1d1f] dark:text-white flex items-center gap-1.5 cursor-pointer">
      ${icon === 'left' ? '<i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>' : ''}
      <span>${label}</span>
      ${icon === 'right' ? '<i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>' : ''}
    </button>
  `;
  const pagerHtml = (prevArticle || nextArticle) ? `
      <div class="pt-5 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
        ${prevArticle ? pagerBtn(prevArticle, '上一篇', 'left') : '<span></span>'}
        ${nextArticle ? pagerBtn(nextArticle, '下一篇', 'right') : '<span></span>'}
      </div>
  ` : '';

  // 相关阅读：按标签重合度推荐，没有相关内容时整块省略
  const related = getRelatedArticles(article);
  const relatedHtml = related.length ? `
      <div class="pt-4 flex flex-wrap items-center gap-2">
        <span class="text-xs font-semibold text-[#86868b] mr-1">相关阅读</span>
        ${related.map((r) => `
          <button data-open-article="${escapeHtml(r.id)}" class="px-3 py-1.5 rounded-full text-xs bg-black/5 dark:bg-white/10 text-[#1d1d1f] dark:text-white hover:bg-black/10 dark:hover:bg-white/20 transition cursor-pointer max-w-full truncate">
            ${escapeHtml(r.title)}
          </button>
        `).join('')}
      </div>
  ` : '';

  // 把「换内容 + 重建事件」包成函数：首开直接执行；已开时等旧内容滑出后再执行
  const renderNow = () => {
  modalContent.innerHTML = `
    <div class="p-6 sm:p-8 space-y-5">
      <div class="space-y-2 border-b border-black/10 dark:border-white/10 pb-5">
        <div class="flex items-center gap-2 text-xs font-mono text-[#86868b]">
          <span>${escapeHtml(article.date)}</span>
          <span>·</span>
          <span>${escapeHtml(getReadTime(article))}</span>
          <span>·</span>
          <span>SevenJohn</span>
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#1d1d1f] dark:text-white tracking-tight">${escapeHtml(article.title)}</h1>
        ${(article.tags || []).length ? `
        <div class="flex flex-wrap gap-1.5 pt-1">
          ${article.tags.map((t) => `<span class="text-[11px] px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[#64748b] dark:text-[#94a3b8] font-mono">${escapeHtml(t)}</span>`).join('')}
        </div>` : ''}
      </div>
      ${article.cover ? `
      <div class="w-full rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 aspect-[16/9] max-h-72">
        <img src="${escapeHtml(article.cover)}" alt="${escapeHtml(article.title)}" class="w-full h-full object-cover">
      </div>` : ''}
      <div class="markdown-body text-[#1d1d1f] dark:text-[#f5f5f7]">
        ${parsedMarkdown}
      </div>
      ${pagerHtml}${relatedHtml}
      <p class="pt-4 text-xs text-[#86868b] text-center">
        不设评论区。有问题欢迎 <a href="mailto:sevenksq@163.com" class="underline underline-offset-2 hover:text-black dark:hover:text-white">邮件</a> 或到 <a href="https://github.com/7SteveJohn" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2 hover:text-black dark:hover:text-white">GitHub</a> 交流。
      </p>
    </div>
  `;

  ensureHighlight(modalContent);
  addCopyButtons(modalContent);
  buildArticleToc(modalContent);
  initTocSpy(modalContent);
  injectArticleJsonLd(article);

  // 正文与渲染器就绪后补写正文，并重建依赖正文的目录/复制按钮/高亮
  if (needAsync) {
    const bodyTask = needBody
      ? (typeof window.ensureArticles === 'function' ? window.ensureArticles() : Promise.resolve(false))
      : Promise.resolve(true);
    const mdTask = needMd
      ? (typeof window.ensureMarkdown === 'function' ? window.ensureMarkdown() : Promise.resolve(false))
      : Promise.resolve(true);
    Promise.all([bodyTask, mdTask]).then(([bodyOk, mdOk]) => {
      if (
        modalContent._articleReqId !== reqId
        || !activeArticle
        || activeArticle.id !== id
        || modal.classList.contains('hidden')
        || modal.classList.contains('is-closing')
      ) return;
      const latest = (window.ARTICLES_DATA || []).find((a) => a.id === id) || article;
      activeArticle = latest;
      const body = modalContent.querySelector('.markdown-body');
      if (!body) return;
      const raw = latest.content || '';
      if (!raw && !bodyOk) {
        body.innerHTML = '<p class="text-[#86868b]">正文加载失败，请检查网络后重试。</p>';
        return;
      }
      body.innerHTML = (mdOk && window.marked && window.DOMPurify)
        ? sanitizeMarkdownHtml(window.marked.parse(raw))
        : markdownPlainFallback(raw);
      modalContent.querySelectorAll('.toc-box').forEach((el) => el.remove());
      ensureHighlight(modalContent);
      addCopyButtons(modalContent);
      buildArticleToc(modalContent);
      initTocSpy(modalContent);
      resetArticleModalScroll();
      if (hlQuery) applyModalSearchHighlight(modal, modalContent, hlQuery);
    });
  }

  // 切换篇目后回到正文顶部、复位进度条；若从 ⌘K 搜索进入则无损高亮命中词并定位首处
  resetArticleModalScroll();
  if (!needAsync && hlQuery) {
    applyModalSearchHighlight(modal, modalContent, hlQuery);
  } else if (!hlQuery) {
    clearModalSearchHighlight(modal);
  }
  if (window.lucide) window.lucide.createIcons();
  };

  // 已打开时切篇/翻章：按同模块列表顺序决定左右方向；首开仅内容淡入（面板自带入场）
  if (wasOpen && prevActiveArticle && prevActiveArticle.id !== article.id) {
    const sib = getSiblingList(prevActiveArticle);
    const a = sib.findIndex((x) => x.id === prevActiveArticle.id);
    const b = sib.findIndex((x) => x.id === article.id);
    const dir = a > -1 && b > -1 && a !== b ? (b > a ? 'next' : 'prev') : 'fade';
    swapModalContent(modalContent, renderNow, dir);
  } else {
    renderNow();
    modalContent.classList.remove('modal-content-in');
    void modalContent.offsetWidth;
    modalContent.classList.add('modal-content-in');
  }

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  resetArticleModalScroll();
  requestAnimationFrame(() => {
    resetArticleModalScroll();
  });
  if (!skipUrlSync) {
    const url = new URL(location.href);
    url.pathname = `/p/${encodeURIComponent(id)}.html`;
    url.searchParams.delete('post');
    history.pushState(null, '', url);
    modal._urlPushed = true; // 该历史条目由打开动作压入，关闭时应回退而不是再压一条
  }
  modal.querySelector('button[aria-label="关闭"]')?.focus({ preventScroll: true });
};

window.closeArticleModal = function(skipUrlSync) {
  const modal = document.getElementById('article-modal');
  const modalContent = document.getElementById('article-modal-content');
  if (modalContent) {
    modalContent._articleReqId = (modalContent._articleReqId || 0) + 1;
    if (modalContent._tocSpyAbort) {
      modalContent._tocSpyAbort.abort();
      modalContent._tocSpyAbort = null;
    }
  }
  activeArticle = null;
  syncArticleDocumentTitle(null);
  clearModalSearchHighlight(modal);
  const wasOpen = modal && !modal.classList.contains('hidden') && !modal.classList.contains('is-closing');
  resetArticleModalScroll();
  if (modal) animateModalClose(modal);
  if (wasOpen && !skipUrlSync) {
    if (modal && modal._urlPushed) {
      modal._urlPushed = false;
      history.back(); // 回退掉打开时压入的条目，返回键不会重新弹开文章
    } else if (modal && modal._returnViaHistory) {
      modal._returnViaHistory = false;
      history.back(); // 从站内来源（如归档）经 ?post= 进入：关闭回来源页
    } else {
      // 直接带 ?post= / p/ 地址打开的场景没有可回退的条目，就地替换回首页路径
      const url = new URL(location.href);
      url.searchParams.delete('post');
      if (/^\/p\/[^/]+\.html$/.test(url.pathname)) url.pathname = '/';
      history.replaceState(null, '', url);
    }
  }
};

// 浏览器前进/后退时同步文章弹窗状态（深链可分享、返回键可关闭；兼容 /p/<id>.html 与 ?post=）
window.addEventListener('popstate', () => {
  const id = articleIdFromLocation();
  const modal = document.getElementById('article-modal');
  const isOpen = modal && !modal.classList.contains('hidden');

  if (id && (window.ARTICLES_DATA || []).some(a => a.id === id)) {
    if (!isOpen) {
      window.openArticleModal(id, true);
      if (modal) modal._urlPushed = true; // 前进回到该条目，条目本身仍在历史里
    }
  } else if (isOpen) {
    window.closeArticleModal(true);
  }
});

/* ============================================================
   3.5 技术手记区视图切换：札签卷宗（cards.js inline 原地抽卡）⇄ 文章列表
   - 视图记忆 sj.blogView（默认卷宗）；cards.css/js 在 #blog 接近视口时才注入，首屏零成本
   - 点卷宗 → 就在 #blog 原地拆封变成牌堆抽卡，绝不弹去另一个全屏页面；
     点中卡片阅读 → 直接打开博客原生文章阅读弹窗（openArticleModal）；
   - 列表 DOM 永远保留（只切显示），验收脚本不破
   ============================================================ */
function initBlogCards() {
  const sec = document.getElementById('blog');
  const wrap = document.getElementById('blog-cards');
  const list = document.getElementById('articles-list');
  const btnDeck = document.getElementById('blog-view-deck');
  const btnList = document.getElementById('blog-view-list');
  if (!sec || !wrap || !list || !btnDeck || !btnList) return;

  // 默认文章列表（轻、直出、首屏后零额外脚本）；札签卷宗作为第二视图，只有主动点开才加载卡片模块
  let view = 'list';
  try { if (localStorage.getItem('sj.blogView') === 'deck') view = 'deck'; } catch (_) {}
  const supportsUntilFound = 'onbeforematch' in HTMLElement.prototype;

  function setView(v) {
    view = v;
    currentBlogView = v;
    try { localStorage.setItem('sj.blogView', v); } catch (_) {}
    wrap.hidden = v !== 'deck';
    const filterBar = document.getElementById('blog-filter-bar');
    const latestBox = document.getElementById('blog-latest');
    const startHere = document.querySelector('#blog .start-here');
    const hasLatest = !!(latestBox && (window.ARTICLES_DATA || []).length > 3);
    if (filterBar) filterBar.hidden = v === 'deck';
    if (v === 'list') {
      if (list.dataset.deckSnapshot === 'all' && currentBlogFilter !== 'all') {
        renderBlogListByFilter(currentBlogFilter, { immediateVisible: true, refreshLatest: false });
      } else {
        delete list.dataset.deckSnapshot;
        const isAll = currentBlogFilter === 'all';
        if (latestBox) latestBox.hidden = !(isAll && hasLatest);
        if (startHere) startHere.hidden = !isAll;
      }
      list.removeAttribute('hidden');
      // 确保切到列表视图时卡片立即可见，不被未触发的 reveal 遮蔽
      list.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => el.classList.add('is-visible'));
    } else {
      // 卷宗视图是全库口径：始终显示最新 3 篇与导读条，并把隐藏列表切回全量供 Ctrl+F beforematch 检索
      if (latestBox) latestBox.hidden = !hasLatest;
      if (startHere) startHere.hidden = false;
      if (currentBlogFilter !== 'all' && list.dataset.deckSnapshot !== 'all') {
        renderBlogListByFilter('all', { forDeckSnapshot: true, immediateVisible: true, refreshLatest: false });
      }
      if (supportsUntilFound) {
        // hidden="until-found"：默认收起不占布局，但浏览器原生 Ctrl+F 查找命中任意文章时自动唤醒展开
        list.setAttribute('hidden', 'until-found');
      } else {
        list.hidden = true;
      }
    }
    const paint = (btn, active) => {
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    };
    paint(btnDeck, v === 'deck');
    paint(btnList, v === 'list');
  }

  function transitionBlogView(nextView, focusEl, afterFn) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce || view === nextView) {
      setView(nextView);
      if (focusEl) focusEl.focus({ preventScroll: true });
      if (afterFn) afterFn();
      return;
    }
    const vt = document.startViewTransition(() => {
      setView(nextView);
    });
    vt.finished.finally(() => {
      if (focusEl) focusEl.focus({ preventScroll: true });
      if (afterFn) afterFn();
    });
  }

  if (supportsUntilFound) {
    list.addEventListener('beforematch', () => {
      if (view !== 'list') {
        if (list.dataset.deckSnapshot === 'all') {
          currentBlogFilter = 'all';
          delete list.dataset.deckSnapshot;
          syncBlogFilterBarState(getSortedArticles(), 'all');
        }
        setView('list');
      }
    });
  }

  const CARDS_CSS_HREF = 'css/cards.css?v=20261218a';
  const CARDS_JS_SRC = 'js/cards.js?v=20261222a';
  const CARDS_LOAD_TIMEOUT = 10000;
  const CARDS_RETRY_DELAY = 400;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function getCardsStylesheet() {
    return document.querySelector(`link[rel="stylesheet"][href="${CARDS_CSS_HREF}"]`)
      || document.querySelector(`link[rel="stylesheet"][href^="${CARDS_CSS_HREF}&"]`);
  }

  function hasUsableCssSheet(link) {
    if (!link || !link.sheet) return false;
    try {
      return link.sheet.cssRules.length > 0;
    } catch (_) {
      return Boolean(link.sheet);
    }
  }

  function isCardsCssReady(link = getCardsStylesheet()) {
    if (!link) return false;
    return link.dataset.cardsCssLoaded === '1' || hasUsableCssSheet(link);
  }

  function loadCardsCssOnce(href = CARDS_CSS_HREF) {
    const existing = getCardsStylesheet();
    if (isCardsCssReady(existing)) return Promise.resolve({ ok: true, timedOut: false });
    // 清理未就绪的残留 stylesheet 节点，避免失效节点阻断后续重试
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      let settled = false;
      const finish = (ok, timedOut = false) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        link.onload = null;
        link.onerror = null;
        if (!ok && link.parentNode) link.parentNode.removeChild(link);
        resolve({ ok, timedOut });
      };
      const timer = setTimeout(() => finish(false, true), CARDS_LOAD_TIMEOUT);
      link.onload = () => {
        const ready = hasUsableCssSheet(link);
        if (ready) link.dataset.cardsCssLoaded = '1';
        finish(ready);
      };
      link.onerror = () => finish(false);
      document.head.appendChild(link);
      // 兼容缓存命中时同步生效
      if (isCardsCssReady(link)) {
        if (hasUsableCssSheet(link)) link.dataset.cardsCssLoaded = '1';
        finish(true);
      }
    });
  }

  let cssLoading = null;
  let cssRetrySeq = 0;
  let cssLastTimedOut = false;
  function loadCardsCss() {
    if (isCardsCssReady()) return Promise.resolve(true);
    if (cssLoading) return cssLoading;
    cssLoading = (async () => {
      try {
        // 若此前发生挂起超时，附带 retry 参数绕开浏览器仍在飞的同 URL preload/fetch 请求
        const firstBust = cssLastTimedOut;
        const first = await loadCardsCssOnce(firstBust ? `${CARDS_CSS_HREF}&retry=${++cssRetrySeq}` : CARDS_CSS_HREF);
        if (first.ok) { cssLastTimedOut = false; return true; }
        const retryBust = firstBust || first.timedOut;
        cssLastTimedOut = retryBust;
        await wait(CARDS_RETRY_DELAY);
        const second = await loadCardsCssOnce(retryBust ? `${CARDS_CSS_HREF}&retry=${++cssRetrySeq}` : CARDS_CSS_HREF);
        cssLastTimedOut = second.ok ? false : (retryBust || second.timedOut);
        return second.ok;
      } finally {
        cssLoading = null;
      }
    })();
    return cssLoading;
  }

  function loadCardsScriptOnce(src = CARDS_JS_SRC) {
    if (window.CardsCore) return Promise.resolve({ ok: true, timedOut: false });
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      let settled = false;
      const finish = (ok, timedOut = false) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        s.onload = null;
        s.onerror = null;
        if (!ok && s.parentNode) s.parentNode.removeChild(s);
        resolve({ ok, timedOut });
      };
      const timer = setTimeout(() => finish(false, true), CARDS_LOAD_TIMEOUT);
      s.onload = () => finish(!!window.CardsCore);
      s.onerror = () => finish(false);
      document.head.appendChild(s);
    });
  }

  let jsLoading = null;
  let jsRetrySeq = 0;
  let jsLastTimedOut = false;
  function loadCardsScript() {
    if (window.CardsCore) return Promise.resolve(true);
    if (jsLoading) return jsLoading;
    jsLoading = (async () => {
      try {
        const firstBust = jsLastTimedOut;
        const first = await loadCardsScriptOnce(firstBust ? `${CARDS_JS_SRC}&retry=${++jsRetrySeq}` : CARDS_JS_SRC);
        if (first.ok) { jsLastTimedOut = false; return true; }
        const retryBust = firstBust || first.timedOut;
        jsLastTimedOut = retryBust;
        await wait(CARDS_RETRY_DELAY);
        const second = await loadCardsScriptOnce(retryBust ? `${CARDS_JS_SRC}&retry=${++jsRetrySeq}` : CARDS_JS_SRC);
        jsLastTimedOut = second.ok ? false : (retryBust || second.timedOut);
        return second.ok;
      } finally {
        jsLoading = null;
      }
    })();
    return jsLoading;
  }

  let loading = null;
  function ensureCards() {
    if (window.CardsCore && isCardsCssReady()) return Promise.resolve(true);
    if (loading) return loading;
    loading = Promise.all([loadCardsCss(), loadCardsScript()])
      .then(([cssOk, jsOk]) => Boolean(cssOk && jsOk && window.CardsCore && isCardsCssReady()))
      .finally(() => { loading = null; });
    return loading;
  }

  // 意图预热：指针移入 / 触到 / 聚焦「札签卷宗」就先拉样式与卡片模块，点击时多数已就绪
  ['pointerenter', 'pointerdown', 'focus'].forEach((ev) => {
    btnDeck.addEventListener(ev, () => { ensureCards(); }, { passive: true });
  });

  let inlineInst = null;
  const handledFailedLoads = new WeakSet();

  function clearShelfWrap() {
    if (inlineInst && typeof inlineInst.destroy === 'function') {
      inlineInst.destroy();
    }
    inlineInst = null;
    delete wrap.dataset.cardsMounted;
    wrap.innerHTML = '';
  }

  function fallbackToList(reason) {
    console.warn('[blog-cards] 卷宗视图不可用，回落文章列表：' + reason);
    if (!inlineInst && !(window.ARTICLES_DATA && window.ARTICLES_DATA.length)) {
      btnDeck.hidden = true;
    }
    setView('list');
    if (typeof showToast === 'function') {
      showToast('札签卷宗加载失败，请稍后重试');
    }
  }

  function mountShelf(opts = {}) {
    const silent = Boolean(opts.silent);
    if (!window.CardsCore && !wrap.dataset.cardsMounted && !wrap.children.length) {
      wrap.innerHTML = '<p class="text-xs font-mono text-[#86868b] py-10 text-center">正在展开札签卷宗…</p>';
    }
    const req = ensureCards();
    return req.then((ok) => {
      if (!ok) {
        const reason = !isCardsCssReady() ? 'cards.css 加载失败' : 'cards.js 加载失败';
        clearShelfWrap();
        if (view !== 'deck') {
          console.warn('[blog-cards] ' + (silent ? '预热未就绪，稍后点击时将重试：' : '已切回列表，暂不提示失败：') + reason);
          return null;
        }
        if (!handledFailedLoads.has(req)) {
          handledFailedLoads.add(req);
          fallbackToList(reason);
        }
        return null;
      }
      if (!wrap.dataset.cardsMounted) {
        inlineInst = window.CardsCore.mount(wrap, {
          mode: 'inline',
          onOpenArticle: (art) => {
            if (art && art.id) openArticleModal(art.id);
          },
        });
        if (!inlineInst) {
          clearShelfWrap();
          if (view !== 'deck') {
            console.warn('[blog-cards] ' + (silent ? '预热跳过：' : '已切回列表，跳过挂载：') + '文章数据为空');
            return null;
          }
          fallbackToList('文章数据为空');
          return null;
        }
      }
      return inlineInst;
    });
  }

  let shelfPrewarmed = false;
  function prewarmShelf() {
    if (shelfPrewarmed || view === 'deck') return;
    shelfPrewarmed = true;
    mountShelf({ silent: true });
  }
  if (view === 'deck') {
    mountShelf({ silent: false });
  } else {
    let shelfObserver = null;
    if ('IntersectionObserver' in window) {
      shelfObserver = new IntersectionObserver((entries) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        shelfObserver.disconnect();
        shelfObserver = null;
        prewarmShelf();
      }, { rootMargin: '900px 0px' });
      shelfObserver.observe(sec);
    }
    const scheduleShelfWarm = () => {
      setTimeout(() => {
        const run = () => {
          if (shelfObserver) { shelfObserver.disconnect(); shelfObserver = null; }
          prewarmShelf();
        };
        if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2000 });
        else run();
      }, 1800);
    };
    if (document.readyState === 'complete') scheduleShelfWarm();
    else window.addEventListener('load', scheduleShelfWarm, { once: true });
  }

  function openPackInline(cat) {
    setView('deck');
    mountShelf().then((inst) => {
      if (inst && inst.openPack) inst.openPack(cat, { direct: true });
    });
  }

  btnDeck.addEventListener('click', () => {
    const wasDeck = view === 'deck';
    transitionBlogView('deck', btnDeck, () => {
      mountShelf().then((inst) => {
        if (wasDeck && inst && inst.showPacks) inst.showPacks();
      });
    });
  });
  btnList.addEventListener('click', () => transitionBlogView('list', btnList));

  // 分类目录（卡包架下方附录，默认收起）：summary 一行 mono；展开=两级索引
  const toc = document.getElementById('blog-toc');
  if (toc) {
    const data = window.ARTICLES_DATA || [];
    const cats = [...new Set(data.map((a) => a.category))];
    const details = document.createElement('details');
    details.style.cssText = 'margin-top:10px;';
    const summary = document.createElement('summary');
    summary.style.cssText = 'list-style:none;cursor:pointer;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;'
      + 'font-size:12px;color:var(--accent);letter-spacing:.06em;';
    summary.textContent = '// 目录 · ' + cats.length + ' 个分类 ' + data.length + ' 篇 · 点开看全部文章标题';
    details.appendChild(summary);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 44px;margin-top:16px;';
    cats.forEach((cat) => {
      const arts = data.filter((a) => a.category === cat);
      const group = document.createElement('div');
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'text-xs font-bold text-[#1d1d1f] dark:text-white transition cursor-pointer';
      head.innerHTML = escapeHtml(cat) + '&thinsp;<span class="font-mono" style="font-weight:400;color:var(--accent)">' + arts.length + '</span>';
      head.setAttribute('aria-label', `打开卷宗：${cat}（${arts.length} 篇）`);
      head.addEventListener('click', () => openPackInline(cat));
      group.appendChild(head);
      arts.forEach((a) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'block text-left text-xs text-[#86868b] hover:text-black dark:hover:text-white transition cursor-pointer';
        item.textContent = a.title;
        item.setAttribute('aria-label', '阅读：' + a.title);
        item.addEventListener('click', () => openArticleModal(a.id));
        group.appendChild(item);
      });
      grid.appendChild(group);
    });
    details.appendChild(grid);
    toc.appendChild(details);
  }


  setView(view);
}

/* ============================================================
   4. 响应式导航与弹窗基础交互
   ============================================================ */
function initNavigation() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');

  if (menuBtn && mobileMenu) {
    // 子项错峰浮起用
    [...mobileMenu.children].forEach((c, i) => c.style.setProperty('--i', i));
    const closeMenu = () => {
      if (mobileMenu.classList.contains('hidden') || mobileMenu.classList.contains('is-closing')) return;
      mobileMenu.classList.add('is-closing');
      mobileMenu._closeTimer = setTimeout(() => {
        mobileMenu.classList.add('hidden');
        mobileMenu.classList.remove('is-closing');
        mobileMenu._closeTimer = null;
      }, 200);
    };
    menuBtn.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.contains('hidden');
      if (mobileMenu._closeTimer) { clearTimeout(mobileMenu._closeTimer); mobileMenu._closeTimer = null; }
      if (isOpen) {
        mobileMenu.classList.remove('hidden', 'is-closing');
      } else {
        closeMenu();
      }
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    });

    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        closeMenu();
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // 二级导航「更多」：details 原生开合，补上点外面/点链接/按 Esc 关闭
  const navMore = document.getElementById('nav-more');
  if (navMore) {
    const closeNavMore = () => { navMore.open = false; };
    navMore.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNavMore));
    document.addEventListener('click', (e) => {
      if (navMore.open && !navMore.contains(e.target)) closeNavMore();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMore.open) { closeNavMore(); navMore.querySelector('summary')?.focus(); }
    });
  }

  // 事件委托：文章/项目卡片与弹窗内跳转按钮统一走 data 属性派发（2026-10-01 体检 SEC-3），
  // 取代内联 onclick——id 不再拼进 JS 字符串上下文，未来数据源变更也不会重新引入注入面。
  // 卡片的 Enter/Space 键盘操作（.click()）与 ← → 翻章（btn.click()）同样经由此处派发。
  document.addEventListener('click', (e) => {
    const articleTrigger = e.target.closest?.('[data-open-article]');
    if (articleTrigger) {
      if (articleTrigger.tagName === 'A') {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === 'number' && e.button !== 0)) return;
        e.preventDefault();
      }
      window.openArticleModal(articleTrigger.getAttribute('data-open-article'));
      return;
    }
    const projectTrigger = e.target.closest?.('[data-open-project]');
    if (projectTrigger) {
      const openChangelog = projectTrigger.hasAttribute('data-open-changelog');
      window.openProjectModal(projectTrigger.getAttribute('data-open-project'), { openChangelog });
      return;
    }
    const closeTrigger = e.target.closest?.('[data-close-modal]');
    if (closeTrigger) {
      if (closeTrigger.getAttribute('data-close-modal') === 'project') window.closeProjectModal();
      else window.closeArticleModal();
    }
  });

  // 点击遮罩关闭弹窗
  const projectModal = document.getElementById('project-modal');
  if (projectModal) {
    projectModal.addEventListener('click', (e) => {
      if (e.target === projectModal) window.closeProjectModal();
    });
  }
  const articleModal = document.getElementById('article-modal');
  if (articleModal) {
    articleModal.addEventListener('click', (e) => {
      if (e.target === articleModal) window.closeArticleModal();
    });
  }
  const shareBtn = document.getElementById('article-share-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      if (!activeArticle || !activeArticle.id) return;
      const base = (location.protocol === 'http:' || location.protocol === 'https:')
        ? location.origin
        : (window.SITE_CONFIG && window.SITE_CONFIG.url || 'https://7stevejohn.loc.cc').replace(/\/+$/, '');
      const shareUrl = `${base}/p/${encodeURIComponent(activeArticle.id)}.html`;
      const fallbackCopy = () => {
        try {
          const prevFocus = document.activeElement;
          const ta = document.createElement('textarea');
          ta.value = shareUrl;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:-9999px;opacity:0;';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
        } catch (_) {}
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
      showToast('已复制分享链接', { duration: 1800, position: 'top-right' });
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.closeProjectModal();
      window.closeArticleModal();
      return;
    }

    // 卡片可键盘操作：Enter / Space 触发打开（无弹窗时也要生效）
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('article[role="button"]')) {
      e.preventDefault();
      e.target.click();
      return;
    }

    const articleModal = document.getElementById('article-modal');
    const projectModal = document.getElementById('project-modal');
    const openModal = [articleModal, projectModal].find(
      (m) => m && !m.classList.contains('hidden') && !m.classList.contains('is-closing')
    );
    if (!openModal) return;

    // 正文搜索高亮巡航快捷键：F3 / Shift+F3
    if (e.key === 'F3' && modalHighlightState && modalHighlightState.modal === openModal) {
      e.preventDefault();
      modalHighlightState.step(e.shiftKey ? -1 : 1);
      return;
    }

    // 文章弹窗内 ← → 方向键翻章
    if (openModal === articleModal && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const btn = articleModal.querySelector(`[data-pager="${e.key === 'ArrowRight' ? 'next' : 'prev'}"]`);
      if (btn) {
        e.preventDefault();
        btn.click();
      }
      return;
    }

    // Tab 焦点锁定在当前打开的弹窗内
    if (e.key === 'Tab') trapModalFocus(openModal, e);
  });
}

/* ============================================================
 滚动浮现编排与导航滚动状态（ 行为）
   仅动 transform / opacity；无 IntersectionObserver 或减少动效时直出内容
   ============================================================ */
const revealObserver = ('IntersectionObserver' in window)
  ? new IntersectionObserver((entries, io) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        // 同一 [data-reveal-stagger] 容器内的兄弟卡片按序错峰（motion-craft stagger 规则）
        const group = el.closest('[data-reveal-stagger]');
        if (group && !el.style.getPropertyValue('--reveal-delay')) {
          const siblings = [...group.querySelectorAll('.reveal')];
          const i = siblings.indexOf(el);
          if (i > 0) el.style.setProperty('--reveal-delay', `${Math.min(i * 90, 360)}ms`);
        }
        el.classList.add('is-visible');
        io.unobserve(el);
      });
    }, { threshold: 0.05, rootMargin: '0px 0px 40px 0px' })
  : null;

// 幂等：动态列表重渲染后再次调用即可观察新节点
// 隐藏态由 html.reveal-ready 驱动：挂类之前先把视口内元素标成已浮现，脚本慢/失败时内容保持可见
function observeReveals() {
  const root = document.documentElement;
  const pending = document.querySelectorAll('.reveal:not(.is-visible)');
  if (!revealObserver) {
    pending.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const vh = window.innerHeight || root.clientHeight;
  pending.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) el.classList.add('is-visible');
    else revealObserver.observe(el);
  });
  root.classList.add('reveal-ready');
}

// 导航：顶部无边框，下滑后浮现边框与模糊；同时经 rAF 合成驱动滚动进度光丝与回到顶部按钮
function initNavScrollState() {
  const header = document.querySelector('header.site-header');
  const backTop = document.getElementById('back-to-top');
  const progressBar = document.getElementById('page-scroll-bar');
  let rafPending = false;
  const paintScroll = () => {
    rafPending = false;
    const y = window.scrollY;
    if (header) {
      header.classList.toggle('is-scrolled', y > 12);
      const coverEnd = window.__COVER_END || window.innerHeight * 0.72;
      header.classList.toggle('on-cover', y < coverEnd - window.innerHeight * 0.5);
    }
    if (progressBar) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (backTop) {
      const show = y > 600;
      backTop.classList.toggle('opacity-0', !show);
      backTop.classList.toggle('pointer-events-none', !show);
    }
    document.documentElement.classList.toggle('wp-fade', y > window.innerHeight * 0.62);
  };
  const onScroll = () => {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(paintScroll);
    }
    document.body.classList.add('is-scrolling');
    clearTimeout(onScroll._t);
    onScroll._t = setTimeout(() => document.body.classList.remove('is-scrolling'), 700);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { if (!rafPending) { rafPending = true; requestAnimationFrame(paintScroll); } }, { passive: true });
  paintScroll();
  if (backTop) {
    backTop.addEventListener('click', () => {
      smoothScrollTo(0);
      history.pushState(null, '', location.pathname);
    });
  }
}

// ScrollSpy：滚动时高亮当前区块对应的导航链接（产品页式"你在哪一节"）
// 判据：视口 38% 高度这条线落在哪个区块内（短区块也能命中，IO 阈值法会漏）
// 从顶部导航收集可见区块并按文档顺序排序（ScrollSpy 与逐页下翻共用）
// 桌面导航与移动抽屉两套 nav 指向同一批区块：按 id 去重，抽屉关闭时其链接也会命中
function collectNavSections() {
  const navLinks = [...document.querySelectorAll('header.site-header nav a[href^="#"]')];
  const seen = new Set();
  const sections = [];
  for (const a of navLinks) {
    const id = a.getAttribute('href').slice(1);
    if (seen.has(id)) continue;
    const s = document.getElementById(id);
    if (s && s.offsetHeight > 0) { seen.add(id); sections.push(s); }   // 空模块被 display:none 隐藏，rect.top=0 会抢高亮，剔除
  }
  sections.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return { navLinks, sections };
}

function initScrollSpy() {
  const { navLinks, sections } = collectNavSections();
  if (!navLinks.length || !sections.length) return;
  // ❗一个区块对应多个链接（桌面导航 + 移动抽屉是两套 nav，href 相同）：
  // 以前按 href 去重只留最后一个，于是 .nav-active 永远落在抽屉里那条上，
  // 桌面导航其实从不高亮（2026-10-17 做导航胶囊时发现）。这里改成「同一 href 全部标记」。
  const byId = {};
  for (const a of navLinks) {
    const k = a.getAttribute('href').slice(1);
    (byId[k] || (byId[k] = [])).push(a);
  }

  const hudSecEl = document.getElementById('hud-sec-code');
  const hudSecLabels = {
    home: '01 · OVERVIEW',
    products: '02 · TOOLS',
    blog: '03 · NOTES',
    philosophy: '04 · PRINCIPLES',
    about: '05 · PROFILE'
  };
  const setActive = (id) => {
    const hit = byId[id] ?? [];
    navLinks.forEach((a) => a.classList.toggle('nav-active', hit.includes(a)));
    if (hudSecEl && hudSecLabels[id]) hudSecEl.textContent = hudSecLabels[id];
  };
  let ticking = false;
  const update = () => {
    ticking = false;
    const line = window.scrollY + window.innerHeight * 0.38;
    let cur = sections[0].id;
    for (const s of sections) {
      const top = s.getBoundingClientRect().top + window.scrollY;
      if (top <= line) cur = s.id;
    }
    // 滚到页底：点亮最后一个导航区块（尾部长内容不抢高亮）
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      cur = sections[sections.length - 1].id;
    }
    setActive(cur);
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

// 书页序列：封面 → 产品区头 → 每张产品卡各一页 → 其余导航区块（像一本书一页页翻）
function collectPageUnits() {
  const units = [];
  const add = (el) => { if (el && el.offsetHeight > 0) units.push(el); };
  add(document.getElementById('home'));
  const products = document.getElementById('products');
  if (products && products.offsetHeight > 0) {
    // 产品区标题页已删（2026-10-31，见 index.html products 注释）。
    // ❗不能保留 querySelector(':scope > .reveal')：栏目标题删掉后它会命中第一张卡，
    // 与下面的 :scope > article 重复入队
    products.querySelectorAll(':scope > article').forEach(add); // 每张产品卡一页
  }
  for (const s of collectNavSections().sections) {
    if (s.id !== 'home' && s.id !== 'products') add(s);
  }
  units.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return units;
}

// 逐页下翻：底部居中箭头，像翻书一样每次点击滑到下一页顶部（产品区内逐卡翻）
function initPageNext() {
  const btn = document.getElementById('page-next');
  if (!btn) return;
  const units = collectPageUnits();
  if (units.length < 2) return;

  // 下一页 = 文档序里第一个页顶落在当前滚动位之下（阈值 = 页顶对齐位 64px + ε）的页。
  // 不用 ScrollSpy 的 38% 判线：矮页（区头/理念）会让判线跨页命中，导致提前"没有下一页"。
  const nextPage = () => {
    const threshold = window.scrollY + 70;
    for (const el of units) {
      if (el.getBoundingClientRect().top + window.scrollY >= threshold) return el;
    }
    return null;
  };

  const update = () => {
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const hasNext = !atBottom && !!nextPage();
    btn.classList.toggle('opacity-0', !hasNext);
    btn.classList.toggle('pointer-events-none', !hasNext);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();

  btn.addEventListener('click', () => {
    const next = nextPage();
    if (!next) return;
    const y = next.getBoundingClientRect().top + window.scrollY - 64;
    smoothScrollTo(Math.max(0, y));
    history.pushState(null, '', next.id ? '#' + next.id : location.pathname);
  });
}

// 产品区滚动吸附：CSS Scroll Snap 的两个补丁（吸附本体在 css/style.css）
// ----------------------------------------------------
// 吸附本身是标准 CSS：html { scroll-snap-type: y proximity } + 卡片 scroll-snap-align: start。
// 这里只补两件 CSS 自己做不到的事（2026-10-17 实测 1440×900）：
//   ① 滚轮一格 = 翻一屏：proximity 在整屏卡片上会留死区（单次滚 500px 停在半张卡上，
//      既不翻页也不自由），鼠标滚轮两格之间还会被回弹吃掉（连滚 5 格位移 0）；
//   ② 到头逃生口：滚到最后一张还想往下（或第一张往上）时先给 html 挂 .no-snap 摘掉吸附，
//      否则 proximity 会把页面吸回原卡（实测滚 240px 位移 0）；回到卡序列里再恢复。
// 锚点 / 键盘 / 触屏全程原生，不接管。断点与 CSS 那条媒体查询一致。
function initProjectSnap() {
  // 左右双栏紧凑化重构后，卡片采用左右网格排列，全面使用原生平滑滚动；
  // 移除滚轮 preventDefault 拦截，确保用户往下滑动时毫无黏滞与冲突。
}

// 锚点/按钮滚动：直接用**原生平滑滚动**（合成器线程驱动，不逐帧写 scrollTo）
// ----------------------------------------------------
// 2026-10-17 撤掉原先的 Lenis 式阻尼滚动（滚轮 preventDefault + 每帧 scrollTo 追 150ms lerp）。
// 实测代价（1440×900 / 165Hz）：滚轮停下后页面还会继续滑 ~989ms，最长单帧 55ms ——
// 桌面指针与触控板的手感会明显发黏，且与系统惯性、无障碍设置打架。
// 现在：滚轮完全交给浏览器；只有锚点/回顶/翻页这类"程序化跳转"才做平滑，且由合成器执行。
// 想找回阻尼版：git show 7f1e57e:js/app.js（initDampedScroll 仍在历史里）。
let smoothScrollTo = function (targetY) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: targetY, behavior: reduce ? 'auto' : 'smooth' });
};
// 暴露给 search.js 等模块复用
window.smoothScrollTo = function (y) { smoothScrollTo(y); };

function anchorTarget(href) {
  if (href === '#tools') return document.getElementById('products');
  try { return document.querySelector(href); } catch (_) { return null; }
}
function anchorOffset() {
  const header = document.querySelector('.site-header');
  return (header ? header.getBoundingClientRect().height : 64) + 16;
}
function scrollToAnchor(href, smooth) {
  const target = anchorTarget(href);
  if (!target) return false;
  const y = href === '#home' ? 0 : target.getBoundingClientRect().top + window.scrollY - anchorOffset();
  if (smooth) smoothScrollTo(Math.max(0, y));
  else window.scrollTo(0, Math.max(0, y));
  return true;
}

function initSmoothAnchors() {
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href === '#') return;
    if (!anchorTarget(href)) return;
    e.preventDefault();
    scrollToAnchor(href, true);
    history.pushState(null, '', href);
  });
}

// 带 hash 直接打开（含外链 /#tools）：等字体与首屏布局落定后再按吸顶导航高度校正一次
function initHashLanding() {
  if (!location.hash) return;
  const jump = () => {
    if (!location.hash) return;
    scrollToAnchor(location.hash, false);
  };
  requestAnimationFrame(() => requestAnimationFrame(jump));
  window.addEventListener('load', () => setTimeout(jump, 80), { once: true });
}

// 文章弹窗阅读进度条：随弹窗内滚动更新宽度（内容不满一屏时保持 0）
function initArticleProgress() {
  const modal = document.getElementById('article-modal');
  const content = document.getElementById('article-modal-content');
  const bar = document.getElementById('article-progress');
  if (!bar) return;

  const onScroll = () => {
    const scroller = (modal && modal.scrollTop > 5) ? modal : (content || modal);
    if (!scroller) return;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const ratio = max > 20 ? Math.min(Math.max(scroller.scrollTop / max, 0), 1) : 0;
    bar.style.width = `${(ratio * 100).toFixed(1)}%`;
  };

  if (content) content.addEventListener('scroll', onScroll, { passive: true });
  if (modal) modal.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
}

// 为弹窗内的代码块追加微语言徽标与一键复制按钮（含状态反馈）
function addCopyButtons(modalContent) {
  modalContent.querySelectorAll('pre').forEach((pre) => {
    // 语言徽标识别与挂载
    const codeEl = pre.querySelector('code');
    let lang = '';
    if (codeEl) {
      const cls = codeEl.className || '';
      const m = cls.match(/(?:language|lang)-([a-zA-Z0-9_+-]+)/);
      if (m) lang = m[1];
    }
    const langMap = {
      js: 'JS',
      javascript: 'JavaScript',
      ts: 'TypeScript',
      typescript: 'TypeScript',
      py: 'Python',
      python: 'Python',
      cs: 'C#',
      csharp: 'C#',
      html: 'HTML',
      css: 'CSS',
      json: 'JSON',
      bash: 'Bash',
      sh: 'Shell',
      shell: 'Shell',
      powershell: 'PowerShell',
      ps1: 'PowerShell',
      sql: 'SQL',
      rust: 'Rust',
      rs: 'Rust',
      go: 'Go',
      yaml: 'YAML',
      yml: 'YAML'
    };
    const displayLang = langMap[lang.toLowerCase()] || (lang ? lang.toUpperCase() : 'CODE');

    // 保证 pre 拥有固定的外层定位容器 .code-wrap，横向滚动超长代码时不拉扯按钮与徽标
    let wrap = pre.closest('.code-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
    }

    if (!wrap.querySelector('.code-lang-badge')) {
      const badge = document.createElement('span');
      badge.className = 'code-lang-badge';
      badge.textContent = displayLang;
      wrap.appendChild(badge);
    }

    if (!navigator.clipboard || wrap.querySelector('.code-copy-btn')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');

    btn.addEventListener('click', async () => {
      try {
        let textToCopy = '';
        if (codeEl) {
          textToCopy = codeEl.innerText || codeEl.textContent || '';
        } else {
          const clone = pre.cloneNode(true);
          clone.querySelectorAll('.code-copy-btn, .code-lang-badge').forEach((el) => el.remove());
          textToCopy = clone.innerText || clone.textContent || '';
        }
        await navigator.clipboard.writeText(textToCopy);
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        btn.textContent = '✓ 已复制';
        btn.classList.add('is-copied');
        btn._copyTimer = setTimeout(() => {
          btn.textContent = '复制';
          btn.classList.remove('is-copied');
          btn._copyTimer = null;
        }, 1500);
      } catch (_) { /* 用户拒绝剪贴板权限时保持原样 */ }
    });
    wrap.appendChild(btn);
  });
}

// 弹窗焦点管理：Tab 在弹窗内循环，不落到背景页面
function trapModalFocus(modal, e) {
  const focusables = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

// 关闭弹窗后焦点归还：触发元素 → 同 id 的页面触发器 → 栏目视图切换 → 顶栏搜索按钮，
// 逐个尝试并确认 activeElement 真的落上（兼容 hidden="until-found" 视图、快捷键/深链无触发点）
function restoreModalFocus(modal) {
  const list = [];
  const push = (el) => {
    if (!el || el === document.body || !el.isConnected || modal.contains(el) || list.includes(el)) return;
    if (typeof el.focus === 'function') list.push(el);
  };
  push(modal._lastFocus);
  if (modal._focusTargetId) {
    const id = window.CSS && CSS.escape ? CSS.escape(modal._focusTargetId) : modal._focusTargetId;
    const sel = modal.id === 'article-modal'
      ? `[data-open-article="${id}"]`
      : `#products [data-open-project="${id}"]`;
    document.querySelectorAll(sel).forEach(push);
  }
  if (modal.id === 'article-modal') {
    document.querySelectorAll('#blog-view-list.is-active, #blog-view-deck.is-active').forEach(push);
  }
  push(document.getElementById('search-open'));
  for (const el of list) {
    el.focus({ preventScroll: true });
    if (document.activeElement === el) return;
  }
}

// 弹窗关闭动画（加速退出），重开时取消未完成的关闭定时器
function animateModalClose(modal) {
  if (!modal || modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
  document.body.style.overflow = '';
  modal.classList.add('is-closing');
  modal._closeTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('is-closing');
    modal._closeTimer = null;
    modal.scrollTop = 0;
    const inner = modal.querySelector('#article-modal-content, #project-modal-content');
    if (inner) inner.scrollTop = 0;
    restoreModalFocus(modal);
  }, 240);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// marked v15 起不再内置 sanitize，解析结果里的原生 HTML 会原样透传——
// 正文数据虽为仓库内静态内容，这里仍统一过一层 DOMPurify 白名单净化（2026-10-01 体检 SEC-4），
// 未来接入评论/远程内容源时不再有"直接 innerHTML"的注入面。
// details/summary 是 README 折叠注解的官方写法，显式放行防止净化误伤。
function sanitizeMarkdownHtml(html) {
  if (window.DOMPurify) {
    return window.DOMPurify.sanitize(html, { ADD_TAGS: ['details', 'summary'], ADD_ATTR: ['open'] });
  }
  return html;
}

// 渲染器彻底不可用时的纯文本兜底：剥掉 HTML 标签与 Markdown 标记，
// 绝不把 <img …> / ### / ** 这类源码原样吐给读者
function markdownPlainFallback(src) {
  const text = String(src || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?(?:p|div|h[1-6]|li|ul|ol|section|article|br|details|summary|figure|figcaption|blockquote|table|tr|td|th)[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '· ')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return '';
  return text.split(/\n{2,}/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
}

/* 清理早期多背景切换遗留的 localStorage 键（现统一锁定 3D 声学谐振场） */
try { localStorage.removeItem('sj.cosmos-mode'); } catch (e) {}

/* ============================================================
   首屏伴读音乐胶囊与 HUD 声学谐振指示联动
   ============================================================ */
(function initHeroMusic() {
  const heroMusicCapsule = document.getElementById('cosmos-enter');
  const heroMusicStatus = document.getElementById('hero-music-status');
  const hudRight = document.querySelector('.cosmos-hud.tr');
  const audio = document.getElementById('music-audio') || document.querySelector('audio');

  const updateAudioUI = (isPlaying, trackTitle) => {
    if (heroMusicCapsule) {
      heroMusicCapsule.classList.toggle('is-playing', isPlaying);
    }
    if (hudRight) {
      hudRight.classList.toggle('is-resonating', isPlaying);
    }
    if (heroMusicStatus) {
      const name = trackTitle || document.getElementById('music-title')?.textContent || '';
      heroMusicStatus.textContent = isPlaying
        ? (name && name !== '背景音乐' ? `律动 · ${name}` : '正在律动')
        : '播放音乐';
    }
  };

  window.addEventListener('sj-music-state', (e) => {
    if (e.detail) updateAudioUI(!!e.detail.playing, e.detail.title);
  });

  if (audio) {
    audio.addEventListener('play', () => updateAudioUI(true));
    audio.addEventListener('pause', () => updateAudioUI(false));
    audio.addEventListener('ended', () => updateAudioUI(false));
    audio.addEventListener('error', () => updateAudioUI(false));
    setTimeout(() => {
      updateAudioUI(!audio.paused && audio.currentTime > 0);
    }, 100);
  }
})();

/* ============================================================
   全站产品视频自适应预加载与单路播放互斥（PC / 移动端）
   ============================================================ */
(function initAdaptiveVideos() {
  const videos = Array.from(document.querySelectorAll('video.cover-video'));
  if (!videos.length) return;

  // 单路播放互斥：同时只允许一个产品视频解码播放，避免移动端内存峰值与带宽竞争
  videos.forEach((v) => {
    if (v.preload !== 'none') v.preload = 'none';
    v.addEventListener('play', () => {
      videos.forEach((other) => {
        if (other !== v && (!other.paused || other.dataset.opening === '1')) {
          delete other.dataset.opening;
          if (!other.paused) {
            try { other.pause(); } catch (_) {}
          }
          try {
            window.dispatchEvent(new CustomEvent('sj-video-force-stop', { detail: { video: other } }));
          } catch (_) {}
        }
      });
    });
  });
})();




