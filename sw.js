// 내 맛집 지도 — 오프라인용 서비스 워커
// 앱 파일과 암호화된 데이터는 "네트워크 먼저, 안 되면 저장본" 방식이라
// 인터넷이 될 때는 항상 최신본을 받고, 안 될 때는 마지막으로 받은 것을 씁니다.
const VERSION = 'v14-2026-12-28';
const APP = 'myfood-app-' + VERSION;
const FONTS = 'myfood-fonts';
const CORE = [
  './',
  './index.html',
  './data.enc.json',
  './dongs.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-64.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('myfood-app-') && k !== APP).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); res(v); }, err => { clearTimeout(t); rej(err); });
  });
}

async function networkFirst(req) {
  const cache = await caches.open(APP);
  const key = req.mode === 'navigate' ? './index.html' : req.url.split('?')[0];
  try {
    const res = await withTimeout(fetch(req, { cache: 'no-store' }), 5000);
    if (res && res.ok) cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key) || await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

async function fontCache(req) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith(new URL('./', self.location).pathname)) e.respondWith(networkFirst(req));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(fontCache(req));
});
