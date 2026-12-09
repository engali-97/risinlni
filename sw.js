const CACHE_NAME = 'raselni-shell-v1';
const APP_URL = '/risinlni/';

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('raselni-shell-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    try { payload = { body: event.data ? event.data.text() : '' }; } catch (_) {}
  }
  const kind = payload.kind || payload.type || 'message';
  const title = payload.title || (kind === 'call' ? 'مكالمة واردة - راسلني' : 'رسالة جديدة - راسلني');
  const options = {
    body: payload.body || payload.message || (kind === 'call' ? 'لديك مكالمة واردة' : 'وصلتك رسالة جديدة'),
    icon: APP_URL + 'icons/icon-192.png',
    badge: APP_URL + 'icons/icon-192.png',
    tag: payload.tag || (kind === 'call' ? 'raselni-call' : 'raselni-message'),
    renotify: true,
    data: { url: payload.url || APP_URL, kind, conversation_id: payload.conversation_id || null }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || APP_URL, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin + APP_URL)) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener('notificationclose', () => {});
