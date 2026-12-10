const CACHE_NAME = 'raselni-pwa-shell-v6';
const APP_BASE = new URL('./', self.registration.scope);
const APP_PATH = APP_BASE.pathname;
const SHELL_URLS = [
  APP_BASE.href,
  new URL('index.html', APP_BASE).href,
  new URL('manifest.json', APP_BASE).href,
  new URL('icons/icon-192.png', APP_BASE).href,
  new URL('icons/icon-512.png', APP_BASE).href,
  new URL('icons/apple-touch-icon.png', APP_BASE).href
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(SHELL_URLS.map(async url => {
      try { const response = await fetch(url, {cache: 'reload'}); if (response.ok) await cache.put(url, response); } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('raselni-shell-') || key.startsWith('raselni-pwa-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(APP_PATH)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(new URL('index.html', APP_BASE).href, response.clone());
        }
        return response;
      } catch (_) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(new URL('index.html', APP_BASE).href)) || (await cache.match(APP_BASE.href)) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.endsWith('/manifest.json') || /\/icons\//.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try { const response = await fetch(request); if (response.ok) await cache.put(request, response.clone()); return response; }
      catch (_) { return Response.error(); }
    })());
  }
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { try { payload = {body: event.data ? event.data.text() : ''}; } catch (_) {} }
  const kind = payload.kind || payload.type || 'message';
  const title = payload.title || (kind === 'call' ? 'مكالمة واردة - راسلني' : 'رسالة جديدة - راسلني');
  const options = {
    body: payload.body || payload.message || (kind === 'call' ? 'لديك مكالمة واردة' : 'وصلتك رسالة جديدة'),
    icon: new URL('icons/icon-192.png', APP_BASE).href,
    badge: new URL('icons/icon-192.png', APP_BASE).href,
    tag: payload.tag || (kind === 'call' ? 'raselni-call' : 'raselni-message'),
    renotify: true,
    data: {url: payload.url || APP_BASE.href, kind, conversation_id: payload.conversation_id || null}
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  let target;
  try { target = new URL(event.notification.data?.url || APP_BASE.href, self.location.origin); }
  catch (_) { target = new URL(APP_BASE.href); }
  if (target.origin !== self.location.origin || !target.pathname.startsWith(APP_PATH)) target = new URL(APP_BASE.href);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const client of windows) {
      if (client.url.startsWith(APP_BASE.origin + APP_PATH)) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target.href);
        return;
      }
    }
    await self.clients.openWindow(target.href);
  })());
});
