/**
 * 收藏图集（gallery.html）
 * ----------------------------------------------------
 * - 数据在本文件的 window.GALLERY_DATA 里：加一张图 = 加一条记录（与 articles.js 同约定）
 *   字段：src（必填，相对路径）、caption（标题）、meta（副标题，如「项目封面 · 桌面应用」）、
 *         span（可选 'wide' 占两列 / 'tall' 占两行，用来错落排版）
 * - 首版全部复用 assets/images/ 里既有的项目封面与介绍视频海报，不引入新素材
 * - 网格是纯 CSS（css/gallery.css）；本文件负责渲染瓷砖与灯箱（打开/切换/键盘/Esc/焦点归位）
 * - 大图一律 loading="lazy"，灯箱只预加载相邻两张
 */
(function () {
  'use strict';

  window.GALLERY_DATA = [
    { src: 'assets/images/anime/regulus-insight2.webp', w: 1280, caption: '星锑 · 飞帽狂欢', meta: '重返未来：1999 · 洞悉二', span: 'wide' },
    { src: 'assets/images/anime/regulus-default.webp', w: 940, caption: '星锑 & APPLe先生', meta: '重返未来：1999 · 初始立绘', pos: 'center top' },
    { src: 'assets/images/anime/rem-enhanced.webp', w: 896, caption: '蕾姆 · 繁星夜幕', meta: 'Re:从零开始的异世界生活', span: 'tall' },
    { src: 'assets/images/anime/rikka-enhanced.webp', w: 896, caption: '小鸟游六花 · 漆黑泽克斯', meta: '中二病也要谈恋爱！ · 邪王真眼', span: 'tall' },
    { src: 'assets/images/anime/beatrice.webp', w: 896, caption: '碧翠丝 · 禁书库', meta: 'Re:从零开始的异世界生活 · 贝蒂', span: 'tall' },
    { src: 'assets/images/anime/rikka.webp', w: 896, caption: '小鸟游六花 · 邪王真眼', meta: '中二病也要谈恋爱！ · 天台夜幕' },
    { src: 'assets/images/anime/rem.webp', w: 896, caption: '蕾姆 · 晨光微漾', meta: 'Re:从零开始的异世界生活 · 花园' },
    { src: 'assets/images/avatar.webp', w: 240, caption: '作者头像 · 楠屿', meta: '自留地' }
  ];

  // 历史/首版项目封面留底备份（按需随时恢复或做 Tab 切换）
  window.GALLERY_PROJECTS_BACKUP = [
    { src: 'assets/images/cover-filebutler.webp', caption: 'FileButler · 本地文件管家', meta: '项目封面 · 桌面应用', span: 'wide' },
    { src: 'assets/images/filebutler-tour-poster.webp?v=20261126w', caption: 'FileButler · 功能导览', meta: '介绍视频封面' },
    { src: 'assets/images/cover-netops.webp', caption: '脉络 · 离线网络手册', meta: '项目封面 · Android' },
    { src: 'assets/images/netops-tour-poster.webp?v=20261126w', caption: '脉络 · 功能导览', meta: '介绍视频封面', span: 'tall' },
    { src: 'assets/images/cover-gameboost.webp', caption: 'GameBoost · 打游戏前点一下', meta: '项目封面 · 桌面应用' },
    { src: 'assets/images/cover-dlssg.webp', caption: 'GameBoost-DLSSG · DLSS 帧生成', meta: '项目封面 · 桌面应用' },
    { src: 'assets/images/paian-tour-poster.webp?v=20261126w', caption: '拍案 · 网文创作工作台', meta: '介绍视频封面', span: 'wide' },
    { src: 'assets/images/cover-paian.webp', caption: '拍案 · 封面', meta: '项目封面 · 桌面应用' },
    { src: 'assets/images/cover-fluxion.webp', caption: 'Fluxion · 完整版性能套件', meta: '项目封面 · 桌面应用' },
    { src: 'assets/images/fluxion-tour-poster.webp?v=20261126w', caption: 'Fluxion · 功能导览', meta: '介绍视频封面' }
  ];

  const GRID = document.getElementById('gallery-grid');
  const COUNT = document.getElementById('gallery-count');
  const BOX = document.getElementById('gal-lightbox');
  if (!GRID || !BOX) return;

  const IMG = document.getElementById('gal-img');
  const CAP = document.getElementById('gal-caption');
  const META = document.getElementById('gal-meta');
  const IDX = document.getElementById('gal-index');
  const data = window.GALLERY_DATA || [];
  let cur = 0;
  let lastFocus = null;

  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 瓷砖：静态直出节点（build-static-pages.mjs）优先接管；数量/序号不符再重建 ----
  function makeTile(item, i) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'gal-tile reveal' + (item.span === 'wide' ? ' gal-wide' : item.span === 'tall' ? ' gal-tall' : '');
    tile.setAttribute('aria-label', `查看大图：${item.caption || item.src}`);
    tile.dataset.i = String(i);

    const img = document.createElement('img');
    // 网格用 srcset 按 DPR 选图：366w（@1x）/ 540w（手机）/ 732w / 原图
    if (item.w && item.w >= 732) {
      const base = item.src.replace(/\.webp$/, '');
      img.srcset = `${base}-366w.webp 366w, ${base}-540w.webp 540w, ${base}-732w.webp 732w, ${item.src} ${item.w}w`;
      // 手机上限走 540w：高 DPR 屏原本会选 1280 原图（150~273KB/张）；356px 格子用 540w（~1.5x）足够清晰且省一半流量
      img.sizes = item.span === 'wide'
        ? '(max-width: 639px) 180px, 750px'
        : '(max-width: 639px) 180px, 366px';
      img.src = `${base}-732w.webp`;
    } else {
      img.src = item.src;   // avatar 只有 240px，不生成缩略图（不放大）
    }
    img.alt = item.caption || '';
    if (item.pos) img.style.objectPosition = item.pos;
    if (item.fit) img.style.objectFit = item.fit;
    img.loading = i < 3 ? 'eager' : 'lazy';
    img.decoding = 'async';
    tile.appendChild(img);

    const cap = document.createElement('span');
    cap.className = 'gal-cap';
    const b = document.createElement('b');
    b.textContent = item.caption || '';
    const m = document.createElement('span');
    m.textContent = item.meta || '';
    cap.append(b, m);
    tile.appendChild(cap);
    return tile;
  }

  function bindTile(tile, i) {
    const img = tile.querySelector('img');
    if (img) img.addEventListener('error', () => { tile.remove(); });   // 图没了就别留破框
    tile.addEventListener('click', () => open(i));
  }

  const staticTiles = [...GRID.querySelectorAll(':scope > .gal-tile')];
  if (staticTiles.length === data.length && staticTiles.every((t, i) => t.dataset.i === String(i))) {
    staticTiles.forEach((tile, i) => bindTile(tile, i));
  } else {
    GRID.replaceChildren();
    data.forEach((item, i) => {
      const tile = makeTile(item, i);
      bindTile(tile, i);
      GRID.appendChild(tile);
    });
  }

  if (COUNT) COUNT.textContent = String(data.length);
  // 静态直出 / 重建后的瓷砖都交给 subpage.js 的浮现系统
  if (window.pageReveal) window.pageReveal([...GRID.children]);



  // ---- 灯箱 ----
  const lightSrc = (it) => (window.matchMedia('(max-width: 639px)').matches && it.w && it.w >= 732)
    ? it.src.replace(/\.webp$/, '-540w.webp')
    : it.src;

  function preload(i) {
    const it = data[(i + data.length) % data.length];
    if (it) new Image().src = lightSrc(it);
  }

  function render(i) {
    cur = (i + data.length) % data.length;
    const it = data[cur];
    IMG.src = lightSrc(it);
    IMG.alt = it.caption || '';
    CAP.textContent = it.caption || '';
    META.textContent = it.meta || '';
    IDX.textContent = `${cur + 1} / ${data.length}`;
    // 重新挂一次入场动画：同一个 <img> 只换 src 不会自动重放 keyframes
    IMG.classList.remove('is-in');
    void IMG.offsetWidth;
    IMG.classList.add('is-in');
    preload(cur + 1);
    preload(cur - 1);
  }

  function open(i) {
    lastFocus = document.activeElement;
    render(i);
    BOX.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const close = BOX.querySelector('.gal-close');
    if (close) close.focus({ preventScroll: true });
  }

  function close() {
    BOX.classList.add('is-closing');
    const done = () => {
      BOX.classList.remove('is-closing');
      BOX.classList.add('hidden');
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    if (reduce()) done();
    else setTimeout(done, 180);
  }

  BOX.addEventListener('click', (e) => {
    if (e.target === BOX) close();                                  // 点遮罩关
    const step = e.target.closest('[data-gal-step]');
    if (step) render(cur + Number(step.dataset.galStep));
  });
  const closeBtn = BOX.querySelector('.gal-close');
  if (closeBtn) closeBtn.addEventListener('click', close);

  document.addEventListener('keydown', (e) => {
    if (BOX.classList.contains('hidden') || BOX.classList.contains('is-closing')) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); render(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); render(cur - 1); }
    else if (e.key === 'Tab') {
      const focusables = [...BOX.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !BOX.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !BOX.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
