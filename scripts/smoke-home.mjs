/* 首页体检：站名/副标题、卡片顺序、拍案卡片（视频+网盘）、无 pageerror
   用法：先起 127.0.0.1:8327 静态服务，再 node scripts/smoke-home.mjs */
import { devRequire as require } from './_dev-require.mjs';
const { chromium } = require('playwright-core');

const BASE = process.env.SITE_BASE || 'http://127.0.0.1:8328/';
const checks = [];
const ok = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};

const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForTimeout(3500);

const info = await p.evaluate(() => {
  const sub = document.getElementById('site-subtitle');
  const cs = sub ? getComputedStyle(sub) : null;
  const ids = [...document.querySelectorAll('#products article[data-project-id]')].map((e) => e.dataset.projectId);
  const paian = document.querySelector('[data-project-id="paian"]');
  const v = paian && paian.querySelector('video');
  const dl = paian && paian.querySelector('[data-link="download"]');
  const pwd = paian && paian.querySelector('[data-pwd]');
  const onering = document.querySelector('[data-project-id="onering"]');
  const orV = onering && onering.querySelector('video');
  const orDl = onering && onering.querySelector('[data-link="download"]');
  const orPwd = onering && onering.querySelector('[data-pwd]');
  const allVideos = document.querySelectorAll('#products video.cover-video').length;
  return {
    title: document.title,
    brand: document.querySelector('header a[href="#home"]')?.textContent.trim(),
    h1: document.querySelector('#home h1')?.textContent.trim(),
    sub: sub?.textContent.trim(),
    subColor: cs?.color,
    subClip: cs?.webkitBackgroundClip || cs?.backgroundClip,
    eyebrow: document.querySelector('#home .hero-eyebrow')?.textContent.trim(),
    heroP: [...document.querySelectorAll('#home p')].map((e) => e.textContent.trim()),
    homeAboutLinks: document.querySelectorAll('#home a[href="#about"]').length,
    sections: ['products', 'blog', 'creation', 'essays'].map(
      (id) => document.getElementById(id)?.querySelector('h2.font-display, p.font-display')?.textContent.trim() || null
    ),
    about: [...document.querySelectorAll('#about p')].map((e) => e.textContent.trim()).join(' | '),
    ids,
    videoSrc: v?.getAttribute('src'),
    // poster 走延迟加载：未进入视口时还在 data-poster 里
    poster: v?.getAttribute('poster') || v?.dataset.poster || null,
    dlHref: dl?.getAttribute('href'),
    pwdText: pwd?.textContent.trim(),
    orVideoSrc: orV?.getAttribute('src'),
    orPoster: orV?.getAttribute('poster') || orV?.dataset.poster || null,
    allVideos,
    orDlHref: orDl?.getAttribute('href'),
    orPwdText: orPwd?.textContent.trim(),
  };
});

ok('#site-subtitle 存在且有内容', Boolean(info.sub && info.sub.length > 0), info.sub);
ok('副标题继承渐变字（透明色 + background-clip）', info.subClip?.includes('text'), `${info.subColor} / ${info.subClip}`);
ok('hero 大标题 = 站名', info.h1 === '楠屿札记', info.h1);
ok('顶栏品牌 = 站名', info.brand === '楠屿札记', info.brand);
ok('眉标不再重复 SevenJohn', !/SevenJohn/.test(info.eyebrow || ''), info.eyebrow);
ok('浏览器标题 = 楠屿札记…', /^楠屿札记/.test(info.title), info.title);
ok('首屏只有一个「关于我」入口（左下角标，CTA 里的重复按钮已删）', info.homeAboutLinks === 1, String(info.homeAboutLinks));
ok('关于我内容存在', Boolean(info.about && info.about.length > 0), info.about.slice(0, 34));
ok(
  '卡片顺序 FileButler → Stacky → OneRing → 拍案 → 脉络 → Fluxion（GameBoost 两张卡已收进历史项目）',
  info.ids.join(',') === 'filebutler,stacky,onering,paian,netops-handbook,fluxion',
  info.ids.join(',')
);
ok('OneRing 网盘胶囊指向蓝奏云', /wwblz\.lanzouu\.com\/b00q265smb/.test(info.orDlHref || ''), String(info.orDlHref));
ok('OneRing 提取码 = 6dwd', /6dwd/.test(info.orPwdText || ''), String(info.orPwdText));
ok('全部 6 张产品卡均已接入 <video.cover-video>', info.allVideos === 6, String(info.allVideos));
ok('OneRing 介绍片指向 onering-intro.mp4 且海报存在', (info.orVideoSrc || '').startsWith('assets/video/onering-intro.mp4') && (info.orPoster || '').startsWith('assets/images/onering-tour-poster.webp'), `${info.orVideoSrc} / ${info.orPoster}`);
ok('拍案卡片大图 = 介绍片', (info.videoSrc || '').startsWith('assets/video/paian-intro.mp4'), String(info.videoSrc));
ok('拍案海报存在', !!info.poster, String(info.poster));
ok('拍案网盘胶囊指向百度网盘', /pan\.baidu\.com\/s\/1QRPC49ohJ0fbdrVw8sB--w/.test(info.dlHref || ''), String(info.dlHref));
ok('拍案提取码 = tq52', /tq52/.test(info.pwdText || ''), String(info.pwdText));

// 视频真的能播（拿到元数据）
const playable = await p.evaluate(async () => {
  const v = document.querySelector('[data-project-id="paian"] video');
  if (!v) return 'no-video';
  if (v.readyState >= 1) return `meta ${v.videoWidth}x${v.videoHeight} ${Math.round(v.duration)}s`;
  return await new Promise((res) => {
    v.addEventListener('loadedmetadata', () => res(`meta ${v.videoWidth}x${v.videoHeight} ${Math.round(v.duration)}s`), { once: true });
    v.addEventListener('error', () => res('error'), { once: true });
    v.preload = 'metadata';
    v.load();
    setTimeout(() => res('timeout'), 15000);
  });
});
ok('拍案介绍片可读元数据 (720p 62s)', /^meta 1280x720 (6[0-5])s/.test(playable), playable);

ok('无 pageerror', errors.length === 0, errors.slice(0, 2).join(' | '));

await b.close();
const failed = checks.filter((c) => !c.pass).length;
console.log(`\n${checks.length - failed}/${checks.length} passed`);
process.exit(failed ? 1 : 0);
