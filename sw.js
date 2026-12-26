// 한 번 열어 두면 인터넷이 없어도 앱이 열리도록 화면 파일을 기기에 보관합니다. (기록과 사진은 여기가 아니라 app.js 의 저장소에 있습니다)
// 보관할 파일은 index.html 에서 읽습니다. 파일을 고쳐 올릴 때는 index.html 의 ?v= 숫자만 올리면 됩니다.
const CACHE = 'cat-health-files';
const HOME = self.registration.scope;
const EXTRA = ['fonts/NotoSansKR.woff2', 'icon-192.png?v=2', 'icon-512.png?v=2'];
const WAIT = 3000; // 신호가 약하면 이 시간(ms)만 기다리고 보관한 화면을 엽니다.

// 새 화면에 필요한 파일을 모두 받은 뒤에만 바꿉니다. 받다가 끊기면 예전 화면이 그대로 남습니다.
async function keep(html) {
  const cache = await caches.open(CACHE);
  const inPage = [...html.matchAll(/(?:src|href)="([^":#]+)"/g)].map((m) => m[1]);
  const need = [...new Set([...inPage, ...EXTRA])].map((u) => new URL(u, HOME).href);
  await Promise.all(need.map(async (u) => {
    if (await cache.match(u)) return;
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${r.status} ${u}`);
    await cache.put(u, r);
  }));
  await cache.put(HOME, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  await Promise.all((await cache.keys()).filter((q) => q.url !== HOME && !need.includes(q.url)).map((q) => cache.delete(q)));
}
async function openPage(e) {
  const saved = await (await caches.open(CACHE)).match(HOME);
  const net = fetch(HOME, { cache: 'no-cache' }).then(async (r) => {
    if (!r.ok) throw new Error(r.status);
    const html = await r.text();
    e.waitUntil(keep(html).catch(() => {}));
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  });
  if (!saved) return net;
  return Promise.race([net.catch(() => saved), new Promise((ok) => setTimeout(ok, WAIT, saved))]);
}

self.addEventListener('install', (e) => e.waitUntil(
  fetch(HOME, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(keep).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(HOME)) return;
  if (e.request.mode === 'navigate') { if (u.pathname === new URL(HOME).pathname || u.pathname.endsWith('/index.html')) e.respondWith(openPage(e)); return; }
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request)).then((hit) => hit || fetch(e.request)));
});
