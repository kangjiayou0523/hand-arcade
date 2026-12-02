// Service Worker：離線快取（App 外殼＋MediaPipe 程式、WASM、模型）
// 所有路徑都相對於 sw.js 所在位置，因此可在 GitHub Pages 子路徑（/hand-arcade/）下運作
const VERSION = 'v1.0.1';
const SHELL_CACHE = `hand-arcade-shell-${VERSION}`;
const CDN_CACHE = 'hand-arcade-cdn-v1'; // MediaPipe 檔案版本固定，不隨 App 版本清除

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/main.js',
  './js/audio/audio.js',
  './js/audio/music.js',
  './js/core/camera.js',
  './js/core/engine.js',
  './js/core/filter.js',
  './js/core/gestures.js',
  './js/core/input.js',
  './js/core/polyfill.js',
  './js/core/quality.js',
  './js/core/scenes.js',
  './js/core/synthetic.js',
  './js/core/tracker.js',
  './js/fx/background.js',
  './js/fx/fx.js',
  './js/fx/handfx.js',
  './js/fx/particles.js',
  './js/games/base.js',
  './js/games/breakout.js',
  './js/games/bubbles.js',
  './js/games/fruit.js',
  './js/games/fruitart.js',
  './js/games/paint.js',
  './js/games/registry.js',
  './js/games/rps.js',
  './js/systems/achievements.js',
  './js/systems/storage.js',
  './js/ui/achievements.js',
  './js/ui/calibrate.js',
  './js/ui/debug.js',
  './js/ui/dom.js',
  './js/ui/dwell.js',
  './js/ui/error.js',
  './js/ui/handhint.js',
  './js/ui/hud.js',
  './js/ui/icons.js',
  './js/ui/loading.js',
  './js/ui/menu.js',
  './js/ui/settings.js',
  './js/ui/splash.js',
  './js/ui/toast.js',
  './js/ui/tutorial.js',
];

const CDN_HOSTS = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hand-arcade-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cdnFirst(req) {
  const cache = await caches.open(CDN_CACHE);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req.url, res.clone()).catch(() => {});
  return res;
}

async function shell(req, event) {
  const cache = await caches.open(SHELL_CACHE);
  const isNav = req.mode === 'navigate';
  const key = isNav ? new URL('./index.html', self.registration.scope).href : req;
  const hit = await cache.match(key, { ignoreSearch: true });
  // 背景更新（stale-while-revalidate），下次開啟就是新版
  const update = fetch(req).then((res) => {
    if (res && res.ok && res.type === 'basic') cache.put(isNav ? key : req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (hit) { event.waitUntil(update); return hit; }
  const res = await update;
  return res || new Response('離線中，且尚未快取此檔案。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (CDN_HOSTS.includes(url.hostname)) { event.respondWith(cdnFirst(req)); return; }
  if (url.origin === self.location.origin) event.respondWith(shell(req, event));
});

// 頁面在模型載入成功後通知：把 MediaPipe 的 JS、WASM、模型存起來，之後可離線遊玩
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CDN_CACHE);
    for (const u of data.urls) {
      try {
        if (!CDN_HOSTS.includes(new URL(u).hostname)) continue;
        if (await cache.match(u)) continue;
        const res = await fetch(u, { mode: 'cors' });
        if (res.ok) await cache.put(u, res);
      } catch (e) { /* 網路不穩時略過，下次再試 */ }
    }
  })());
});
