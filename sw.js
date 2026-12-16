// Only public art and fonts are cached. Never store account or calendar responses.
const cacheName = "danha-art-v1";
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !u.href.startsWith(self.registration.scope))
    return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h2>단하네 퀘스트</h2><p>인터넷 연결을 확인해 주세요.</p><a href="./?launch">다시 열기</a>',
            { headers: { "Content-Type": "text/html;charset=utf-8" } },
          ),
      ),
    );
    return;
  }
  if (
    !/^(art|icons|fonts)\//.test(u.href.slice(self.registration.scope.length))
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const r = await fetch(e.request);
        if (r.ok) await cache.put(e.request, r.clone()).catch(() => {});
        return r;
      } catch (err) {
        return (await cache.match(e.request)) || Response.error();
      }
    })(),
  );
});
