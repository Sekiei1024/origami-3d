// ネットがなくても開けるように、アプリのファイルを端末に保存しておく係。
// 保存したものをすぐ表示し、ネットがあれば うらで新しい版を取っておく（次に開いたとき新しくなる）。
const PREFIX = 'origami-tsuru-';
const CACHE = PREFIX + 'v2'; // ファイルの構成を変えたら v2, v3… と上げる
const FILES = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // 同じサイトにある ほかのアプリの保存データには さわらない
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const key = req.mode === 'navigate' ? './' : req;
  const fresh = caches.open(CACHE).then(c => fetch(req).then(res => {
    if (res.ok && !res.redirected) return c.put(key, res.clone()).then(() => res);
    return res;
  }));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fresh));
});
