// 에이크 서비스워커: 새 배포는 바로 적용(skipWaiting). index.html 은 HTTP 캐시(Pages max-age=600)를 쓰지 않는다.
const CACHE = 'aike-v5';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'ake-share').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = e.notification.data?.link;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.focus(); if (link) c.navigate(c.url.split('#')[0] + '#' + link); return null; }
    return self.clients.openWindow('./' + (link ? '#' + link : ''));
  }));
});
// 폰 '공유 → 에이크'로 보낸 사진 받기 (11/29 준희 추가, manifest share_target)
// 사진을 잠깐 보관하고 사장님 '주문·대화' 화면(#/o/import?shared=1)으로 넘긴다. 화면이 읽고 나면 지운다.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'POST' || !url.pathname.endsWith('/share-target')) return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData();
      const files = form.getAll('images').filter((f) => f && typeof f !== 'string' && (f.type || '').startsWith('image/'));
      await caches.delete('ake-share');
      const c = await caches.open('ake-share');
      await Promise.all(files.map((f, i) => c.put(`./__share/${i}`, new Response(f, { headers: { 'Content-Type': f.type } }))));
      await c.put('./__share/meta', new Response(JSON.stringify({ count: files.length })));
    } catch { /* 못 받으면 빈 화면 대신 그냥 목록으로 */ }
    return Response.redirect('./#/o/import?shared=1', 303);
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // 문서·sw.js·manifest: 브라우저 HTTP 캐시를 건너뛴다. 해시된 /assets/ 만 저장본을 먼저 쓴다.
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then((r) => r || caches.match('./') || caches.match('./index.html'))),
  );
});
