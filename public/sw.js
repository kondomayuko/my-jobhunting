// 画面は通信を優先し、つながらないときだけ控えを出す。自分のサイトのファイルだけを扱い、データの通信には触れない。
const C = 'my-shukatsu-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('my-shukatsu-') && k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()),
));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (key, res) => {
    if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(C).then(x => x.put(key, c))); }
    return res;
  };
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(x => keep('./', x)).catch(() => caches.match('./').then(x => x || Response.error())));
  } else if (u.pathname.includes('/assets/')) {
    // 名前に内容の印が入るファイルは変わらないので、控えを優先
    e.respondWith(caches.match(r).then(x => x || fetch(r).then(y => keep(r, y))));
  }
});
